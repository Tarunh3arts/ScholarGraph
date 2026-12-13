import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        runiga: ["var(--font-runiga)", "Georgia", "serif"],
        editorial: ["var(--font-inter-extralight)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
      colors: {
        canvas: "#FAFAFA",
        surface: "#FFFFFF",
        border: "#E5E7EB",
        ink: "#111827",
        muted: "#6B7280",
      },
    },
  },
  plugins: [],
};

export default config;
