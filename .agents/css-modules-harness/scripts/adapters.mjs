export const VITE_CONFIG_NAMES = [
  "vite.config.ts",
  "vite.config.mts",
  "vite.config.js",
  "vite.config.mjs",
  "vite.config.cjs",
  "vite.config.cts",
];

export const NUXT_CONFIG_NAMES = [
  "nuxt.config.ts",
  "nuxt.config.mts",
  "nuxt.config.js",
  "nuxt.config.mjs",
];

export const NEXT_CONFIG_NAMES = ["next.config.ts", "next.config.mjs", "next.config.js"];

export const ASTRO_CONFIG_NAMES = [
  "astro.config.mjs",
  "astro.config.js",
  "astro.config.ts",
  "astro.config.mts",
  "astro.config.cjs",
  "astro.config.cts",
];

// Each build adapter owns where its Vite settings live. Astro passes Vite
// options through the `vite` key of its own config, so the static analysis
// reads one level deeper there. Astro also bundles page CSS in import order,
// so a page that imports a module before its layout emits that module's layer
// first; inlineLayerOrder requires an inline layer statement in a layout head.
// styleTypesModule names the package whose CSSProperties type the cssVars
// helper returns. Vue SFC `<style module>` blocks get no generated declarations
// and bypass the module audits, so forbidStyleModuleBlocks rejects them.
// Nuxt emits the `css` config array before any component CSS, so
// globalStylesheetKey requires the global stylesheet there and nowhere else;
// srcDir is where `~/` and `@/` resolve. The declaration shim imports the Nuxt
// config outside Nuxt, so defineConfigName must be an explicit import.
// Next.js builds with Turbopack, not Vite: its config is optional and holds no
// CSS Module settings, typed-css-modules writes the declarations, and Turbopack
// exports class keys exactly as written, so classNameCase makes authored
// classes camelCase instead of kebab-case.
export const BUILD_ADAPTERS = {
  "vite-react": {
    declarationPackage: "vite-css-modules",
    label: "Vite",
    configId: "vite.config",
    configNames: VITE_CONFIG_NAMES,
    defineConfigModule: "vite",
    styleTypesModule: "react",
  },
  "vite-vue": {
    declarationPackage: "vite-css-modules",
    label: "Vite",
    configId: "vite.config",
    configNames: VITE_CONFIG_NAMES,
    defineConfigModule: "vite",
    styleTypesModule: "vue",
    forbidStyleModuleBlocks: true,
  },
  astro: {
    declarationPackage: "vite-css-modules",
    label: "Astro",
    configId: "astro.config",
    configNames: ASTRO_CONFIG_NAMES,
    defineConfigModule: "astro/config",
    viteKey: "vite",
    inlineLayerOrder: true,
    styleTypesModule: "react",
  },
  nuxt: {
    declarationPackage: "vite-css-modules",
    label: "Nuxt",
    configId: "nuxt.config",
    configNames: NUXT_CONFIG_NAMES,
    defineConfigModule: "nuxt/config",
    defineConfigName: "defineNuxtConfig",
    viteKey: "vite",
    styleTypesModule: "vue",
    forbidStyleModuleBlocks: true,
    globalStylesheetKey: "css",
    srcDir: "app",
  },
  next: {
    label: "Next.js",
    configId: "next.config",
    configNames: NEXT_CONFIG_NAMES,
    configOptional: true,
    declarationPackage: "typed-css-modules",
    classNameCase: "camel",
    styleTypesModule: "react",
  },
};

export const APP_CONFIG_NAMES = new Set(
  Object.values(BUILD_ADAPTERS).flatMap(({ configNames }) => configNames),
);
