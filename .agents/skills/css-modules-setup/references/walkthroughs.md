# Setup walkthroughs

Read this reference for worked examples: a first compact setup, the admission of the first shared module, and the migration of a legacy profile.

Inspect, review, apply, and then verify. Install the packages yourself, and do the Vite, TypeScript, package, and CI integration yourself. The planner does not install packages, and it does not merge existing integration files.

## Minimal compact start

1. Put the versioned compact example in `compact-profile.json` in the project root. (`--profile-source` resolves inside `--root`.) Then inspect the project:

   ```sh
   node <css-modules-setup-skill>/scripts/audit.mjs \
     --root <project-root> --format human --check
   ```

2. Review the plan. The plan does not write. For a new Vite + React target, use `bootstrap` with `--profile-source compact-profile.json`. If the profile has no `sharedApi.modules` and has `colors: false`, bootstrap needs no template values. It creates the helpers, a usable empty barrel, the global layer setup, and the verification configuration. It does not create a placeholder class.

3. Apply the plan only after you review the exact set of writes:

   ```sh
   node <css-modules-setup-skill>/scripts/setup.mjs bootstrap \
     --root <project-root> --profile-source compact-profile.json \
     --format human --apply
   ```

4. Do the Vite, TypeScript, and package integration steps that the plan prints for the agent. Then inspect the resolved result with `show-config`. Run these commands:
   - the recorded generation and typecheck command
   - the bundled `check.mjs --run-declarations`, when enforcement is enabled
   - the related build
   - a final read-only audit

   Report generated declarations and maps separately from authored edits.

## Admit the first shared module later

When the project review finds the first reusable style, add it in a scoped edit:

1. Add its `name`, the optional `export`, the CSS `path`, and the resolved `layer` to `sharedApi.modules` in the authored compact profile. This profile is usually `.agents/css-modules.json`. Keep the selected `sharedApi.admissionRule`, for example `project-review`.
2. Write the real `.module.css` file. Export it from the existing shared entry point, and update the intended consumer. Review the module, barrel, and consumer edits explicitly. `align` does not generate their content.
3. Run `align` to validate the updated profile and the set of writes. Then run the recorded `css:generate` and `css:types` commands, the related build, and the bundled source checker. If the profile has no `publicClasses`, the generated declaration exposes the ordinary public classes.
4. Add `publicClasses` only when the project wants a frozen API. The checker then reports `css-modules/shared-public-class` in two cases: an authored class that is not on the list, and a listed class that the module no longer has.

## Advanced choices and migration

Add `helpers`, `layers`, `sharedApi.modules`, `styles.entryPoint`, `styles.globalStylesheet`, `runtimeVerification`, `exceptions`, or `enforcement` only when the project needs them. An enabled `colors` object must name every palette and semantic file, the theme owner, the attribute, the modes, and the custom `modeMapping`. The values come from reviewed `--inputs` data. Set `lintEngine` only to override the discovered engine. For example, set `"oxlint"` in a project that has no linter yet, or in a project that runs both linters.

For an existing legacy profile, first inspect and review the migration candidate. Then apply it only with this explicit command:

```sh
node <css-modules-setup-skill>/scripts/setup.mjs migrate \
  --root <project-root> --to compact --authorize-migrate \
  --format human --apply
```

Read `references/migrations.md` to learn what the migration keeps, what it deletes, and what blocks it.

Read `references/resolved-contract.md` for the complete field map, the provenance labels, the exact-one-owner rule, and the limits of static evidence. Read `adapters/vite-react.md` for the narrow integration steps that make aliases, declaration generation, and production builds executable.
