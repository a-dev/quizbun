# Project contract and templates

Read this reference when you create or update `.agents/css-modules.json`.

## Source of truth

The authored profile records the decisions that agents cannot safely infer on every task. The executable configuration is the authority for runtime behavior. Legacy and compact inputs both go through `scripts/contract.mjs` and produce one in-memory contract. The script generates the resolved output, and that output is read-only.

`format: "css-modules-compact"` and `version: 1` identify compact input. The pinned preset (`vite-react@1`, `astro@1`, `vite-vue@1`, `nuxt@1`, or `next@1`) gives the methodology and adapter metadata, the helpers, the baseline layers, and the path derivations. On purpose, the compact example permits an empty `sharedApi.modules` list. For the complete mapping, see `resolved-contract.md`.

When the profile and the executable configuration disagree, report drift. Do not rewrite either side during the audit.

## Required project choices

The general schema records:

- the application root and the styles root
- the global stylesheet and the shared entry point
- the alias and the helper names
- the shared modules and the admission rule
- the layer order, the ownership, and the local-module strategy
- the composition policy
- the optional semantic color contract
- the CSS-specific verification commands and runtime cases
- narrow integration exceptions

On purpose, it does not define spacing, sizing, typography, or shape scales.

The set of commands is narrow on purpose:

- `css:generate` generates CSS Module declarations.
- `css:types` runs the TypeScript check that validates those declarations.
- `css:check` is optional. It runs CSS-specific lint or contract checks.
- `css:verify` is optional. It runs a CSS-specific fixture or runtime check.

Compact commands are optional. Setup derives a command only when it finds a package script with the same name and the package-manager metadata. Explicit `commands` values override discovery. Missing scripts stay absent and unverified. `setup.mjs show-config` and `scripts/contract.mjs` show the commands and their provenance without writes.

When the profile records `css:check`, use it as the aggregate entry point. `check.mjs --run-declarations` runs declaration generation and typechecking one time, and then the static checks. Its report separates edits to authored source or config (there are none) from generated declaration outputs. A related existing project build or component test is still an integration step that the agent owns. The general planner does not merge arbitrary Vite, TypeScript, package, or CI configuration.

Do not record general application `lint`, `test`, `build`, or `dev` commands. A project can put a broad TypeScript command behind `css:types` if that command is the only way it validates generated declarations.

## Shared boundaries

Keep an existing shared API if it is coherent. Compact bootstrap starts with no shared modules. Add a real module through `sharedApi.modules` or through a later explicit admission decision. Do not invent empty classes. Existing projects can keep, remove, rename, combine, or split their modules.

An atom is any reusable class that the selected shared API exports. It can have one declaration or several related declarations.

Record an admission strategy:

- `project-review`: the project review decides.
- `second-semantic-consumer`: two consumers must share one reason to change.
- `explicit`: follow a named repository document.

## Layer topology

The audit compares the selected order with the first appearance of each layer in the CSS evidence. It does not use a later repeated declaration. It parses the global stylesheet, named blocks and statements, and literal local imports in effective order. It ignores comments. It reports external, conditional, cyclic, unreadable, or incorrectly placed imports as `not-verifiable`. An anonymous layer does not make a nested named layer into a top-level layer.

Layer names and modules are separate. Several shared modules can belong to one layer.

The checker uses exact layer identity. A dotted name such as `atoms.compound` and the nested blocks `@layer atoms { @layer compound { ... } }` have the same identity. The checker does not silently merge either one into the parent `atoms`. The checker records an anonymous layer as an anonymous part of the ancestry. An anonymous layer never satisfies a named layer.

The selected ownership policy is exact for style rules and for named animation definitions. Shared keyframes must be in their recorded layer. Local unlayered modules can keep unlayered keyframes. Keyframe steps are not DOM style rules. The dedicated `css-modules/keyframes-layer-by-profile` diagnostic checks them.

The reference proposal is:

```css
@layer reset, base, atoms, ui;
```

Record:

- the complete order
- the ownership globs
- the local module strategy
- each documented `!important` exception

