#!/usr/bin/env node

import path from "node:path";
import process from "node:process";

import {
  COMMON_CLI_OPTIONS,
  exists,
  isEntryPoint,
  parseCliArgs,
  readJson,
  resolveInside,
  walk,
} from "./lib.mjs";
import { validateInput } from "./contract.mjs";
import { analyzeCiOrder } from "./ci-analysis.mjs";
import { analyzeViteConfig, usesUnimportedDefineConfig } from "./vite-analysis.mjs";
import { BUILD_ADAPTERS } from "./adapters.mjs";
import { buildCheckCommandFor, finding, readText, verifyCommandFor } from "./audit-shared.mjs";
import { auditProfileContract, auditVersions } from "./audit-profile.mjs";
import {
  auditAliases,
  auditGlobalImport,
  auditGlobalLayerOrder,
  auditInlineLayerOrder,
  auditModuleLayers,
  auditRequiredPaths,
  auditSharedExports,
  auditVueStyleModules,
  loadGlobalStylesheet,
} from "./audit-styles.mjs";
import { auditColorTokens } from "./audit-colors.mjs";

export { validateInput as validateProfile };

async function detectPackageManager(root) {
  const markers = [
    ["pnpm", "pnpm-lock.yaml"],
    ["yarn", "yarn.lock"],
    ["bun", "bun.lock"],
    ["bun", "bun.lockb"],
    ["npm", "package-lock.json"],
  ];
  const detected = [];

  for (const [manager, marker] of markers) {
    if (await exists(path.join(root, marker))) {
      detected.push({ manager, marker });
    }
  }

  const managers = [...new Set(detected.map(({ manager }) => manager))];
  if (managers.length > 1) {
    return finding(
      "project.package-manager",
      "ambiguous",
      `Multiple lockfile families found: ${detected.map(({ marker }) => marker).join(", ")}`,
    );
  }

  let packageManagerField;
  const packagePath = path.join(root, "package.json");
  if (await exists(packagePath)) {
    const packageJson = await readJson(packagePath);
    packageManagerField = packageJson.packageManager?.split("@")[0];
  }

  if (packageManagerField && managers[0] && packageManagerField !== managers[0]) {
    return finding(
      "project.package-manager",
      "ambiguous",
      "packageManager disagrees with the lockfile",
      packageManagerField,
      managers[0],
    );
  }

  const selected = packageManagerField ?? managers[0];
  return selected
    ? finding("project.package-manager", "aligned", selected, selected, selected)
    : finding(
        "project.package-manager",
        "not-verifiable",
        "No package-manager marker found",
        undefined,
        undefined,
        "node -p \"require('./package.json').packageManager\"",
      );
}

async function auditPackageManager({ root }) {
  return { findings: [await detectPackageManager(root)] };
}

async function auditAppRoot({ root, profile }) {
  let appRoot;
  try {
    appRoot = resolveInside(root, profile.appRoot);
  } catch (error) {
    return { findings: [finding("project.app-root", "ambiguous", error.message)], stop: true };
  }

  return {
    findings: [
      (await exists(appRoot))
        ? finding("project.app-root", "aligned", profile.appRoot)
        : finding(
            "project.app-root",
            "missing",
            "Application root does not exist",
            profile.appRoot,
          ),
    ],
    appRoot,
  };
}

function viteConfigFindings(configText, profile, adapter) {
  const config = analyzeViteConfig(configText, buildCheckCommandFor(profile), adapter);
  const configFinding = (id, status, alignedDetail, missingDetail) =>
    status === "aligned"
      ? finding(id, status, alignedDetail)
      : status === "missing"
        ? finding(id, status, missingDetail)
        : finding(
            id,
            status,
            `${config.reason}; static Vite analysis cannot prove this setting`,
            undefined,
            undefined,
            config.verifyCommand,
          );
  return [
    configFinding(
      "vite.patch-css-modules",
      config.patch,
      "patchCssModules is configured on the exported config",
      "patchCssModules is absent from the exported config",
    ),
    configFinding(
      "vite.source-types",
      config.sourceTypes,
      "Source type generation is enabled on the exported patchCssModules call",
      "generateSourceTypes: true is absent from the exported patchCssModules call",
    ),
    configFinding(
      "vite.class-exports",
      config.classes,
      "Camel-case class export behavior is configured on the exported config",
      "localsConvention: camelCaseOnly is absent from the exported config",
    ),
  ];
}

