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
