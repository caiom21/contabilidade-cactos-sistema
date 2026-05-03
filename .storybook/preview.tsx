import type { Preview } from "@storybook/react";
import React from "react";
import "../src/app/globals.css";

const preview: Preview = {
  parameters: {
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/ } },
    backgrounds: {
      default: "dark",
      values: [
        { name: "dark",  value: "#1A1D23" },
        { name: "light", value: "#FFFFFF" },
      ],
    },
  },
  decorators: [
    (Story, context) => {
      const isDark = context.globals.backgrounds?.value === "#1A1D23"
        || context.parameters.backgrounds?.default === "dark";
      return (
        <div className={isDark ? "dark" : ""} style={{ padding: "1.5rem", minHeight: "100vh" }}>
          <Story />
        </div>
      );
    },
  ],
  globalTypes: {
    theme: {
      name: "Theme",
      defaultValue: "dark",
      toolbar: {
        icon: "circlehollow",
        items: ["dark", "light"],
        showName: true,
      },
    },
  },
};

export default preview;
