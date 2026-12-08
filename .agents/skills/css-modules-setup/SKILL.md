---
name: css-modules-setup
description: Audit, bootstrap, align, migrate, or verify the typed CSS Modules methodology in a project. Run it once when a project adopts the methodology, when the audit reports a version mismatch, or to check that the configuration still matches `.agents/css-modules.json`.
disable-model-invocation: true
---

# Typed CSS Modules setup and alignment

Start this skill manually. It installs or verifies the configuration that the model-invoked `css-modules` skill uses.

Five stack adapters have executable fixtures: Vite + React (`vite-react@1`, the reference), Astro (`astro@1`), Vite + Vue (`vite-vue@1`), Nuxt (`nuxt@1`), and Next.js (`next@1`). The project owns the shared API, the layer topology, the visual values, and the CSS-specific verification commands. For the map from legacy fields to resolved fields, read `references/resolved-contract.md`.

Use the compact, versioned format for new profiles:

```json
{
  "$schema": "./css-modules-harness/assets/css-modules.compact.schema.json",
  "format": "css-modules-compact",
  "version": 1,
  "preset": "vite-react@1",
  "styles": { "root": "src/shared/styles", "alias": "#styles" },
  "composition": "markup",
  "colors": false,
  "checks": "warn"
}
```

The preset derives the entry point, the global stylesheet, the `#styles/*` subpath, the helpers, and the baseline layers. It derives commands only from the actual package scripts and the package-manager metadata. If a command does not exist, the preset does not add it.

Advanced fields keep the custom parts of a project: custom topology, helper names, more than one color file and `modeMapping`, composition rules, documents, exceptions, and frozen classes. The scripts still support legacy profiles. A legacy profile resolves to the same in-memory contract as a compact profile.

## Choose a mode

The plan reports three statuses separately: mutation, compatibility, and verification. A plan with no file actions can still be incompatible. Compatibility blockers stop all writes.

Every run starts with `audit`. Then it continues only into the mode that the user requested.

| Mode          | Purpose                                             | Mutation contract                                                                                                             |
| ------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `audit`       | find the project setup and report alignment         | never writes                                                                                                                  |
| `bootstrap`   | create a selected baseline in an undecided project  | writes after the user accepts a plan                                                                                          |
| `align`       | fill safe gaps around compatible choices            | keeps compatible alternatives                                                                                                 |
| `migrate`     | replace an incompatible convention                  | needs an explicit migration request                                                                                           |
| `verify`      | run behavioral checks and disposable fixtures       | does not edit authored source or config. It can write declared generated outputs to a disposable or approved output location. |
| `show-config` | print the resolved choices and where each came from | read-only. Never writes.                                                                                                      |

A general "set this up" request permits `bootstrap` or `align`. It does not permit `migrate`. Inspection, audit, and verification requests never permit mutation.

To get a deterministic plan, use the bundled setup planner:

```sh
node <css-modules-setup-skill>/scripts/setup.mjs <mode> \
  --root <project-root> \
  --format human
```

By default, the planner does not write. `bootstrap`, `align`, and `migrate` accept `--apply`, but only after you review the printed plan. `migrate` also needs `--authorize-migrate`. `audit` and `verify` reject `--apply`. Verify can plan declaration generation in a disposable or approved location. The planner never runs those commands.

To see the resolved view without writes, run `show-config`:

```sh
node <css-modules-setup-skill>/scripts/setup.mjs show-config \
  --root <project-root> --format human
```

## Step 1: audit the project

The audit reads the Vite options from `vite.config.*` for `vite-react` and `vite-vue`, from the `vite` key of `astro.config.*` for `astro`, and from the `vite` key of `nuxt.config.*` for `nuxt`. Next.js does not use Vite, so for `next` the audit reads the `css:generate` package script instead and accepts a missing `next.config.*`. It recognizes these configuration shapes:

- objects that the file exports directly
- `defineConfig` calls imported from `vite`, from `astro/config` for Astro, or `defineNuxtConfig` imported from `nuxt/config` for Nuxt
- simple arrow functions that return an object

It cannot verify spreads, imported fragments, unresolved factories, or namespace bindings. CI checks recognize direct run steps in the same job.

Read `references/discovery.md`. The bundled audit finds the package manager, application roots, aliases, helpers, shared modules, layers, color files, CSS-specific commands, CI order, and version drift. You must also record the repository instructions, the command failures that existed before you started, and the dirty files.

Run the bundled audit if it is available:

```sh
node <css-modules-setup-skill>/scripts/audit.mjs \
  --root <project-root> \
  --format human \
  --check
```

