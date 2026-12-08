import { defineNuxtConfig } from "nuxt/config";
import { patchCssModules } from "vite-css-modules";

export default defineNuxtConfig({
  compatibilityDate: "2026-11-01",
  devtools: { enabled: false },
  telemetry: false,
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
