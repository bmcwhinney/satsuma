import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { revealScript } from "@/lib/reveal-script";
import "@/styles/satsuma.css";

// Geist, self-hosted: the full official font (v1.7.2, SIL Open Font License, see public/assets/fonts).
// Google's subset leaves out arrows, so → and ← fell back to a system font. One variable file covers every weight.
const geist = localFont({
  src: "../public/assets/fonts/Geist-Variable.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  variable: "--font-geist",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://satsuma.studio"),
  title: { default: "Satsuma", template: "%s — Satsuma" },
  // The 3D S. The smallest sizes are cropped closer so it stays legible; the phone icon is square because iOS rounds it
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "16x16 32x32 48x48" }, { url: "/assets/icon/icon-192.png", type: "image/png", sizes: "192x192" }],
    apple: { url: "/assets/icon/apple-touch-icon.png", sizes: "180x180" },
  },
  openGraph: { images: [{ url: "/assets/satsuma-share.png", width: 1200, height: 630, alt: "The Satsuma S, white on orange" }], siteName: "Satsuma Studio", type: "website", locale: "en_GB" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#FAF1EA" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`no-js ${geist.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: revealScript }} />
      </head>
      <body id="top">
        <a className="skip" href="#main">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
