import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: "#F8FAFC",
        ink: {
          DEFAULT: "#0F172A",
          soft: "#334155",
          muted: "#64748B",
          faint: "#94A3B8",
        },
        line: {
          DEFAULT: "#E2E8F0",
          soft: "#EEF2F6",
        },
        brand: {
          50: "#ECFDF5",
          100: "#D1FAE5",
          200: "#A7F3D0",
          300: "#6EE7B7",
          400: "#34D399",
          500: "#10B981",
          600: "#059669",
          700: "#047857",
          800: "#065F46",
          900: "#064E3B",
          teal: "#0D9488",
        },
      },
      boxShadow: {
        card: "0 1px 0 rgba(15,23,42,0.03), 0 1px 2px rgba(15,23,42,0.04), 0 8px 24px -12px rgba(15,23,42,0.08)",
        lift: "0 1px 0 rgba(15,23,42,0.04), 0 12px 32px -12px rgba(15,23,42,0.18)",
        ring: "0 0 0 4px rgba(16,185,129,0.15)",
        pop: "0 24px 64px -16px rgba(15,23,42,0.28), 0 2px 6px rgba(15,23,42,0.06)",
      },
      borderRadius: {
        xl2: "1.125rem",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-400px 0" },
          "100%": { backgroundPosition: "400px 0" },
        },
        "spin-slow": {
          to: { transform: "rotate(360deg)" },
        },
        scan: {
          "0%, 100%": { transform: "translateY(0%)" },
          "50%": { transform: "translateY(100%)" },
        },
      },
      animation: {
        shimmer: "shimmer 1.4s linear infinite",
        "spin-slow": "spin-slow 18s linear infinite",
        scan: "scan 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
