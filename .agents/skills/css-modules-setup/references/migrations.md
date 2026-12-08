# Profile and adapter migrations

Read this reference when the audit reports a methodology, profile-schema, or adapter-version mismatch.

## Version ownership

- `skillPackageVersion` identifies the distributable skill bundle of this repository.
- `methodologyVersion` identifies the portable styling contract.
- `profileSchemaVersion` identifies the JSON profile shape.
- `adapter.name` and `adapter.version` identify the tested stack integration.
- `format: "css-modules-compact"` and `version: 1` identify the compact authoring shape. The legacy profile shape has no compact format discriminator.
- The installed skill revision is a separate value. An update to a skill does not give permission to change a project profile.

`../versions.json` holds the executable values and the minimum adapter versions. The audit reads the same manifest.

## Released contracts

### Methodology 1.0.0 / schema 1 / Vite + React adapter 1.0.0

This release is the first versioned contract. A move from an unversioned or `0.x` profile can add:

- explicit methodology, profile-schema, and adapter versions
- fields for the shared API, layer ownership, composition, and color contract that the project selects
- CSS-only commands and optional runtime verification cases
- optional enforcement severity, private boolean attributes, public shared classes, and narrow rule exceptions

The expected diff touches only the profile, the bundled harness files, the selected CSS package scripts and dependencies, and the configuration that the selected adapter needs. Aliases, layers, shared boundaries, admission rules, and accepted exceptions stay when they are still compatible.

### Astro adapter 1.0.0

This release adds the `astro@1` preset. It uses methodology 1.0.0 and schema 1, so a Vite + React profile needs no change. A legacy profile with `adapter.name: "astro"` migrates to `astro@1`.

### Vite + Vue adapter 1.0.0

This release adds the `vite-vue@1` preset. It uses methodology 1.0.0 and schema 1, so other profiles need no change. A legacy profile with `adapter.name: "vite-vue"` migrates to `vite-vue@1`. The audit adds the blocking `vue.style-module` finding for this adapter only.

### Nuxt adapter 1.0.0

This release adds the `nuxt@1` preset. It uses methodology 1.0.0 and schema 1, so other profiles need no change. A legacy profile with `adapter.name: "nuxt"` migrates to `nuxt@1`. For this adapter only, `styles.global-import` counts the `css` entries in `nuxt.config.*` and requires zero source imports, and the audit adds the non-blocking `nuxt.define-config-import` finding.

### Next.js adapter 1.0.0

This release adds the `next@1` preset. It uses methodology 1.0.0 and schema 1, so other profiles need no change. A legacy profile with `adapter.name: "next"` migrates to `next@1`. For this adapter only, `css-modules/class-pattern` requires camelCase class names, because Turbopack exports class keys as written. The audit reads the `css:generate` package script instead of a Vite config and adds the `next.declarations` finding, which blocks when `tcm` runs with `--camelCase`.

## Migration boundary

The audit only reports version drift. It does not rewrite the profile, the configuration, or the source.

Legacy-to-compact migration is a separate, explicit operation:

```sh
node scripts/setup.mjs migrate --to compact --authorize-migrate --format human
```

The planner builds a compact candidate and resolves both inputs through `contract.mjs`. It compares the resulting profiles before it plans a replacement.

The migration keeps custom topology, helper names, barrel paths, shared module exports and frozen classes, all palette and semantic files and `modeMapping`, commands, documents, composition rules, runtime guidance, and exceptions. If the compact format cannot hold a field without loss, the blocker names the field and the planner writes nothing.

The `$schema` of the candidate points at `./css-modules-harness/assets/css-modules.compact.schema.json`. The plan also removes `.agents/css-modules.schema.json` and `.agents/css-modules.compact.schema.json` when their `$id` matches the related bundled schema. A file with a different `$id` is a conflict. After a change from Oxlint to ESLint, the plan also removes the Oxlint adapter files that are no longer in use.

The plan lists every deletion. The apply fails if a planned file changed after the planner made the plan. A second run reports `already-compact` and plans no changes. Audit, align, daily checks, and `show-config` never do this migration.

Before `migrate` mode writes:

1. Compare the installed schema and adapter with the project versions.
2. List the behavior changes, the profile changes, and the expected file diffs.
3. For legacy-to-compact, compare the resolved contracts and show the differences for each field.
4. Where they are compatible, keep the aliases, boundaries, layers, admission rules, colors, commands, and exceptions that the project selected.
5. Ask for each decision that the new contract cannot derive.
6. Get an explicit migration request.

When discovery is ambiguous, run `scripts/verify-installation.mjs` before the migration. Update or remove old project and global copies before you rely on the new contract.

After the migration, run profile validation, project verification, the read-only audit, and a second dry run. Report each accepted deviation that remains.

The migration is complete when the project has an explicit migration plan, no compatible project choice changed silently, and a second run proposes no changes.
