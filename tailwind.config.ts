import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0A0A0B",
        bone: "#F5F1EA",
        ash: "#1A1A1C",
        smoke: "#2A2A2E",
        ember: "#FF6B1A",
        coal: "#0F0F11",
        spark: "#FFB066",
        moss: "#5A8F4E",
        rust: "#B43A2E",
      },
      fontFamily: {
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        display: ["ui-sans-serif", "system-ui"],
      },
    },
  },
  plugins: [],
};
export default config;