Layer ownership resolves by file path. If exactly one ownership glob matches, that glob selects its layer. More than one match is ambiguous. When no glob matches, `layers.localModules` is the fallback:

- `unlayered`: the rules of the module must stay outside `@layer`.
- `profiled`: every CSS Module with no match gets `localModules.layer`.
- `custom`: `localModules.document` decides.

Scoped ownership and the fallback can select the same layer on purpose. The path rule does not change: an ownership match wins, and only modules with no match use the fallback. When more than one glob matches, the audit reports the module as `ambiguous`, and the checker reports `css-modules/layer-ownership-ambiguous`. Neither one uses the local-module strategy as a fallback, because that would claim a layer that the profile never selected.

## Template rules

Files under `assets/templates/` contain placeholders. Before you create a project file, resolve every placeholder from discovered or selected values.

A `{{PLACEHOLDER}}` that remains is a setup failure. Render placeholders from these profile decisions:

- `LAYER_ORDER` and `SHARED_LAYER` come from `layers`. The color import and `color-scheme` blocks use the reviewed `colorLayer` input.
- `CLASS_HELPER` and `CSS_VARIABLE_HELPER` come from `helpers`.
- `SHARED_EXPORTS` comes from `sharedApi.modules`.
- `CLASS_NAME` and `DECLARATIONS` come from the reviewed `sharedModules` input.
- `PALETTE_TOKENS` and `SEMANTIC_COLOR_TOKENS` need color values from the developer.

When `colorTokens.enabled` is false, render `COLOR_IMPORTS` and `COLOR_SCHEME_BLOCK` as empty strings. Do not create the palette or colors files.

When it is true, `COLOR_SCHEME_BLOCK` must use the selected base layer, `colorTokens.themeAttribute`, and the recorded modes. The built-in modes map like this:

- `system` maps to `light dark`.
- `light` maps to `light`.
- `dark` maps to `dark`.

A light-only mode produces a light base scheme. Existing custom mode labels need `colorTokens.modeMapping` with one of `light`, `dark`, or `light dark`. Setup never writes a custom label as an arbitrary `color-scheme` value. Semantic tokens must map palette values to roles. Component modules use the roles, never the palette.

The reference component is not a template. It is in `fixtures/vite-react/` as evidence for the adapter. `references/reference-fixture.md` tells why you must never copy it into a target application.

Do not create optional modules only to make the reference map look complete. Create only the selected modules and exports.

Color templates apply only when `colorTokens.enabled` is true. Palette values need input from the project. Never silently invent a brand palette.

## Runtime export provenance

When enforcement is enabled, `sharedApi.modules[].export` is a runtime CSS-module contract. It is more than a name in a barrel. The bundled checker follows direct default CSS-module re-exports, local imported bindings, and relative `export *` barrels. A proven wrong value, a wrong module, or a type-only export is a violation. The checker reports external imports, namespace values, cycles, and unresolved expressions as analysis uncertainty. In those cases, the absence of a finding is not proof.

## Profile validation

Setup installs both schemas in `.agents/css-modules-harness/assets/`, also when `checks` is `"off"`. For a compact profile, `$schema` points at `./css-modules-harness/assets/css-modules.compact.schema.json`. For a legacy profile, it points at `./css-modules-harness/assets/css-modules.schema.json`. Editors use this reference. The audit and the checker ignore it. They load the schemas bundled with their own scripts.

The audit validates the required shape. It does not run application code. Behavioral verification is still a separate, explicit action.

Before any write, setup checks the normalized destinations and makes the existing parent paths canonical. A symlink is permitted if its resolved parent stays inside the target root. A parent outside the root, a duplicate destination, or a changed file before the write blocks the whole set of writes. This check is not a transaction, and it does not protect against an attacker in a race. A filesystem change after the check can still cause a partial apply. A partial apply reports the touched files.

If the methodology, schema, or adapter version is different from the supported version, read `references/migrations.md`. The audit reports the mismatch. Only explicit `migrate` mode can rewrite the profile or the executable configuration.
