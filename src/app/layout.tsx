import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { SITE_URL, OG_IMAGE, SITE_NAME } from "../lib/seo";

const inter = localFont({
  src: "../fonts/Inter-Variable.woff2",
  variable: "--font-inter",
  display: "swap",
  weight: "100 900",
});

const spaceGrotesk = localFont({
  src: "../fonts/SpaceGrotesk-Variable.woff2",
  variable: "--font-space-grotesk",
  display: "swap",
  weight: "300 700",
});

const jetbrainsMono = localFont({
  src: "../fonts/JetBrainsMono-Variable.woff2",
  variable: "--font-jetbrains",
  display: "swap",
  weight: "100 800",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "DriveLink · V2V Communication Backbone for Automotive AI",
  description: "DriveLink adds the missing V2V communication layer to modern vehicles — a low-latency, intent-first protocol connecting OEMs, fleets, and smart cities.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "DriveLink · V2V Communication Backbone for Automotive AI",
    description: "V2V communication OS. Intent-first. Sub-50ms. Cross-OEM.",
    url: SITE_URL,
    siteName: SITE_NAME,
    type: "website",
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: "DriveLink — Sub-50ms V2V intent protocol" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "DriveLink · V2V Communication Backbone for Automotive AI",
    description: "V2V communication OS. Intent-first. Sub-50ms. Cross-OEM.",
    images: [OG_IMAGE],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}>
      <head>
        {/* The reveal classes ship hidden in the HTML and are shown by an
            IntersectionObserver. Without JS there is no observer, so the
            content would stay at opacity 0 — this makes it simply visible. */}
        <noscript>
          <style>{'.dlw-reveal,.dlw-anim{opacity:1!important;transform:none!important}'}</style>
        </noscript>
      </head>
      <body>{children}</body>
    </html>
  );
}
