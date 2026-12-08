import { defineConfig } from "vite";
import nuxtConfig from "./nuxt.config";

export default defineConfig(nuxtConfig.vite ?? {});
