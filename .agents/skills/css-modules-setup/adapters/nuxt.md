# Nuxt adapter

This adapter has a declaration, build, contract, and real-browser fixture at `../fixtures/nuxt`. `../versions.json` records its version and the dependency versions that it was tested against.

The compact authoring preset is `nuxt@1`. It resolves to the Nuxt adapter version `1.0.0`, the baseline layers `reset, base, atoms, ui`, and the default helpers `cx` and `cssVars`. These are the same defaults as `vite-react@1`. The browser tests cover server-side rendering in the Nuxt development server and in a production server built with `nuxt build`.

Read this adapter only for a Nuxt 4 application that uses the `app/` source directory and server-side rendering. It does not cover Nuxt 3 layouts, `ssr: false`, `nuxt generate`, Nuxt layers, the `lightningcss` transformer, or monorepos.

## Dependencies

Install `vite-css-modules` and `vue-tsc` as development dependencies. Nuxt already bundles Vite and Vue.

`css:types` runs `nuxt typecheck`, which needs `vue-tsc`. Version `3.3.14` does not run with TypeScript 7, because it loads `typescript/lib/tsc`, which TypeScript 7 does not include. If the project uses TypeScript 7, ask the user before you change its TypeScript version.

When the profile enables mechanical enforcement, install the dependencies that the setup plan prints. The ESLint and Oxlint rules read script files only. They do not read `.vue` files, so class access in Vue templates and in `<script setup>` blocks gets no lint coverage. `nuxt typecheck` still rejects an unknown class key in a template.

Use the detected package manager and the selected workspace package.

## Merge the Nuxt configuration

Nuxt passes Vite options through the `vite` key of `nuxt.config.*`. The target shape is:

```ts
import { defineNuxtConfig } from "nuxt/config";
import { patchCssModules } from "vite-css-modules";

export default defineNuxtConfig({
  css: ["~/assets/styles/global.css"],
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

Merge this shape into the existing file. Keep the existing modules, runtime config, and Vite options.

Import `defineNuxtConfig` from `nuxt/config` explicitly. Nuxt also provides it as a global, but the declaration shim loads this file outside Nuxt, where the global does not exist. The audit reports a call to the global as `nuxt.define-config-import` drift, and it then cannot read the `vite` or `css` options. The audit reads options written inline in the `defineNuxtConfig` call or in a plain exported object. It reports `not-verifiable` for options that come from an import, a variable, or a spread.

## CSS Module files only

Write each CSS Module as a `.module.css` file and import it in `<script setup>`:

```vue
<script setup lang="ts">
import { atoms, cx } from "#styles";
import local from "./card.module.css";
</script>

<template>
  <p :class="cx(atoms.cluster, local.card)">…</p>
</template>
```

Do not use `<style module>` blocks. `vite-css-modules` generates no declarations for them, and the layer, ownership, and shared-API audits do not read them. The audit reports any `<style module>` block in a `.vue` file as blocking `vue.style-module` drift. Plain and `scoped` `<style>` blocks are not CSS Modules, and the audit ignores them.

## Declaration workflow

The `vite-css-modules` CLI reads a Vite config, and it cannot read `nuxt.config.*` directly. Add a shim next to the Nuxt config:

```ts
// vite.config.css-types.ts
import { defineConfig } from "vite";
import nuxtConfig from "./nuxt.config";

export default defineConfig(nuxtConfig.vite ?? {});
```

Record these commands:

- `css:generate`: `vite-css-modules --config vite.config.css-types.ts`
- `css:types`: `nuxt typecheck`

The declarations must exist before `css:types` runs. Without them, `nuxt typecheck` falls back to the `vite/client` type for CSS Modules, which accepts any key, so `:class="local.missingKey"` passes. The browser tests prove both cases. `nuxt build` also writes the declarations, but the shim avoids a full build.

Keep the `tsconfig.json` that Nuxt generates. It references the projects in `.nuxt/`, which `nuxt typecheck` creates.

## Aliases

Node subpath imports in `package.json` resolve in Nuxt components and in `nuxt typecheck`, without a Nuxt `alias` entry:

```json
{
  "imports": {
    "#styles": "./app/assets/styles/index.ts",
    "#styles/*": "./app/assets/styles/*"
  }
}
```

Keep the styles root at `app/assets/styles`. Nuxt 4 also has a top-level `shared/` directory for code that the app and the server share, so `app/shared/styles` is easy to confuse with it.

## Global CSS and layer order

List the global stylesheet exactly one time, in the `css` array of `nuxt.config.*`, and import it nowhere else. Nuxt emits the `css` entries before any component CSS, in development and in production, so the global layer statement comes first.

Write the entry as a `~/` path. `css: ["#styles/global.css"]` fails the build, because Nuxt resolves `css` entries from inside the `nuxt` package, where the project's subpath imports do not apply. The audit also accepts `@/`, `~~/`, `@@/`, and relative paths that resolve to the global stylesheet.

If a component imports the global stylesheet instead, its CSS Modules declare their layers first. The browser then sets the layer order by first appearance, and the base layer beats the atoms layer. The browser tests prove this in a production build. The audit reports a source import, or a missing or duplicate `css` entry, as blocking `styles.global-import` drift.

## cssVars helper

Setup renders `cssVars` with Vue's `CSSProperties` type, imported from `vue`. Bind its result to `:style`, for example `:style="cssVars({ '--gap': '4px' })"`.

## Verification

Run the narrowest profile command that gives the necessary evidence. Do not restyle production UI during setup.

To verify this harness, run `npm run css:nuxt:install` and then `npm run css:browser` from the repository root.
