import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}", "./game/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f3f0e8",
        sheet: "#faf8f4",
        ink: "#161714",
        muted: "#6f6a60",
        line: "#e3dcd0",
        lime: "#d6f25c",
        charcoal: "#121410",
        moss: "#1c3d2a",
        clay: "#9a3b24",
      },
      fontFamily: {
        sans: ["var(--font-outfit)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "ui-serif", "Georgia", "serif"],
        pixel: ["var(--font-pixel)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 0 rgba(20,20,18,0.04), 0 18px 40px -28px rgba(20,20,18,0.45)",
      },
    },
  },
  plugins: [],
};

export default config;
