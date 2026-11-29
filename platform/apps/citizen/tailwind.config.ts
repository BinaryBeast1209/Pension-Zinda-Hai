import type { Config } from "tailwindcss";

/**
 * Citizen portal design tokens — "Seva" theme.
 * Institutional navy + white, with the tricolour used only as a thin accent.
 * The `marigold` scale name is kept for backwards compatibility with existing pages,
 * but it now carries the navy brand scale (so every page re-themes from one place).
 */
const navy = {
  50: "#EEF3FA",
  100: "#DDE7F4",
  200: "#BCCFE8",
  300: "#8FAFD6",
  400: "#5583BE",
  500: "#2563A8",
  600: "#1B4F8C",
  700: "#153F72",
  800: "#0F2F57",
  900: "#0A2140",
};

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ivory: { DEFAULT: "#F5F7FA", 100: "#EEF2F7", 200: "#E3E9F1" },
        ink: { DEFAULT: "#0F1B2D", soft: "#3B4A5E", mute: "#66758A" },
        marigold: navy,
        navy,
        accent: { DEFAULT: "#F28C28", 50: "#FFF5EA", 100: "#FFE8CF", 600: "#D9700F", 700: "#B45A0A" },
        india: { saffron: "#FF9933", white: "#FFFFFF", green: "#138808", chakra: "#000080" },
        leaf: { 50: "#EDF8F1", 100: "#D3EFDD", 500: "#1E9E57", 600: "#167F45", 700: "#106437" },
        calm: { 50: "#EFF6FF", 100: "#DBEAFE", 500: "#3B82F6", 700: "#1D4ED8" },
        line: { DEFAULT: "#DCE3EC", strong: "#C3CEDB" },
      },
      fontFamily: {
        sans: [
          "var(--font-ui)",
          "var(--font-deva)",
          "var(--font-tamil)",
          "var(--font-telugu)",
          "var(--font-kannada)",
          "var(--font-malayalam)",
          "var(--font-bengali)",
          "system-ui",
          "sans-serif",
        ],
        display: ["var(--font-display)", "var(--font-deva)", "var(--font-tamil)", "var(--font-telugu)", "var(--font-kannada)", "var(--font-malayalam)", "var(--font-bengali)", "system-ui", "sans-serif"],
      },
      fontSize: {
        base: ["1.0625rem", { lineHeight: "1.7" }],
      },
      borderRadius: { "4xl": "1.5rem", "5xl": "2rem" },
      boxShadow: {
        glow: "0 12px 30px -12px rgba(21, 63, 114, 0.45)",
        soft: "0 6px 24px -12px rgba(15, 27, 45, 0.18)",
        card: "0 1px 2px rgba(15, 27, 45, 0.06), 0 12px 32px -18px rgba(15, 27, 45, 0.22)",
        lift: "0 2px 4px rgba(15, 27, 45, 0.05), 0 24px 48px -24px rgba(15, 27, 45, 0.35)",
      },
      backgroundImage: {
        // Primary button / emphasis fill (name kept for compatibility).
        saffron: "linear-gradient(135deg, #1B4F8C 0%, #153F72 100%)",
        "saffron-soft": "linear-gradient(135deg, #EEF3FA 0%, #DDE7F4 100%)",
        tricolour: "linear-gradient(90deg, #FF9933 0 33.33%, #FFFFFF 33.33% 66.66%, #138808 66.66% 100%)",
      },
      keyframes: {
        "ring-pulse": {
          "0%": { transform: "scale(0.9)", opacity: "0.7" },
          "100%": { transform: "scale(1.8)", opacity: "0" },
        },
        float: {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-400px 0" },
          "100%": { backgroundPosition: "400px 0" },
        },
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
      animation: {
        "ring-pulse": "ring-pulse 2.4s cubic-bezier(0.2, 0.6, 0.3, 1) infinite",
        float: "float 6s ease-in-out infinite",
        shimmer: "shimmer 1.6s linear infinite",
        marquee: "marquee 45s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