function defineConfigImportFindings(configText, adapter) {
  if (!adapter.defineConfigName) return [];
  const id = `${adapter.configId.split(".")[0]}.define-config-import`;
  return [
    usesUnimportedDefineConfig(configText, adapter)
      ? finding(
          id,
          "drifted",
          `Import ${adapter.defineConfigName} from ${adapter.defineConfigModule}; ` +
            "the declaration shim loads this config outside the framework",
        )
      : finding(id, "aligned", `${adapter.defineConfigName} is imported or not used`),
  ];
}

const CAMEL_CASE_FLAG = /(?:^|\s)(?:-c|--camelCase)(?=\s|$)/;

// typed-css-modules keys follow the authored class names unless --camelCase
// renames them, and Turbopack exports the authored names, so a renamed key
// typechecks but reads undefined at runtime.
async function typedCssModulesFindings(appRoot, profile) {
  const packagePath = path.join(appRoot, "package.json");
  const script = (await exists(packagePath))
    ? (await readJson(packagePath)).scripts?.["css:generate"]
    : undefined;
  if (typeof script !== "string" || !/(?:^|\s)tcm(?=\s|$)/.test(script)) {
    return [
      finding(
        "next.declarations",
        "not-verifiable",
        "The css:generate package script does not run typed-css-modules (tcm)",
        "tcm",
        script,
        verifyCommandFor(profile),
      ),
    ];
  }
  return [
    CAMEL_CASE_FLAG.test(script)
      ? finding(
          "next.declarations",
          "drifted",
          "Remove --camelCase from tcm: Turbopack exports class keys as written, " +
            "so renamed declaration keys read undefined at runtime",
          "tcm without --camelCase",
          script,
        )
      : finding("next.declarations", "aligned", script),
  ];
}

async function declarationFindings({ appRoot, profile, adapter, configPath }) {
  if (adapter.declarationPackage === "typed-css-modules") {
    return typedCssModulesFindings(appRoot, profile);
  }
  return viteConfigFindings(await readText(configPath), profile, adapter);
}

function missingConfigFindings(label) {
  return [
    ["vite.patch-css-modules", `patchCssModules cannot be present without a ${label} config`],
    ["vite.source-types", `Source type generation cannot be present without a ${label} config`],
    ["vite.class-exports", `Class export behavior cannot be present without a ${label} config`],
  ].map(([id, detail]) => finding(id, "missing", detail));
}

// Adapters without a registered build config defer to their own verifier.
// Returns the build configs for the alias phase.
async function auditBuildConfig({ root, profile, appRoot }) {
  const adapter = BUILD_ADAPTERS[profile.adapter.name];
  if (!adapter) {
    return {
      findings: [
        finding(
          "adapter.build-contract",
          "not-verifiable",
          `Use the ${profile.adapter.name} adapter's own executable verifier`,
          undefined,
          undefined,
          buildCheckCommandFor(profile),
        ),
      ],
      buildConfigs: [],
    };
  }

  const buildConfigs = [];
  for (const name of adapter.configNames) {
    const candidate = path.join(appRoot, name);
    if (await exists(candidate)) {
      buildConfigs.push(candidate);
    }
  }

  if (buildConfigs.length === 0 && adapter.configOptional) {
    return {
      findings: [
        finding(adapter.configId, "aligned", `No ${adapter.label} config; none is required`),
        ...(await declarationFindings({ appRoot, profile, adapter })),
      ],
      buildConfigs,
    };
  }
  if (buildConfigs.length === 0) {
    return {
      findings: [
        finding(adapter.configId, "missing", `No ${adapter.label} config found`),
        ...missingConfigFindings(adapter.label),
      ],
      buildConfigs,
    };
  }
  if (buildConfigs.length > 1) {
    return {
      findings: [
        finding(
          adapter.configId,
          "ambiguous",
          `Multiple ${adapter.label} configs found: ${buildConfigs.map((file) => path.basename(file)).join(", ")}`,
        ),
      ],
      buildConfigs,
    };
  }
  return {
    findings: [
      finding(adapter.configId, "aligned", path.relative(root, buildConfigs[0])),
      ...defineConfigImportFindings(await readText(buildConfigs[0]), adapter),
      ...(await declarationFindings({ appRoot, profile, adapter, configPath: buildConfigs[0] })),
    ],
    buildConfigs,
  };
}

function auditCommands({ profile }) {
  // css:generate and css:types are guaranteed by profile validation; the optional
  // CSS-specific static and runtime checks are the ones worth reporting on.
  const optionalKeys = ["css:check", "css:verify"];
  const optionalCommands = optionalKeys.filter((key) => profile.commands?.[key]);
  return {
    findings: [
      optionalCommands.length === 2
        ? finding(
            "commands.profile",
            "aligned",
            "CSS-specific static and runtime checks are recorded",
          )
        : finding(
            "commands.profile",
            "not-verifiable",
            `No recorded CSS-specific ${optionalKeys
              .filter((key) => !profile.commands?.[key])
              .join(" or ")} command`,
            optionalKeys,
            optionalCommands,
            "node .agents/css-modules-harness/scripts/check.mjs --root . --run-declarations",
          ),
    ],
  };
}

