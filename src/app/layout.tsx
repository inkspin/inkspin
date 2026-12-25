import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import localFont from "next/font/local";
import { LocalPrompt } from "@/components/pool/LocalPrompt";
import { Ambient } from "@/components/pool/motion";
import { Footer } from "@/components/Footer";
import { TopBar } from "@/components/TopBar";
import { env } from "@/lib/env";
import "./globals.css";

const bricolage = localFont({
  src: "../fonts/BricolageGrotesque-latin-wght.woff2",
  variable: "--font-bricolage",
  weight: "200 800",
  display: "swap",
  fallback: ["Arial Rounded MT Bold", "system-ui", "sans-serif"],
  adjustFontFallback: "Arial",
});

export const metadata: Metadata = {
  metadataBase: env.siteUrl ? new URL(env.siteUrl) : undefined,
  title: { default: "InkSpin — Spin the machine. Collect Ink.", template: "%s · InkSpin" },
  description: "A prize machine for Ink tokens. Pay a little ETH, spin 1, 3 or 5 times, and pull random Ink tokens from a transparent pool with published odds.",
  applicationName: "InkSpin",
  openGraph: {
    title: "InkSpin — Spin the machine. Collect Ink.",
    description: "Spin the machine. Collect Ink. Random Ink tokens from a transparent prize pool.",
    images: [{ url: "/brand/social-card.png", width: 1200, height: 630, alt: "InkSpin prize machine" }],
    type: "website",
  },
  twitter: { card: "summary_large_image", images: ["/brand/social-card.png"] },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: "/brand/avatar.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F5F2FF",
};

const themeScript = `try{if(localStorage.getItem("inkspin:theme")==="night")document.documentElement.dataset.theme="night"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bricolage.variable} ${GeistSans.variable} ${GeistMono.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
          <Ambient />
          <a href="#main" className="sr-only-live focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:p-2">
            Skip to content
          </a>
          <TopBar />
          <main id="main" className="flex-1">
            {children}
          </main>
          <Footer />
          <LocalPrompt />
      </body>
    </html>
  );
}
