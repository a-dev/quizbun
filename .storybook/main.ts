import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: [
    "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)",
    "./stories/**/*.stories.@(js|jsx|mjs|ts|tsx)",
  ],
  core: {
    builder: {
      name: "@storybook/builder-vite",
      options: {
        viteConfigPath: "vite.storybook.config.ts",
      },
    },
  },
  framework: "@storybook/react-vite",
  staticDirs: ["../tmp"],
};
export default config;
