# Vite + React reference adapter

This adapter is the reference stack adapter. It has declaration, build, contract, and real-browser fixtures. `../versions.json` records its version and the oldest dependency versions that it was tested against.

The compact authoring preset is `vite-react@1`. It resolves to the tested Vite + React adapter version `1.0.0`, the baseline layers `reset, base, atoms, ui`, and the default helpers `cx` and `cssVars`. The reference fixture and the browser tests cover the Vite development server and a production preview built from the same configuration. Other stacks need their own adapter and equivalent evidence.

Read this adapter only for a Vite + React target. For Astro, read `astro.md`. For Vite + Vue, read `vite-vue.md`. For Nuxt, read `nuxt.md`. For Next.js, read `next.md`. Do not call another framework supported until it has its own adapter and equivalent fixtures.

## Dependencies

Install `vite-css-modules` as a development dependency. The reference `cx` helper has no dependencies. If the project already has a class combiner, keep it.

When the profile enables mechanical enforcement, install the dependencies that the setup plan prints. `references/mechanical-enforcement.md` explains how setup selects the lint engine for that list.

Use the detected package manager and the selected workspace package. Do not copy npm commands into pnpm, Yarn, or Bun projects.

## Merge the Vite configuration

The target shape is:

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { patchCssModules } from "vite-css-modules";

export default defineConfig({
  css: {
    devSourcemap: true,
    modules: {
      localsConvention: "camelCaseOnly",
    },
  },
  plugins: [
    react(),
    patchCssModules({
      generateSourceTypes: true,
      declarationMap: true,
    }),
  ],
});
```

Merge this shape into the existing file. Do not replace the file. Keep the existing plugins and their order constraints, CSS Module options, aliases, resolve conditions, and the server, build, test, and framework configuration. Keep configs that use a function form or that depend on the environment.

When `css.transformer` is `lightningcss`, configure CSS Modules through `css.lightningcss.cssModules`, not `css.modules`.

## Declaration workflow

The CLI reads the Vite config. By default, it uses CSS Module globs under the resolved Vite root:

```sh
vite-css-modules
```

In a monorepo, run the CLI from the selected Vite app, or give `--config` explicitly.

Add a dedicated declaration-generation command and record it as `css:generate`. Record the TypeScript command that validates the generated declarations as `css:types`. The declarations must exist before `css:types` runs. Compact setup derives these commands only from the scripts in `package.json` and its package-manager metadata. The exception is an explicit command override that the user reviewed.

Do not overwrite an existing `prepare` script. Use an aggregate check that the project already has, or compose lifecycle commands in the style that the repository already uses.

You can commit generated declarations or ignore them. If you ignore them, fresh clones and CI must generate them before typechecking.

## Aliases and global CSS

The selected alias must resolve the bare shared entry point and its subpaths. If the project selected external CSS `composes`, the alias must also resolve those paths. Keep the Vite, TypeScript, and package import maps consistent.

Import the selected global stylesheet exactly one time from the application entry. The stylesheet declares the selected layer order and the optional color-token imports. Put the theme mapping in the layer that the project selected for global base rules.

## Verification

Run the narrowest profile command or existing application command that gives the necessary evidence. Where it applies, use a disposable reference component or an existing style fixture. Do not restyle production UI during setup.

Sometimes only a general application build can prove an alias or external `composes`. In that case, the agent can run that existing build as a narrow step that the agent owns. Report its effects and any unrelated failures separately. Do not add the build to the general CSS profile.
