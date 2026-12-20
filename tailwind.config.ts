import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        asn: {
          bg: "#f5f2e9",
          tint: "#ebf3e6",
          green: "#2d7a46",
          greenDark: "#1f5a32",
          greenLight: "#4ca363",
          gold: "#f5b942",
          goldDark: "#d49017",
          ink: "#1c2b22"
        }
      }
    }
  },
  plugins: []
};
export default config;
