import path from "node:path";

import { escapeRegExp, exists, resolveInside, walk } from "./lib.mjs";
import { resolveLayerOwner } from "./contract.mjs";
import { analyzeLayerOrder } from "./layer-analysis.mjs";
import { BUILD_ADAPTERS } from "./adapters.mjs";
import { buildCheckCommandFor, finding, readText, verifyCommandFor } from "./audit-shared.mjs";
import { readConfigStringArray } from "./vite-analysis.mjs";

// .astro frontmatter and .vue <script> blocks can import the global stylesheet.
const SOURCE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mts",
  ".mjs",
  ".cts",
  ".cjs",
  ".astro",
  ".vue",
]);

function sameArray(left, right) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

// Checks that every profiled path exists. Stops the audit when a path
// escapes the project root, because later phases resolve the same paths.
export async function auditRequiredPaths({ root, profile }) {
  const requiredPaths = [
    ["styles.root", profile.stylesRoot],
    ["styles.global", profile.globalStylesheet],
    ["styles.entry-point", profile.sharedApi.entryPoint],
    ...profile.sharedApi.modules.map((module) => [`styles.module.${module.name}`, module.path]),
  ];

  if (profile.colorTokens.enabled) {
    for (const [index, file] of profile.colorTokens.paletteFiles.entries()) {
      requiredPaths.push([`colors.palette.${index}`, file]);
    }
    for (const [index, file] of profile.colorTokens.semanticFiles.entries()) {
      requiredPaths.push([`colors.semantic.${index}`, file]);
    }
    requiredPaths.push(["colors.theme-owner", profile.colorTokens.themeOwner]);
  }

  const findings = [];
  let invalidProjectPath = false;
  for (const [id, projectPath] of requiredPaths) {
    let target;
    try {
      target = resolveInside(root, projectPath);
    } catch (error) {
      findings.push(finding(id, "ambiguous", error.message));
      invalidProjectPath = true;
      continue;
    }

    findings.push(
      (await exists(target))
        ? finding(id, "aligned", projectPath)
        : finding(id, "missing", "Configured path does not exist", projectPath),
    );
  }

  return invalidProjectPath ? { findings, stop: true } : { findings };
}

// Reads the global stylesheet once for the layer, import, and color phases.
export async function loadGlobalStylesheet({ root, profile }) {
  const globalPath = resolveInside(root, profile.globalStylesheet);
  const globalExists = await exists(globalPath);
  return {
    findings: [],
    globalPath,
    globalExists,
    globalCss: globalExists ? await readText(globalPath) : "",
  };
}

export async function auditGlobalLayerOrder({ root, profile, globalPath, globalExists }) {
  const findings = [];
  const layerAnalysis = globalExists
    ? await analyzeLayerOrder({ entryPath: globalPath, root })
    : { order: [], firstAppearances: [], unknownImports: [] };
  const orderFinding = sameArray(layerAnalysis.order, profile.layers.order)
    ? finding(
        "layers.order",
        "aligned",
        "Global layer order matches the first observed layer appearances",
        profile.layers.order,
        layerAnalysis.order,
      )
    : finding(
        "layers.order",
        layerAnalysis.order.length === 0 ? "missing" : "drifted",
        layerAnalysis.order.length === 0
          ? "No top-level layer order found in the global stylesheet or its known local imports"
          : `Global layer order differs from the profile; first appearances: ${layerAnalysis.firstAppearances
              .map(({ topLevel, source }) => `${topLevel} (${source.path}:${source.line})`)
              .join(", ")}`,
        profile.layers.order,
        layerAnalysis.order,
      );
  orderFinding.evidence = layerAnalysis.firstAppearances;
  findings.push(orderFinding);
  if (layerAnalysis.unknownImports.length > 0) {
    findings.push(
      finding(
        "layers.imports",
        "not-verifiable",
        `Some CSS imports cannot be resolved safely; effective layer order may be incomplete (${layerAnalysis.unknownImports
          .map(({ specifier, reason }) => `${specifier ?? "unknown"}: ${reason}`)
          .join("; ")})`,
        undefined,
        layerAnalysis.unknownImports,
        verifyCommandFor(profile),
      ),
    );
  }
  return { findings };
}

function layerOwnershipFinding(resolved, module) {
  const id = `layers.ownership.${module.name}`;
  const matchingOwners = resolveLayerOwner(resolved, module.path).matches;
  if (matchingOwners.length === 0) {
    return finding(
      id,
      "missing",
      "No layer-ownership glob matches this shared module",
      module.layer,
    );
  }
  if (matchingOwners.length > 1) {
    return finding(
      id,
      "ambiguous",
      "More than one layer-ownership glob matches this shared module",
      undefined,
      matchingOwners,
    );
  }
  const [owner] = matchingOwners;
  return owner.layer === module.layer
    ? finding(id, "aligned", `${owner.glob} owns ${module.layer}`)
    : finding(id, "drifted", "Ownership glob assigns a different layer", module.layer, owner.layer);
}

