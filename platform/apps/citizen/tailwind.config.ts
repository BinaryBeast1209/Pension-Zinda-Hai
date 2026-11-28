import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ivory: { DEFAULT: "#FFFBF5", 100: "#FFF7EC", 200: "#FDEFDC" },
        ink: { DEFAULT: "#1C1917", soft: "#44403C", mute: "#78716C" },
        marigold: {
          50: "#FFF8EB",
          100: "#FEEFC7",
          200: "#FDDF8A",
          300: "#FCC94D",
          400: "#FBB424",
          500: "#F59E0B",
          600: "#EA580C",
          700: "#C2410C",
          800: "#9A3412",
        },
        leaf: { 50: "#ECFDF5", 100: "#D1FAE5", 500: "#10B981", 600: "#059669", 700: "#047857" },
        calm: { 50: "#EFF6FF", 100: "#DBEAFE", 500: "#3B82F6", 700: "#1D4ED8" },
      },
      fontFamily: {
        sans: [
          "var(--font-jakarta)",
          "var(--font-deva)",
          "var(--font-tamil)",
          "var(--font-telugu)",
          "system-ui",
          "sans-serif",
        ],
      },
      fontSize: {
        base: ["1.125rem", { lineHeight: "1.7" }],
      },
      borderRadius: { "4xl": "2rem", "5xl": "2.5rem" },
      boxShadow: {
        glow: "0 20px 60px -15px rgba(234, 88, 12, 0.45)",
        soft: "0 10px 40px -12px rgba(28, 25, 23, 0.15)",
        card: "0 1px 0 rgba(255,255,255,0.8) inset, 0 20px 50px -20px rgba(120, 53, 15, 0.25)",
      },
      backgroundImage: {
        saffron: "linear-gradient(135deg, #F59E0B 0%, #EA580C 100%)",
        "saffron-soft": "linear-gradient(135deg, #FEF3C7 0%, #FFEDD5 100%)",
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
      },
      animation: {
        "ring-pulse": "ring-pulse 2.4s cubic-bezier(0.2, 0.6, 0.3, 1) infinite",
        float: "float 6s ease-in-out infinite",
        shimmer: "shimmer 1.6s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
