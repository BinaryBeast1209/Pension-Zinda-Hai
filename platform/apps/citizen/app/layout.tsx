import type { Metadata, Viewport } from "next";
import { Providers } from "@/lib/providers";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PortalDock } from "@/components/PortalDock";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Pension Zinda Hai — Voice Life Certificate Service", template: "%s · Pension Zinda Hai" },
  description:
    "Submit your annual life certificate from home with a short phone call. No queues, no fingerprints, any phone, in your language.",
  applicationName: "Pension Zinda Hai",
};

export const viewport: Viewport = {
  themeColor: "#0A2140",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Fonts load in the browser at runtime, so the build never needs the internet. Offline → system fonts. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;600;700;800&family=Noto+Sans+Display:wght@600;700;800&family=Noto+Sans+Devanagari:wght@400;600;700;800&family=Noto+Sans+Tamil:wght@400;600;700;800&family=Noto+Sans+Telugu:wght@400;600;700;800&family=Noto+Sans+Kannada:wght@400;600;700;800&family=Noto+Sans+Malayalam:wght@400;600;700;800&family=Noto+Sans+Bengali:wght@400;600;700;800&display=swap"
        />
        <style>{`:root{--font-ui:'Noto Sans';--font-display:'Noto Sans Display';--font-deva:'Noto Sans Devanagari';--font-tamil:'Noto Sans Tamil';--font-telugu:'Noto Sans Telugu';--font-kannada:'Noto Sans Kannada';--font-malayalam:'Noto Sans Malayalam';--font-bengali:'Noto Sans Bengali';}`}</style>
      </head>

      <body className="bg-ambient min-h-screen font-sans">
        <Providers>
          <Header />
          <main id="main" tabIndex={-1} className="relative z-10 outline-none">
            {children}
          </main>
          <Footer />
          <PortalDock current="citizen" />
        </Providers>
      </body>
    </html>
  );
}