The audit parses files, but it never imports executable Vite or application configuration. If static analysis cannot prove a check, the audit reports `not-verifiable` and gives a follow-up command.

This step is complete when you selected one application target, every finding has a status, and the target worktree has no changes.

## Step 2: resolve missing choices

Keep an existing project contract if it is coherent.

Ask the user only when the repository cannot give a safe answer. Examples:

- more than one possible application root
- layer-order declarations that conflict
- competing shared-style entry points
- incompatible aliases or helpers
- missing color values, when the user selected the color-token contract
- a requested migration with more than one valid destination

For an undecided greenfield project, the compact preset starts with these choices:

- styles root: `src/shared/styles`
- alias: `#styles`, with bare and subpath resolution
- helpers: `cx` and `cssVars`
- shared modules: empty until the project admits a real reusable style
- layer topology: `reset, base, atoms, ui`
- local component modules: unlayered
- composition: markup

You can edit every item. Module categories and cascade layers are separate decisions. More than one module can belong to one layer.

Use `sharedApi.modules` for an existing API or for an intentional first module. If you do not select a frozen `publicClasses` list, the scripts infer the ordinary public classes. If you select a list, the scripts use it exactly.

Do not ask for a spacing, sizing, typography, or shape scale, and do not create one. If the project already defines such a system, keep it.

This step is complete when every decision that the requested mode needs is either found or explicitly selected.

## Step 3: print the change plan

The human plan and the JSON plan include the audit findings, compatibility blockers, the selected application and package manager, file actions, dependencies, commands, and the integration steps that remain. Replacement actions include the exact content before and after the change.

Before you write, print:

- the target application and package manager
- the mode
- the files to create and to change
- the dependencies and CSS-harness package scripts to add
- the configuration merges
- the compatible alternatives that stay
- the CSS-harness commands that will run
- the explicit non-goals

In `audit` and `verify`, print the plan as a report. Do not offer automatic edits.

This step is complete when the user can see all of the writes before any mutation starts.

## Step 4: apply the configuration

Alignment and bootstrap stop on blocking compatibility findings. Apply only migrations that the scripts support and that the user explicitly requested. Report unsupported migrations.

For Vite + React, read `adapters/vite-react.md`. For Astro, read `adapters/astro.md`. For Vite + Vue, read `adapters/vite-vue.md`. For Nuxt, read `adapters/nuxt.md`. For Next.js, read `adapters/next.md`. For the meaning of the profile and the templates, read `references/project-contract.md`.

If the audit reports a version mismatch, read `references/migrations.md`. Change versions or configuration only in explicit `migrate` mode.

Rules:

- Use the detected package manager and its workspace syntax.
- Never create a second lockfile.
- Do the Vite, TypeScript, package, and CI integration yourself. The planner does not replace those files, and it does not do a general-purpose merge.
- Keep plugins, aliases, CSS options, lifecycle scripts, and user choices.
- Never replace an existing `prepare` command.
- In `bootstrap` or `align`, do not overwrite a file that exists.
- Stop on incompatible drift, unless the user explicitly selected `migrate`.
- If a later phase fails, report each touched file immediately.

When the selected profile enables `enforcement`, read `references/mechanical-enforcement.md`. It tells how setup selects the ESLint or Oxlint engine and which packages each engine needs.

`scripts/setup.mjs` uses the files under `assets/templates/` as parameterized source material. In `bootstrap`, give the values that the developer reviewed with `--inputs <json-path>`. If a required input has no value, the planner returns `needs-input`. It never writes an empty class or an invented visual value in its place.

The palette and semantic color templates apply only when the developer selects the color contract from the article. Visual values need input from the project.

This step is complete when the run applied every planned change, every unplanned conflict stopped the run, and no unrelated file changed. The plan prints the integration steps that the agent must still do.

## Step 5: write the project contract

Use the setup planner to create `.agents/css-modules.json` from the reviewed input. The planner installs both schemas in `.agents/css-modules-harness/assets/`, also when `checks` is `off`. In that folder, the `$schema` of a compact profile points at `css-modules.compact.schema.json`. The `$schema` of a legacy profile points at `css-modules.schema.json`. Validation reads the schemas bundled with the running scripts, whatever the `$schema` value of the profile is.

Earlier setups put the schemas next to the profile. `align` reports those copies as conflicts. `migrate` deletes a copy if its `$id` matches the bundled schema, and it updates the old `$schema` reference. A copy with a different `$id` stays a conflict.

The authored profile records the decisions that the daily skill cannot safely find again. All consumers use the same resolved in-memory profile. The executable configuration is the authority. Do not edit the `show-config` output.

