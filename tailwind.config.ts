import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-poppins)", "var(--font-telugu)", "var(--font-deva)", "system-ui", "sans-serif"],
      },
      colors: {
        brand: "var(--brand)",
        accent: "var(--accent)",
        surface: "var(--surface)",
        foreground: "hsl(222 47% 11%)",
      },
    },
  },
  plugins: [],
};
export default config;