export async function auditModuleLayers({ root, profile, resolved }) {
  const findings = [];
  for (const module of profile.sharedApi.modules) {
    const modulePath = resolveInside(root, module.path);
    if (!(await exists(modulePath))) {
      continue;
    }

    const moduleLayerAnalysis = await analyzeLayerOrder({ entryPath: modulePath, root });
    const ownsLayer = moduleLayerAnalysis.firstAppearances.some(
      ({ name }) => name === module.layer,
    );
    findings.push(
      ownsLayer
        ? finding(`layers.module.${module.name}`, "aligned", `${module.path} owns ${module.layer}`)
        : finding(
            `layers.module.${module.name}`,
            "drifted",
            "Shared module does not declare its profiled layer",
            module.layer,
          ),
      layerOwnershipFinding(resolved, module),
    );
  }
  return { findings };
}

export async function auditSharedExports({ root, profile }) {
  const findings = [];
  const entryPointPath = resolveInside(root, profile.sharedApi.entryPoint);
  if (!(await exists(entryPointPath))) {
    return { findings };
  }

  const entryPointSource = await readText(entryPointPath);
  for (const module of profile.sharedApi.modules) {
    if (!module.export) {
      continue;
    }

    findings.push(
      new RegExp(`\\b${escapeRegExp(module.export)}\\b`).test(entryPointSource)
        ? finding(`styles.export.${module.name}`, "aligned", module.export)
        : finding(
            `styles.export.${module.name}`,
            "missing",
            "Recorded shared export is absent from the entry point",
            module.export,
          ),
    );
  }
  return { findings };
}

async function collectStaticConfigText(root, appRoot, buildConfigs) {
  const candidates = [
    path.join(root, "package.json"),
    path.join(root, "tsconfig.json"),
    path.join(appRoot, "package.json"),
    path.join(appRoot, "tsconfig.json"),
    ...buildConfigs,
  ];

  const texts = [];
  for (const candidate of new Set(candidates)) {
    if (await exists(candidate)) {
      texts.push(await readText(candidate));
    }
  }

  return texts.join("\n");
}

export async function auditAliases({ root, profile, appRoot, buildConfigs }) {
  const staticConfigText = await collectStaticConfigText(root, appRoot, buildConfigs);
  const verifyCommand = buildCheckCommandFor(profile);
  const findings = [
    ["alias.bare", profile.alias.bare],
    ["alias.subpath", profile.alias.subpath],
  ].map(([id, alias]) =>
    // Match the alias as a complete quoted key or value. A bare substring search
    // would let "#styles/*" satisfy "#styles" and hide a missing bare mapping.
    new RegExp(`["']${escapeRegExp(alias)}["']`).test(staticConfigText)
      ? finding(
          id,
          "not-verifiable",
          `Alias is declared but resolution is not statically provable: ${alias}`,
          undefined,
          undefined,
          verifyCommand,
        )
      : finding(
          id,
          "missing",
          `Alias is not declared in package, TypeScript, or build configuration: ${alias}`,
          alias,
          undefined,
          verifyCommand,
        ),
  );
  return { findings };
}

