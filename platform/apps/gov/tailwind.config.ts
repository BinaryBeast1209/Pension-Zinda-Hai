import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#04060F",
          900: "#070B18",
          850: "#0A1022",
          800: "#0D142B",
          700: "#141C38",
          600: "#1E2849",
        },
        brand: {
          indigo: "#1F4E9A",
          violet: "#3F6FB5",
          cyan: "#E07B24",
        },
        // Official palette: government navy replaces neon indigo/violet; saffron and India green as accents.
        indigo: { 50: "#EEF3FB", 100: "#D9E4F5", 200: "#B5C9EA", 300: "#86A6D8", 400: "#4F79BE", 500: "#1F4E9A", 600: "#173F80", 700: "#123368", 800: "#0E2852", 900: "#0A1E3D", 950: "#06142A" },
        violet: { 50: "#F0F4FA", 100: "#DEE6F3", 200: "#C0CFE7", 300: "#97AFD6", 400: "#6B8DC2", 500: "#3F6FB5", 600: "#335B96", 700: "#294A7A", 800: "#203A60", 900: "#182C48", 950: "#0F1D31" },
        fuchsia: { 50: "#FDF4EC", 100: "#FBE6D3", 200: "#F6CBA6", 300: "#F0A86E", 400: "#E98E45", 500: "#E07B24", 600: "#C0651A", 700: "#9A5016", 800: "#773E13", 900: "#5C3010", 950: "#341A08" },
        cyan: { 50: "#FDF4EC", 100: "#FBE6D3", 200: "#F6CBA6", 300: "#F0A86E", 400: "#E98E45", 500: "#E07B24", 600: "#C0651A", 700: "#9A5016", 800: "#773E13", 900: "#5C3010", 950: "#341A08" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui"],
        display: ["var(--font-display)", "var(--font-sans)", "ui-sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular"],
      },
      boxShadow: {
        glow: "0 1px 2px rgba(15,23,42,0.08), 0 6px 16px -8px rgba(31,78,154,0.35)",
        "glow-cyan": "0 1px 2px rgba(15,23,42,0.08)",
        panel: "0 1px 2px rgba(15,23,42,0.06), 0 1px 0 rgba(15,23,42,0.02)",
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(135deg, #123368 0%, #1F4E9A 100%)",
      },
      keyframes: {
        "pulse-ring": {
          "0%": { transform: "scale(0.8)", opacity: "0.7" },
          "100%": { transform: "scale(2.2)", opacity: "0" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-400px 0" },
          "100%": { backgroundPosition: "400px 0" },
        },
        float: {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-8px)" },
        },
        "gradient-x": {
          "0%,100%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
        },
      },
      animation: {
        "pulse-ring": "pulse-ring 1.8s cubic-bezier(0.2,0.6,0.4,1) infinite",
        shimmer: "shimmer 1.6s linear infinite",
        float: "float 6s ease-in-out infinite",
        "gradient-x": "gradient-x 8s ease infinite",
      },
    },
  },
  plugins: [],
};

export default config;
