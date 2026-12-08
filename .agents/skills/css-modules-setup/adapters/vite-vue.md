# Vite + Vue adapter

This adapter has a declaration, build, contract, and real-browser fixture at `../fixtures/vite-vue`. `../versions.json` records its version and the dependency versions that it was tested against.

The compact authoring preset is `vite-vue@1`. It resolves to the Vite + Vue adapter version `1.0.0`, the baseline layers `reset, base, atoms, ui`, and the default helpers `cx` and `cssVars`. These are the same defaults as `vite-react@1`. The browser tests cover the Vite development server and a production preview built from the same configuration.

Read this adapter only for a Vue 3 single-page application built with Vite. The fixture covers single-file components that use `<script setup lang="ts">`. For Nuxt, read `nuxt.md`. This adapter does not cover server-side rendering, the Options API, the `lightningcss` transformer, or monorepos.

## Dependencies

Install `vite-css-modules` and `vue-tsc` as development dependencies. The project already has `vue`, `vite`, and `@vitejs/plugin-vue`.

`css:types` runs `vue-tsc`. Version `3.3.14` does not run with TypeScript 7, because it loads `typescript/lib/tsc`, which TypeScript 7 does not include. If the project uses TypeScript 7, ask the user before you change its TypeScript version.

When the profile enables mechanical enforcement, install the dependencies that the setup plan prints. The ESLint and Oxlint rules read script files only. They do not read `.vue` files, so class access in Vue templates and in `<script setup>` blocks gets no lint coverage. `vue-tsc` still rejects an unknown class key in a template.

Use the detected package manager and the selected workspace package.

## Merge the Vite configuration

The target shape is:

```ts
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";
import { patchCssModules } from "vite-css-modules";

export default defineConfig({
  css: {
    modules: {
      localsConvention: "camelCaseOnly",
    },
  },
  plugins: [
    vue(),
    patchCssModules({
      generateSourceTypes: true,
      declarationMap: true,
    }),
  ],
});
```

Merge this shape into the existing file. Keep the existing plugins and their order, aliases, and server and build options. The audit reads this file the same way as for `vite-react`.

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

Record these commands:

- `css:generate`: `vite-css-modules`
- `css:types`: `vue-tsc --noEmit`

The declarations must exist before `css:types` runs. `tsc` does not read `.vue` files. `vue-tsc` type-checks template expressions, so `:class="local.missingKey"` fails.

Include `src/**/*.vue` in `tsconfig.json`, and add `vite/client` to `types` so that `.module.css` imports resolve before the declarations exist.

## Aliases

Node subpath imports in `package.json` resolve in Vite and in `vue-tsc` with `moduleResolution: "Bundler"`, without a Vite alias:

```json
{
  "imports": {
    "#styles": "./src/shared/styles/index.ts",
    "#styles/*": "./src/shared/styles/*"
  }
}
```

## Global CSS and layer order

Import the global stylesheet exactly one time, as the first import in `main.ts`, before `App.vue`:

```ts
import "#styles/global.css";
import { createApp } from "vue";
import App from "./App.vue";
```

Vite emits CSS in import order. If `main.ts` imports `App.vue` first, the component's CSS Modules declare their layers before the global layer statement does. The browser then sets the layer order by first appearance, and the base layer beats the atoms layer. The browser tests prove this in a production build.

## cssVars helper

Setup renders `cssVars` with Vue's `CSSProperties` type, imported from `vue`. Bind its result to `:style`, for example `:style="cssVars({ '--gap': '4px' })"`.

## Verification

Run the narrowest profile command that gives the necessary evidence. Do not restyle production UI during setup.

To verify this harness, run `npm run css:vue:install` and then `npm run css:browser` from the repository root.
