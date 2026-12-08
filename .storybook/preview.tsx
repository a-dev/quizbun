import type { Decorator, Preview } from "@storybook/react-vite";
import "#styles/index.css";

import { applyThemePreference, normalizeThemePreference } from "@/app/lib/theme-preference.ts";

const withTheme: Decorator = (Story, context) => {
  const themePreference = normalizeThemePreference(context.globals.theme);

  applyThemePreference(themePreference);

  return <Story />;
};

const preview: Preview = {
  decorators: [withTheme],
  initialGlobals: {
    theme: "light",
  },
  globalTypes: {
    theme: {
      description: "Theme",
      toolbar: {
        title: "Theme",
        icon: "contrast",
        items: [
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
          { value: "system", title: "System" },
        ],
        dynamicTitle: true,
      },
    },
  },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
};

export default preview;
