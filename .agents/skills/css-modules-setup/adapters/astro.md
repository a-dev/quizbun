# Astro adapter

This adapter has a declaration, build, contract, and real-browser fixture at `../fixtures/astro`. `../versions.json` records its version and the dependency versions that it was tested against.

The compact authoring preset is `astro@1`. It resolves to the Astro adapter version `1.0.0`, the baseline layers `reset, base, atoms, ui`, and the default helpers `cx` and `cssVars`. These are the same defaults as `vite-react@1`. The browser tests cover the Astro development server and a production preview built from the same configuration.

Read this adapter only for an Astro target. The fixture covers static `.astro` pages. It does not cover framework islands, server adapters, the `lightningcss` transformer, or monorepos.

## Dependencies

Install `vite-css-modules` as a development dependency. Astro already bundles Vite.

`css:types` runs `astro check`, which needs `@astrojs/check`. Version `0.9.12` accepts TypeScript 5 or 6 as a peer dependency, not TypeScript 7. If the project uses TypeScript 7, ask the user before you change its TypeScript version.

When the profile enables mechanical enforcement, install the dependencies that the setup plan prints. The ESLint and Oxlint rules read script files only. They do not read `.astro` files, so class access in Astro templates gets no lint coverage.

Use the detected package manager and the selected workspace package.

## Merge the Astro configuration

Astro passes Vite options through the `vite` key of `astro.config.*`. The target shape is:

```js
import { defineConfig } from "astro/config";
import { patchCssModules } from "vite-css-modules";

export default defineConfig({
  vite: {
    css: {
      modules: {
        localsConvention: "camelCaseOnly",
      },
    },
    plugins: [
      patchCssModules({
        generateSourceTypes: true,
        declarationMap: true,
      }),
    ],
  },
});
```

Merge this shape into the existing file. Keep the existing integrations, adapters, and Vite options. The audit reads `vite` options written inline in a `defineConfig` call imported from `astro/config`, or in a plain exported object. It reports `not-verifiable` for `vite` options that come from an import, a variable, or a spread.

## Declaration workflow

The `vite-css-modules` CLI reads a Vite config, and it cannot read `astro.config.*` directly. Add a shim next to the Astro config:

```js
// vite.config.css-types.mjs
import { getViteConfig } from "astro/config";

export default getViteConfig({});
```

`getViteConfig` loads the Astro config and returns the resolved Vite options, so the CLI finds `patchCssModules`. Record these commands:

- `css:generate`: `vite-css-modules --config vite.config.css-types.mjs`
- `css:types`: `astro check`

`tsc` does not read `.astro` files. `astro check` rejects an invalid class key in both `.ts` and `.astro` files. `astro build` also writes the declarations, but the shim avoids a full build.

## Aliases

Node subpath imports in `package.json` resolve in Astro without a Vite alias:

```json
{
  "imports": {
    "#styles": "./src/shared/styles/index.ts",
    "#styles/*": "./src/shared/styles/*"
  }
}
```

Extend one of the `astro/tsconfigs` presets in `tsconfig.json` and include `.astro/types.d.ts`.

## Global CSS and layer order

Import the global stylesheet exactly one time, from the frontmatter of the base layout.

Astro emits page CSS in import order. If a page imports a CSS Module before it imports its layout, that module's `@layer` block comes before the global layer statement, and the browser fixes the layer order by first appearance. The base layer then beats the atoms layer. To keep the declared order, put an inline layer statement first in the `<head>` of every layout:

```astro
---
import "#styles/global.css";
---

<html lang="en">
  <head>
    <style is:inline>
      @layer reset, base, atoms, ui;
    </style>
    <meta charset="utf-8" />
  </head>
  <body>
    <slot />
  </body>
</html>
```

`is:inline` stops Astro from bundling the block, so the block stays first. The statement must match `layers.order`. The audit reports it as `astro.inline-layer-order`: `missing` when no layout has it, and blocking `drifted` when the order differs from the profile. Keep the statement in `global.css` too, because the global layer-order audit reads it there.

## Class names

In `.astro` templates, pass the generated keys to `class`, for example `class={cx(atoms.layerProbe, local.probe)}`. Astro's `class:list` directive also combines classes. The fixture tests `cx` only.

## Verification

Run the narrowest profile command that gives the necessary evidence. Do not restyle production UI during setup.

Astro starts its development and preview servers in the background when it detects an agent. For a disposable server, pass `--ignore-lock` so the server stays in the foreground and stops with its process. Stop any background server that you start.

To verify this harness, run `npm run css:astro:install` and then `npm run css:browser` from the repository root.