async function collectCiFiles(root) {
  const candidates = [];
  const workflowRoot = path.join(root, ".github", "workflows");

  if (await exists(workflowRoot)) {
    candidates.push(...(await walk(workflowRoot, (filePath) => /\.ya?ml$/i.test(filePath))));
  }

  for (const fileName of [".gitlab-ci.yml", "azure-pipelines.yml", "bitbucket-pipelines.yml"]) {
    const candidate = path.join(root, fileName);
    if (await exists(candidate)) {
      candidates.push(candidate);
    }
  }

  return Promise.all(
    [...new Set(candidates)].sort().map(async (filePath) => ({
      path: filePath,
      text: await readText(filePath),
    })),
  );
}

function ciOrderFinding(root, profile, ciFiles) {
  const generateCommand = profile.commands?.["css:generate"];
  const typesCommand = profile.commands?.["css:types"];
  const expected = [generateCommand, typesCommand];
  const ciPaths = () => ciFiles.map(({ path: filePath }) => path.relative(root, filePath));
  const ci = analyzeCiOrder(ciFiles, generateCommand, typesCommand);
  if (ci.ordered && !ci.unsupported) {
    const [{ filePath, job }] = ci.ordered.runs;
    return finding(
      "ci.css-order",
      "aligned",
      `${path.relative(root, filePath)} job ${job} runs the recorded CSS generation command before typechecking`,
    );
  }
  if (ci.unsupported) {
    return finding(
      "ci.css-order",
      "not-verifiable",
      "Static CI analysis cannot prove ordering when a conditional or unsupported step is present",
      expected,
      ciPaths(),
      verifyCommandFor(profile),
    );
  }
  if (ci.reversed) {
    return finding(
      "ci.css-order",
      "drifted",
      "CI must run the recorded CSS generation command before the CSS type command",
      expected,
      [typesCommand, generateCommand],
    );
  }
  if (ci.anyGenerate || ci.anyTypes) {
    return finding(
      "ci.css-order",
      "not-verifiable",
      "Static CI analysis only proves direct run steps in the same job; wrappers, expressions, or independent jobs do not prove command ordering",
      expected,
      ciPaths(),
      verifyCommandFor(profile),
    );
  }
  return finding(
    "ci.css-order",
    "missing",
    "No supported CI run step contains the recorded CSS generation and CSS type commands",
    expected,
    [],
  );
}

async function auditCi({ root, profile }) {
  const ciFiles = await collectCiFiles(root);
  return {
    findings: [
      ciFiles.length === 0
        ? finding("ci.configuration", "missing", "No supported CI configuration was found")
        : ciOrderFinding(root, profile, ciFiles),
    ],
  };
}

// Freshness and runtime behavior need the explicit verify mode; the static
// audit always reports them as not verifiable.
function auditVerifyModeChecks({ profile }) {
  const freshnessCommand = `${profile.commands?.["css:generate"] ?? "the recorded CSS generation command"} && ${profile.commands?.["css:types"] ?? "the recorded CSS type command"}`;
  return {
    findings: [
      finding(
        "types.freshness",
        "not-verifiable",
        `Run explicit verify mode: ${freshnessCommand}`,
        undefined,
        undefined,
        freshnessCommand,
      ),
      finding(
        "runtime.behavior",
        "not-verifiable",
        "Static audit does not execute Vite or a browser; run explicit verify mode",
        undefined,
        undefined,
        verifyCommandFor(profile),
      ),
    ],
  };
}

// Each phase reads the audit context and returns { findings, stop?, ...facts }.
// Facts extend the context for later phases; stop ends the audit early.
// Finding order is part of the output contract, so keep this order stable.
const AUDIT_PHASES = [
  auditPackageManager,
  auditProfileContract, // adds inputProfile, resolved, profile
  auditVersions,
  auditAppRoot, // adds appRoot
  auditBuildConfig, // adds buildConfigs
  auditRequiredPaths,
  loadGlobalStylesheet, // adds globalPath, globalExists, globalCss
  auditGlobalLayerOrder,
  auditInlineLayerOrder,
  auditVueStyleModules,
  auditModuleLayers,
  auditSharedExports,
  auditAliases,
  auditGlobalImport,
  auditColorTokens,
  auditCommands,
  auditCi,
  auditVerifyModeChecks,
];

