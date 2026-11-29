import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { PortalDock } from "@/components/portal-dock";


export const metadata: Metadata = {
  title: "Disbursing Agency Console · Pension Zinda Hai",
  description: "Verify life certificates and release monthly pensions with confidence.",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#047857",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Fonts load in the browser at runtime, so the build never needs the internet. Offline → system fonts. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400..800&family=IBM+Plex+Mono:wght@400;500;600&display=swap" />
        <style>{`:root{--font-sans:'Manrope',ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;--font-mono:'IBM Plex Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;}`}</style>
      </head>

      <body className="min-h-screen">
        <ToastProvider>{children}</ToastProvider>
        <PortalDock current="bank" />
      </body>
    </html>
  );
}
