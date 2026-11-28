import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { PortalDock } from "@/components/portal-dock";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Command Centre · Pension Zinda Hai", template: "%s · PZH Command Centre" },
  description: "Government command centre for voice-based life certificate verification.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#070B18",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${mono.variable}`}>
      <body className="font-sans">
        <div className="bg-ambient" aria-hidden />
        <Providers>{children}</Providers>
        <PortalDock current="gov" theme="dark" />
      </body>
    </html>
  );
}