async function countSourceImports({ root, profile, appRoot, globalPath }) {
  const stylesRoot = resolveInside(root, profile.stylesRoot);
  const relativeGlobal = path.relative(stylesRoot, globalPath).split(path.sep).join("/");
  const globalSpecifier = `${profile.alias.bare}/${relativeGlobal}`;
  const sourceFiles = await walk(
    appRoot,
    (filePath) => SOURCE_EXTENSIONS.has(path.extname(filePath)) && !filePath.endsWith(".d.ts"),
  );
  let count = 0;
  for (const sourceFile of sourceFiles) {
    const source = await readText(sourceFile);
    for (const match of source.matchAll(/\bimport\s+(?:[^"']*?\s+from\s+)?["']([^"']+)["']/g)) {
      const specifier = match[1];
      if (
        specifier === globalSpecifier ||
        (specifier.startsWith(".") &&
          path.resolve(path.dirname(sourceFile), specifier) === globalPath)
      ) {
        count += 1;
      }
    }
  }
  return { count, globalSpecifier };
}

// Nuxt resolves `~/` and `@/` against srcDir, and `~~/` and `@@/` against the
// project root.
function resolveFrameworkPath(entry, { appRoot, configDir, srcDir }) {
  const rooted = entry.match(/^(~~|@@|~|@)\/(.*)$/);
  if (rooted) {
    const base = rooted[1].length === 2 ? appRoot : path.join(appRoot, srcDir);
    return path.resolve(base, rooted[2]);
  }
  return entry.startsWith(".") ? path.resolve(configDir, entry) : undefined;
}

async function countConfigEntries({ appRoot, globalPath, buildConfigs }, adapter) {
  if (buildConfigs?.length !== 1) return { status: "not-verifiable", reason: "no single config" };
  const entries = readConfigStringArray(await readText(buildConfigs[0]), {
    ...adapter,
    key: adapter.globalStylesheetKey,
  });
  if (entries.status === "missing") return { status: "supported", count: 0 };
  if (entries.status !== "supported") return entries;
  const context = { appRoot, configDir: path.dirname(buildConfigs[0]), srcDir: adapter.srcDir };
  return {
    status: "supported",
    count: entries.values.filter((entry) => resolveFrameworkPath(entry, context) === globalPath)
      .length,
  };
}

export async function auditGlobalImport(context) {
  const { profile } = context;
  const { count: sourceCount, globalSpecifier } = await countSourceImports(context);
  const adapter = BUILD_ADAPTERS[profile.adapter.name];
  if (!adapter?.globalStylesheetKey) {
    return {
      findings: [
        sourceCount === 1
          ? finding("styles.global-import", "aligned", globalSpecifier, 1, 1)
          : finding(
              "styles.global-import",
              sourceCount === 0 ? "missing" : "drifted",
              "Global stylesheet must be imported exactly once",
              1,
              sourceCount,
            ),
      ],
    };
  }

  const key = `${adapter.configId}.${adapter.globalStylesheetKey}`;
  const config = await countConfigEntries(context, adapter);
  if (config.status !== "supported") {
    return {
      findings: [
        finding(
          "styles.global-import",
          "not-verifiable",
          `Cannot read ${key}: ${config.reason}`,
          undefined,
          undefined,
          verifyCommandFor(profile),
        ),
      ],
    };
  }
  if (config.count === 1 && sourceCount === 0) {
    return {
      findings: [finding("styles.global-import", "aligned", `Listed once in ${key}`, 1, 1)],
    };
  }
  return {
    findings: [
      finding(
        "styles.global-import",
        config.count + sourceCount === 0 ? "missing" : "drifted",
        `List the global stylesheet exactly once in ${key} and import it nowhere else; ` +
          `${adapter.label} emits component CSS before a source import, which breaks the layer order`,
        { [key]: 1, sourceImports: 0 },
        { [key]: config.count, sourceImports: sourceCount },
      ),
    ],
  };
}

const INLINE_STYLE = /<style\s+is:inline\s*>([\s\S]*?)<\/style>/g;
const LAYER_STATEMENT = /@layer\s+([^;{]+);/;

export async function auditInlineLayerOrder({ root, profile, appRoot }) {
  if (!BUILD_ADAPTERS[profile.adapter.name]?.inlineLayerOrder) return { findings: [] };
  const expected = profile.layers.order;
  const statements = [];
  for (const file of await walk(appRoot, (filePath) => filePath.endsWith(".astro"))) {
    for (const [, body] of (await readText(file)).matchAll(INLINE_STYLE)) {
      const statement = body.match(LAYER_STATEMENT);
      if (!statement) continue;
      statements.push({
        file: path.relative(root, file),
        order: statement[1].split(",").map((name) => name.trim()),
      });
    }
  }
  const aligned = statements.filter(({ order }) => order.join() === expected.join());
  if (aligned.length > 0) {
    return {
      findings: [
        finding(
          "astro.inline-layer-order",
          "aligned",
          aligned.map(({ file }) => file).join(", "),
          expected,
          expected,
        ),
      ],
    };
  }
  return {
    findings: [
      statements.length > 0
        ? finding(
            "astro.inline-layer-order",
            "drifted",
            `Inline layer order in ${statements[0].file} differs from the profile`,
            expected,
            statements[0].order,
          )
        : finding(
            "astro.inline-layer-order",
            "missing",
            "No layout declares the layer order in a <style is:inline> block; Astro emits CSS in import order",
            expected,
          ),
    ],
  };
}

// Matches a <style> tag that carries a bare or named `module` attribute.
const STYLE_MODULE_BLOCK = /<style\b(?=[^>]*\smodule(?=[\s=>]))[^>]*>/g;

export async function auditVueStyleModules({ root, profile, appRoot }) {
  if (!BUILD_ADAPTERS[profile.adapter.name]?.forbidStyleModuleBlocks) return { findings: [] };
  const offenders = [];
  for (const file of await walk(appRoot, (filePath) => filePath.endsWith(".vue"))) {
    if ((await readText(file)).match(STYLE_MODULE_BLOCK)) offenders.push(path.relative(root, file));
  }
  return {
    findings: [
      offenders.length === 0
        ? finding("vue.style-module", "aligned", "No <style module> blocks in .vue files")
        : finding(
            "vue.style-module",
            "drifted",
            "Move <style module> blocks into .module.css files imported in <script setup>; " +
              "inline modules get no generated declarations and skip the layer audits",
            [],
            offenders,
          ),
    ],
  };
}
