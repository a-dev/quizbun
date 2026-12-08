import { readFile } from "node:fs/promises";
import path from "node:path";

import { exists, readJson, resolveInside, walk } from "./lib.mjs";
import {
  discoverProjectFacts,
  isCompactInput,
  resolveContract,
  validateInput,
} from "./contract.mjs";
import { APP_CONFIG_NAMES } from "./adapters.mjs";
import { finding, verifyCommandFor } from "./audit-shared.mjs";

const VERSION_CONTRACT = JSON.parse(
  await readFile(new URL("../versions.json", import.meta.url), "utf8"),
);
const SUPPORTED_METHODOLOGY_MAJOR = versionMajor(VERSION_CONTRACT.methodologyVersion);
const SUPPORTED_PROFILE_SCHEMA = VERSION_CONTRACT.profileSchemaVersion;
const SUPPORTED_COMPACT_SCHEMA = VERSION_CONTRACT.compactSchemaVersion ?? 1;
const SUPPORTED_ADAPTERS = new Map(
  Object.entries(VERSION_CONTRACT.adapters).map(([name, adapter]) => [
    name,
    versionMajor(adapter.version),
  ]),
);

function versionMajor(version) {
  return Number.parseInt(version.split(".")[0], 10);
}

async function missingProfileFindings(root, profilePath) {
  const findings = [
    finding("profile.exists", "missing", `Profile not found: ${profilePath}`, profilePath),
  ];

  const candidateConfigs = await walk(root, (filePath) =>
    APP_CONFIG_NAMES.has(path.basename(filePath)),
  );
  if (candidateConfigs.length > 1) {
    findings.push(
      finding(
        "project.app-root",
        "ambiguous",
        `Profile is required to select one of ${candidateConfigs.length} applications`,
        undefined,
        candidateConfigs.map((file) => path.relative(root, path.dirname(file))),
      ),
    );
  } else if (candidateConfigs.length === 1) {
    findings.push(
      finding(
        "project.app-root",
        "not-verifiable",
        `Candidate application found at ${path.relative(root, path.dirname(candidateConfigs[0]))}; record it in the profile`,
        undefined,
        undefined,
        "node scripts/audit.mjs --format human --profile .agents/css-modules.json",
      ),
    );
  }
  return findings;
}

// Reads, validates, and resolves the profile. Stops the audit when the
// profile is absent, unparseable, or has an invalid shape.
export async function auditProfileContract({ root, profilePath }) {
  const profileFile = resolveInside(root, profilePath);
  if (!(await exists(profileFile))) {
    return { findings: await missingProfileFindings(root, profilePath), stop: true };
  }

  let inputProfile;
  try {
    inputProfile = await readJson(profileFile);
  } catch (error) {
    return { findings: [finding("profile.parse", "ambiguous", error.message)], stop: true };
  }

  const profileErrors = validateInput(inputProfile, {
    // Version compatibility is reported as its own finding below. Keeping
    // that dispatch separate prevents an unsupported schema from hiding the
    // actionable version drift behind a generic shape error.
    ignoreVersion: true,
  });
  if (profileErrors.length > 0) {
    return {
      findings: [finding("profile.schema", "ambiguous", profileErrors.join("; "))],
      stop: true,
    };
  }

  const discoveredFacts = await discoverProjectFacts(root);
  const resolved = resolveContract(inputProfile, { discoveredFacts });
  const findings = [
    finding(
      "profile.schema",
      "aligned",
      isCompactInput(inputProfile) ? "Compact profile shape is valid" : "Profile shape is valid",
    ),
  ];
  for (const item of resolved.drift) {
    findings.push(
      finding(
        `contract.drift.${item.field.replaceAll(".", "-")}`,
        "drifted",
        item.detail,
        item.explicit,
        item.discovered,
      ),
    );
  }
  for (const item of resolved.ambiguities) {
    findings.push(
      finding(
        `contract.ambiguous.${item.field}`,
        "ambiguous",
        `${item.field} has multiple discovered values; select one explicitly`,
        undefined,
        item.values,
      ),
    );
  }

  return { findings, inputProfile, resolved, profile: resolved.profile };
}

export function auditVersions({ inputProfile, profile }) {
  const findings = [];
  const methodologyMajor = versionMajor(profile.methodologyVersion);
  findings.push(
    methodologyMajor === SUPPORTED_METHODOLOGY_MAJOR
      ? finding("profile.methodology-version", "aligned", profile.methodologyVersion)
      : finding(
          "profile.methodology-version",
          "drifted",
          "Installed audit does not support this methodology major; plan an explicit migration",
          SUPPORTED_METHODOLOGY_MAJOR,
          methodologyMajor,
        ),
  );

  const compact = isCompactInput(inputProfile);
  const profileSchemaVersion = compact ? inputProfile.version : profile.profileSchemaVersion;
  const supportedSchemaVersion = compact ? SUPPORTED_COMPACT_SCHEMA : SUPPORTED_PROFILE_SCHEMA;
  findings.push(
    profileSchemaVersion === supportedSchemaVersion
      ? finding("profile.schema-version", "aligned", profileSchemaVersion)
      : finding(
          "profile.schema-version",
          "drifted",
          "Installed audit does not support this profile schema; plan an explicit migration",
          supportedSchemaVersion,
          profileSchemaVersion,
        ),
  );

  const { name, version } = profile.adapter;
  const supportedAdapterMajor = SUPPORTED_ADAPTERS.get(name);
  const adapterMajor = versionMajor(version);
  if (supportedAdapterMajor === undefined) {
    findings.push(
      finding(
        "profile.adapter-version",
        "not-verifiable",
        `No executable adapter is bundled for ${name}@${version}`,
        undefined,
        undefined,
        verifyCommandFor(profile),
      ),
    );
  } else {
    findings.push(
      adapterMajor === supportedAdapterMajor
        ? finding("profile.adapter-version", "aligned", `${name}@${version}`)
        : finding(
            "profile.adapter-version",
            "drifted",
            "Installed audit does not support this adapter major; plan an explicit migration",
            supportedAdapterMajor,
            adapterMajor,
          ),
    );
  }

  return { findings };
}
