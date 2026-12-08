import path from "node:path";

import { escapeRegExp, exists, resolveInside, walk } from "./lib.mjs";
import { finding, readText } from "./audit-shared.mjs";

async function readExistingFiles(root, projectPaths) {
  const texts = [];
  for (const projectPath of projectPaths) {
    const filePath = resolveInside(root, projectPath);
    if (await exists(filePath)) {
      texts.push(await readText(filePath));
    }
  }
  return texts;
}

function themeModeFindings(colorTokens, globalCss) {
  const findings = [
    /color-scheme\s*:/.test(globalCss)
      ? finding("colors.color-scheme", "aligned", "color-scheme mapping found")
      : finding("colors.color-scheme", "missing", "color-scheme mapping is absent"),
  ];

  for (const mode of colorTokens.modes.filter((mode) => mode !== "system")) {
    const modePattern = new RegExp(
      `\\[${escapeRegExp(colorTokens.themeAttribute)}\\s*=\\s*["']${escapeRegExp(mode)}["']\\]`,
    );
    findings.push(
      modePattern.test(globalCss)
        ? finding(`colors.theme-mode.${mode}`, "aligned", mode)
        : finding(
            `colors.theme-mode.${mode}`,
            "missing",
            "Global stylesheet does not map this recorded theme mode",
            mode,
          ),
    );
  }
  return findings;
}

async function scanComponentModules({ root, appRoot, colorTokens }, paletteTokens) {
  const moduleFiles = await walk(appRoot, (filePath) => filePath.endsWith(".module.css"));
  const paletteViolations = [];
  const themeSelectorViolations = [];
  const themeSelector = new RegExp(`\\[${escapeRegExp(colorTokens.themeAttribute)}(?:\\s*=|\\])`);

  for (const moduleFile of moduleFiles) {
    const css = await readText(moduleFile);
    const relativeModule = path.relative(root, moduleFile);
    if (
      [...paletteTokens].some((token) =>
        new RegExp(`var\\(\\s*${escapeRegExp(token)}(?:\\s*[,)]|\\s*$)`).test(css),
      )
    ) {
      paletteViolations.push(relativeModule);
    }
    if (themeSelector.test(css)) {
      themeSelectorViolations.push(relativeModule);
    }
  }

  return { scannedModules: moduleFiles.length > 0, paletteViolations, themeSelectorViolations };
}

function boundaryFindings(profile, scan) {
  // An empty scan proves nothing; only a scan that actually read component
  // modules may report these boundaries as aligned.
  const unscanned = (id) =>
    finding(
      id,
      "not-verifiable",
      `No component modules were found under ${profile.appRoot}`,
      undefined,
      undefined,
      profile.commands?.["css:check"] ?? profile.commands?.["css:types"],
    );
  return [
    !scan.scannedModules
      ? unscanned("colors.palette-boundary")
      : scan.paletteViolations.length === 0
        ? finding("colors.palette-boundary", "aligned", "Component modules avoid palette tokens")
        : finding(
            "colors.palette-boundary",
            "drifted",
            "Component modules consume primitive palette tokens",
            "semantic color roles only",
            scan.paletteViolations,
          ),
    !scan.scannedModules
      ? unscanned("colors.theme-ownership")
      : scan.themeSelectorViolations.length === 0
        ? finding(
            "colors.theme-ownership",
            "aligned",
            "Component modules do not own theme selectors",
          )
        : finding(
            "colors.theme-ownership",
            "drifted",
            "Component modules contain the application theme selector",
            profile.colorTokens.themeOwner,
            scan.themeSelectorViolations,
          ),
  ];
}

export async function auditColorTokens({ root, profile, appRoot, globalCss }) {
  const { colorTokens } = profile;
  if (!colorTokens.enabled) {
    return { findings: [] };
  }

  const themeOwnerCss = (await readExistingFiles(root, [colorTokens.themeOwner])).join("\n");
  const findings = themeModeFindings(colorTokens, `${globalCss}\n${themeOwnerCss}`);

  const paletteTokens = new Set();
  for (const paletteCss of await readExistingFiles(root, colorTokens.paletteFiles)) {
    for (const match of paletteCss.matchAll(/(--[\w-]+)\s*:/g)) {
      paletteTokens.add(match[1]);
    }
  }
  findings.push(
    paletteTokens.size > 0
      ? finding(
          "colors.palette-definitions",
          "aligned",
          `${paletteTokens.size} palette tokens found`,
        )
      : finding("colors.palette-definitions", "missing", "No palette token definitions found"),
  );

  const semanticTexts = await readExistingFiles(root, colorTokens.semanticFiles);
  findings.push(
    semanticTexts.some((css) => /light-dark\s*\(/.test(css))
      ? finding("colors.semantic-mapping", "aligned", "light-dark semantic mapping found")
      : finding("colors.semantic-mapping", "missing", "No light-dark semantic mapping found"),
  );

  const scan = await scanComponentModules({ root, appRoot, colorTokens }, paletteTokens);
  findings.push(...boundaryFindings(profile, scan));
  return { findings };
}