Do not add fields for general spacing or sizing scales. A project-specific extension can document them outside the general schema.

To validate the profile, run:

```sh
node <css-modules-setup-skill>/scripts/audit.mjs \
  --root <project-root> \
  --format json
```

This step is complete when the profile is valid, describes the selected app, and agrees with the executable configuration.

## Step 6: verify the setup

`setup.mjs` prints the planned commands, but it does not run them. Run them separately and record the results before you claim verification. Verification does not change authored source or configuration. Generated declarations and maps must be disposable or explicitly approved.

Run, in this order:

1. The recorded aggregate `css:check --run-declarations`, if it is available. It runs generation and typechecking once, and it reports generated outputs separately.
2. If there is no aggregate, `commands["css:generate"]` and then `commands["css:types"]`. Together they prove that TypeScript accepts access to the generated class keys.
3. `commands["css:check"]`, if the project records a CSS-specific static check.
4. `commands["css:verify"]` or the bundled disposable reference fixture, if the project records one.
5. The read-only audit and the setup dry run, a second time.

Record `css:check` as the bundled `check.mjs --run-declarations` call from `references/mechanical-enforcement.md`. Then one ordered entry point runs declarations, CSS typing, the selected TSX lint engine, Stylelint, and the cross-file contracts. An existing project can record `enforcement.severity` as `warning` first and change it to `error` later. After the aggregate, do not run separate generation or typechecking commands, unless a failure needs a focused reproduction.

Read `references/reference-fixture.md` in two cases: the selected project has no CSS-specific runtime fixture, or you are validating changes to this harness.

Do not add general application commands to the profile. The agent can run an existing build, preview, component test, or package or type command, if that command applies directly. Use it when you must verify aliases, external composition, or production CSS behavior. Report unrelated failures separately.

Do not restyle an existing production component as a smoke test.

Verification must prove these items:

- Bare and subpath aliases resolve.
- External `composes` builds, when the project selected it.
- Generated declarations reject invalid class keys.
- The selected layer precedence works in a browser, when a browser test can run.
- Semantic colors change with `color-scheme`, when the project enabled them.
- Native, ARIA, and private states render correctly.

This step is complete when all of these are true:

- The commands pass, or you isolated the failures that your change caused.
- Every runtime claim has evidence.
- You identified the generated outputs.
- Verify did not change authored files.
- A second setup run proposes no changes.

## Walkthroughs

Inspect, review, apply, and then verify. Install the packages yourself, and do the Vite, TypeScript, package, and CI integration yourself. The planner does not install packages, and it does not merge existing integration files. For step-by-step examples, read `references/walkthroughs.md`. It covers a minimal compact start, the admission of the first shared module, and a legacy-to-compact migration.

## Step 7: report results and recovery steps

Report:

- the selected mode and application
- the files you created and changed
- the alternatives that stayed
- the CSS-harness commands and their results
- the runtime cases you verified
- the `not-verifiable` cases
- which failures existed before and which your change caused
- scoped rollback instructions for the touched files

If the run fails partway, do not erase the successful changes that the user owns. Name the last completed phase and every touched file.

This step is complete when the user can repeat the verification and, if necessary, reverse only the changes of this setup.

## CLI exit codes

| Code | Meaning                                                                                            |
| ---- | -------------------------------------------------------------------------------------------------- |
| 0    | The plan is valid. Static uncertainty can remain. The output shows it with follow-up commands.     |
| 1    | Actionable incompatibility. This includes an unsupported version or a blocked apply.               |
| 2    | Invalid input, an ambiguous target, a file conflict, or missing developer input that is necessary. |

`audit.mjs --check` and `setup.mjs --check` use the same contract: aligned, missing, drifted, ambiguous. Static uncertainty alone still gives exit 0. Exit 0 does not mean runtime success. When infrastructure is missing, a second dry run reports compatibility as missing, not as full alignment.

## Compatibility taxonomy

| Status                   | Meaning                                                        |
| ------------------------ | -------------------------------------------------------------- |
| `aligned`                | matches the portable contract and the recorded project choices |
| `missing`                | a necessary selected capability does not exist                 |
| `drifted`                | the executable configuration conflicts with the profile        |
| `ambiguous`              | more than one valid owner or target exists                     |
| `not-verifiable`         | static inspection cannot safely prove the behavior             |
| `compatible-alternative` | a different implementation, with verified equivalent behavior  |

## Completion

Setup is complete when all of these are true:

- The project contract is explicit.
- The configuration and the profile agree.
- Verification ran.
- A second dry run proposes no changes and finds no compatibility blockers.

Do not use production components as test fixtures. Do not migrate without permission.