function auditResult(root, profilePath, findings, resolved) {
  return {
    root,
    profilePath,
    status: summarizeStatus(findings),
    findings,
    blockingFindings: findings.filter(isBlockingFinding),
    ...(resolved ? { resolved } : {}),
  };
}

function isBlockingFinding({ id, status }) {
  if (status === "ambiguous") return true;
  if (id === "profile.adapter-version" && ["drifted", "not-verifiable"].includes(status)) {
    return true;
  }
  if (status !== "drifted") return false;
  return (
    id === "profile.methodology-version" ||
    id === "profile.schema-version" ||
    id === "layers.order" ||
    id === "astro.inline-layer-order" ||
    id === "vue.style-module" ||
    id === "next.declarations" ||
    id.startsWith("layers.module.") ||
    id.startsWith("layers.ownership.") ||
    id === "styles.global-import" ||
    id === "colors.palette-boundary" ||
    id === "colors.theme-ownership" ||
    id.startsWith("contract.drift.")
  );
}

export async function auditProject({
  root = process.cwd(),
  profilePath = ".agents/css-modules.json",
} = {}) {
  let context = { root: path.resolve(root), profilePath };
  const findings = [];
  for (const phase of AUDIT_PHASES) {
    const { findings: phaseFindings, stop, ...facts } = await phase(context);
    findings.push(...phaseFindings);
    if (stop) {
      return auditResult(context.root, profilePath, findings);
    }
    context = { ...context, ...facts };
  }
  return auditResult(context.root, profilePath, findings, context.resolved);
}

function summarizeStatus(findings) {
  if (findings.some(({ status }) => status === "ambiguous")) {
    return "ambiguous";
  }
  if (findings.some(({ status }) => status === "drifted")) {
    return "drifted";
  }
  if (findings.some(({ status }) => status === "missing")) {
    return "missing";
  }
  if (findings.some(({ status }) => status === "not-verifiable")) {
    return "not-verifiable";
  }
  return "aligned";
}

export function exitCodeFor(result) {
  if (result.status === "ambiguous") {
    return 2;
  }
  if (
    result.blockingFindings?.some(
      ({ id, status }) => id === "profile.adapter-version" && status === "not-verifiable",
    )
  ) {
    return 1;
  }
  if (["missing", "drifted"].includes(result.status)) {
    return 1;
  }
  return 0;
}

export function formatHuman(result) {
  const lines = [`CSS Modules alignment: ${result.root}`, ""];
  const width = Math.max(...result.findings.map(({ status }) => status.length));
  if (result.blockingFindings?.length) {
    lines.push("Blocking findings: " + result.blockingFindings.map(({ id }) => id).join(", "), "");
  }

  for (const item of result.findings) {
    lines.push(`${item.status.toUpperCase().padEnd(width)}  ${item.id.padEnd(28)}  ${item.detail}`);
    if (item.expected !== undefined) {
      lines.push(`${"".padEnd(width)}  ${"expected".padEnd(28)}  ${JSON.stringify(item.expected)}`);
    }
    if (item.actual !== undefined) {
      lines.push(`${"".padEnd(width)}  ${"actual".padEnd(28)}  ${JSON.stringify(item.actual)}`);
    }
    if (item.verifyCommand) {
      lines.push(`${"".padEnd(width)}  ${"verify".padEnd(28)}  ${item.verifyCommand}`);
    }
  }

  lines.push("", `Result: ${result.status}`);
  return lines.join("\n");
}

function parseArgs(argv) {
  return parseCliArgs(argv, {
    ...COMMON_CLI_OPTIONS,
    check: { type: "boolean", default: false },
  });
}

function usage() {
  return [
    "Usage: node audit.mjs [options]",
    "",
    "--root <path>       project root; defaults to cwd",
    "--profile <path>    profile path relative to root",
    "--format <format>   human or json",
    "--check             CI mode; exit non-zero for missing, drifted, or ambiguous findings",
  ].join("\n");
}

async function main() {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
      process.stdout.write(`${usage()}\n`);
      return;
    }

    const result = await auditProject(options);
    process.stdout.write(
      options.format === "json"
        ? `${JSON.stringify(result, null, 2)}\n`
        : `${formatHuman(result)}\n`,
    );
    process.exitCode = options.check ? exitCodeFor(result) : 0;
  } catch (error) {
    process.stderr.write(`Audit failed: ${error.message}\n`);
    process.exitCode = 2;
  }
}

if (isEntryPoint(import.meta.url)) {
  await main();
}
