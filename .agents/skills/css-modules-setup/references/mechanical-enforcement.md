# Mechanical enforcement

Read this reference in three cases: the project enables checks in `.agents/css-modules.json`, you add `css:check`, or a checker finding needs an exception. Legacy `enforcement` and compact `checks` resolve to the same checker settings.

## One aggregate command

The project command in `commands["css:check"]` must start the bundled checker with declaration verification:

```sh
node .agents/css-modules-harness/scripts/check.mjs \
  --root . \
  --run-declarations
```

The command runs the recorded `css:generate` and `css:types` commands one time. It reports those generated declaration outputs separately from authored edits. Then it runs:

1. The `css-modules/*` TSX rules for state, class lookup, and inline styles, on the resolved lint engine (ESLint or Oxlint).
2. The Stylelint rules for selectors, colors, layers, and `!important`.
3. The cross-file checks for semantic tokens, shared exports and public classes, layer-ownership ambiguity, and external `composes` paths.

It never calls `commands["css:check"]` recursively. It does not add general application lint, test, build, or development commands to the CSS profile.

## Lint engine

The TSX rules use the `lintEngine` of the compact profile, if it has one. If not, setup checks the lint config files and package scripts of the project, and then its dependencies. It selects ESLint when both engines appear or when neither engine appears. For Oxlint, setup installs `oxlint` and `oxc-parser`. For ESLint, it installs `eslint`, `@babel/eslint-parser`, and `@babel/core`. Both engines use Stylelint and the cross-file checks.

`check.mjs` loads ESLint and its Babel parser only for the ESLint engine. With Oxlint, it runs the rules through `check-oxlint.mjs` and uses `oxc-parser` for the shared-export analysis. Thus an Oxlint project never needs ESLint. A project that runs both linters uses ESLint, unless the profile sets `lintEngine`.

## Oxlint adapter

With the Oxlint engine, the aggregate command already runs this adapter. To check only TSX faster, run the adapter alone:

```sh
node .agents/css-modules-harness/scripts/check-oxlint.mjs \
  --root .
```

The adapter loads `harness/oxlint-plugin.mjs`. It reads the helper names, private boolean attributes, severity, and exceptions from the same project profile. It reports the same `css-modules/*` rule IDs as the ESLint adapter. Alone, it covers only the TSX rules. `css:check` adds Stylelint and the cross-file contract checks.

Oxlint JavaScript plugins are an alpha release. Install the exact `oxlint` and `oxc-parser` versions that the bundled `versions.json` records. Update them only through an explicit harness migration. To change an installed project from Oxlint to ESLint, do a `migrate` run. It removes the Oxlint adapter files that are no longer in use.

## Migration severity

Start an existing project with:

```json
{
  "enforcement": {
    "severity": "warning",
    "privateBooleanAttributes": ["data-loading"]
  }
}
```

The checker reports warnings, but warnings do not fail the command. Change to `error` only after you review the baseline. Rule definitions and IDs are the same at the two levels.

Severity applies only to the `css-modules/*` rules. If a file fails to parse, both adapters report an error, and the command fails at either level. The reason is that no rule ran against the file.

## Narrow exceptions

Record an exception only when an objective rule cannot model a necessary integration:

```json
{
  "kind": "rule",
  "rule": "css-modules/custom-property-style-only",
  "scope": "src/integrations/floating-menu.tsx",
  "match": "floatingStyles",
  "reason": "Floating UI owns computed positioning at this integration boundary."
}
```

The checker needs the rule ID and the file glob. `match` limits the exception to one diagnostic in that file. Make the reason specific, so that a reviewer can decide if the exception is still necessary.

## Rules at a glance

A matching narrow exception is the only way to suppress a finding. Do not change an analysis limit into a blanket exception. Read `references/rules.md` to learn what each rule proves and what it does not prove.

| Rule                         | Valid                                                         | Invalid                                                       |
| ---------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------- |
| `no-computed-key`            | `styles.root`, `styles["root"]`, `SIZE_CLASS[size]`           | `styles[key]`, ``styles[`size-${size}`]``                     |
| `no-boolean-state-class`     | `cx(styles.root, VARIANT_CLASS[variant])`                     | `cx(loading && styles.loading)`                               |
| `custom-property-style-only` | `style={{ "--_progress": progress }}`, `style={cssVars(...)}` | `style={{ opacity: progress }}`                               |
| `no-duplicate-state`         | `disabled` alone                                              | `disabled` plus `data-disabled`                               |
| `data-boolean-presence`      | `data-loading={loading \|\| undefined}`                       | `data-loading={loading ?? undefined}`, `data-loading={false}` |
| `class-pattern`              | `.button-icon`                                                | `.buttonIcon`                                                 |
| `no-palette-in-component`    | `var(--color-action-fg)`                                      | a palette variable in a component module                      |
| `no-raw-color-in-component`  | `currentColor`, `transparent`, `var(--role)`                  | `color: red`, `background: #fff`                              |
| `no-local-theme-selector`    | theme selector in the recorded owner                          | `[data-theme="dark"]` in a component module                   |
| `layer-by-profile`           | rules in the recorded layer                                   | rules in another or extra layer                               |
| `keyframes-layer-by-profile` | shared `@keyframes` in the recorded layer                     | shared `@keyframes` outside it                                |
| `no-descendant-type`         | `.root .title`, `.root h2.title`                              | `.root h2`                                                    |
| `no-important`               | no `!important`                                               | `!important` without an exception                             |
| `state-selector-shape`       | `[aria-pressed="true"]`, `[data-loading]`                     | `[aria-pressed]`, `[data-loading="true"]`                     |
| `semantic-token-resolves`    | `var(--role)` declared in a semantic file                     | `var(--missing-role)` in a color position                     |
| `shared-entry-export`        | recorded export re-exports its CSS Module                     | missing, type-only, or wrong-module export                    |
| `shared-public-class`        | class on the `publicClasses` list                             | unlisted class, or listed class removed                       |
| `layer-ownership-ambiguous`  | one matching ownership glob                                   | two matching ownership globs                                  |
| `composes-path-resolves`     | `composes: x from "#styles/atoms.module.css"`                 | a missing or outside path                                     |

All IDs have the `css-modules/` prefix.

The checker reports export analysis that it cannot do as `uncertainties`. It uses `status: "uncertain"` only when there is no warning or error finding. Uncertainty stays in the output next to ordinary warnings. Like other static limits, it exits with success. `passed` means that the supported checks found no violation. It is not a complete semantic proof.

## Judgment remains review work

On purpose, the checker does not decide:

- if two consumers are semantically close enough to share a class
- if a new public abstraction belongs in the project API
- if spacing or sizing values must use a scale
- if a local visual difference is wanted
- which project boundary or composition strategy the project adopts

The agent applies those decisions from the project profile and reports ambiguity. A linter must not silently change a reference default into project architecture.
