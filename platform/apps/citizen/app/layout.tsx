import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_Devanagari, Noto_Sans_Tamil, Noto_Sans_Telugu } from "next/font/google";
import { Providers } from "@/lib/providers";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PortalDock } from "@/components/PortalDock";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const deva = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-deva",
  display: "swap",
});
const tamil = Noto_Sans_Tamil({ subsets: ["tamil"], weight: ["400", "600", "700", "800"], variable: "--font-tamil", display: "swap" });
const telugu = Noto_Sans_Telugu({
  subsets: ["telugu"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-telugu",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Pension Zinda Hai — Your voice is your life certificate", template: "%s · Pension Zinda Hai" },
  description:
    "Submit your annual life certificate from home with a short phone call. No queues, no fingerprints, any phone, in your language.",
  applicationName: "Pension Zinda Hai",
};

export const viewport: Viewport = {
  themeColor: "#FFFBF5",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${deva.variable} ${tamil.variable} ${telugu.variable}`}>
      <body className="bg-ambient grain min-h-screen font-sans">
        <Providers>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-2xl focus:bg-ink focus:px-5 focus:py-3 focus:text-white"
          >
            Skip to content
          </a>
          <Header />
          <main id="main" className="relative z-10">
            {children}
          </main>
          <Footer />
          <PortalDock current="citizen" />
        </Providers>
      </body>
    </html>
  );
}
