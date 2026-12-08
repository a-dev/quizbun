# Read-only project discovery

Read this reference at the start of every setup run.

## Safety boundary

- Read static files only.
- Do not import or execute Vite, package, application, or CI configuration during audit.
- Do not install packages, generate declarations, or rewrite configuration.
- If static inspection cannot prove a behavior, report it as `not-verifiable`.
- Audit never writes. Explicit verification can write only declared generated outputs, and only in a disposable or approved location. It does not change authored source or config. Bootstrap, align, and migrate are the only setup modes that plan changes to authored files.

## Run the audit, then look where it cannot

The Vite check accepts only three shapes, on purpose:

- an object that the file exports statically
- a `defineConfig` call whose binding comes from `vite`
- a simple arrow function that returns an object

It follows only the imported `patchCssModules` binding and direct option objects. Comments, unused objects, local factories, spreads, imported fragments, and namespace or member expressions are not proof. Report them as `not-verifiable` and run the recorded CSS verification command. The installed audit uses its bundled scanner, which has no dependencies. It does not import or run a project parser or configuration.

The audit derives the layer order from the first named layer that it finds in the global stylesheet and in known literal local CSS imports. Comments do not count. Named blocks, statements, and import layer wrappers are evidence. An anonymous parent layer does not become a named top-level layer. External, conditional, unreadable, cyclic, or incorrectly placed imports stay `not-verifiable`.

Only direct run steps in one job that static analysis can recognize prove the CI order. Text in comments, independent jobs, wrappers, expressions, and unsupported workflow constructs are not proof.

`scripts/audit.mjs` finds the package manager from `packageManager` and the lockfiles. Lockfiles from more than one package manager are ambiguous. Never create a second lockfile. The audit also checks the profile format and versions, aliases, shared entry points and exports, layer declarations and ownership, color files and the `color-scheme` mapping, commands, and the CI order.

The contract resolver finds the lint engine from Oxlint or ESLint config files and package scripts. It checks dependencies only when neither engine has a config or a script. If both engines appear at the selected level, or neither engine appears, it uses ESLint. The `lintEngine` field of a compact profile overrides discovery.

Compact profiles declare their format and version. They resolve through the same contract as legacy profiles. The resolver derives compact commands only from real package scripts and known package-manager metadata. Missing commands stay unverified.

Inspect by hand what the audit cannot see:

- repository instructions and local skill files
- helper implementations
- external `composes` paths
- package boundaries under workspace manifests
- command failures that existed before you started, and dirty files

## Application roots

Find workspace declarations and candidate Vite configs:

- `vite.config.ts`, `.mts`, `.js`, `.mjs`, `.cjs`, or `.cts`
- package scripts that start Vite
- source entries that import a global stylesheet

If more than one candidate is possible and no profile selects one, ask the user. A compact profile with an explicit `appRoot` resolves that ambiguity. Without `appRoot`, the resolver returns an ambiguity. It does not guess.

## Classify findings

Assign each finding one status from the compatibility taxonomy in `SKILL.md`.

Presence is weaker evidence than capability. The text `#styles` in a file does not prove that TypeScript imports, CSS subpaths, and external `composes` all resolve.
