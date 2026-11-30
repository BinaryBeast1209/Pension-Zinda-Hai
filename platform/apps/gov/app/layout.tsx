import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { PortalDock } from "@/components/portal-dock";


export const metadata: Metadata = {
  title: { default: "Command Centre · Pension Zinda Hai", template: "%s · PZH Command Centre" },
  description: "Government command centre for voice-based life certificate verification.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#F3F5F9",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Fonts load in the browser at runtime, so the build never needs the internet. Offline → system fonts. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400..800&family=Noto+Sans+Devanagari:wght@400..700&family=Noto+Sans+Tamil:wght@400..700&family=Noto+Sans+Telugu:wght@400..700&family=Noto+Sans+Kannada:wght@400..700&family=Noto+Sans+Malayalam:wght@400..700&family=Noto+Sans+Bengali:wght@400..700&family=JetBrains+Mono:wght@400..600&display=swap" />
        <style>{`:root{--font-sans:'Noto Sans','Noto Sans Devanagari','Noto Sans Tamil','Noto Sans Telugu','Noto Sans Kannada','Noto Sans Malayalam','Noto Sans Bengali',ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;--font-display:'Noto Sans','Noto Sans Devanagari','Noto Sans Tamil','Noto Sans Telugu','Noto Sans Kannada','Noto Sans Malayalam','Noto Sans Bengali',ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;--font-mono:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;}`}</style>
      </head>

      <body className="font-sans">
        <div className="bg-ambient" aria-hidden />
        <Providers>{children}</Providers>
        <PortalDock current="gov" theme="light" />
      </body>
    </html>
  );
}
