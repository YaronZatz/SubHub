import React from "react";
import { allowIndexing } from '@/lib/indexing';
import type { Metadata } from "next";
import { Figtree, Gilda_Display, Frank_Ruhl_Libre, Heebo, Manrope, Playfair_Display } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "../contexts/AuthContext";
import { CurrencyProvider } from "../contexts/CurrencyContext";
import { LanguageProvider } from "../contexts/LanguageContext";
import { SavedProvider } from "../contexts/SavedContext";
import PlatformWrapper from "../components/shared/PlatformWrapper";
import ConsentBanner from "../components/shared/ConsentBanner";
import { PlatformHintProvider } from "../contexts/PlatformContext";
import { headers } from "next/headers";

// Type (design/DESIGN.md): Gilda Display for headings and the big price, Figtree for
// everything else. Neither has Hebrew or Cyrillic letters, so each has a fallback
// that is loaded only for those letters (its subset's unicode-range) and not preloaded.
const gilda = Gilda_Display({ subsets: ["latin"], weight: "400", variable: "--font-gilda", display: "swap" });
const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-figtree", display: "swap" });
const frankRuhl = Frank_Ruhl_Libre({ subsets: ["hebrew"], weight: "400", variable: "--font-frank-ruhl", display: "swap", preload: false });
const heebo = Heebo({ subsets: ["hebrew"], weight: ["400", "500", "600", "700"], variable: "--font-heebo", display: "swap", preload: false });
const playfair = Playfair_Display({ subsets: ["cyrillic"], weight: "400", variable: "--font-playfair-cyr", display: "swap", preload: false });
const manrope = Manrope({ subsets: ["cyrillic"], weight: ["400", "500", "600", "700"], variable: "--font-manrope-cyr", display: "swap", preload: false });
const fontVars = [gilda, figtree, frankRuhl, heebo, playfair, manrope].map(f => f.variable).join(" ");

function getMetadataBase(): URL | undefined {
  try {
    const url = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    return new URL(url);
  } catch {
    return undefined;
  }
}

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: "SubHub · One Map | Zero Noise",
  description: "Find sublets on one map with zero noise.",
  // Off until launch (lib/indexing.ts). The X-Robots-Tag header says the same.
  robots: allowIndexing ? { index: true, follow: true } : { index: false, follow: false },
  metadataBase: getMetadataBase(),
  openGraph: {
    type: 'website',
    siteName: 'SubHub',
    title: 'SubHub · One Map | Zero Noise',
    description: 'Find sublets on one map with zero noise.',
    url: process.env.NEXT_PUBLIC_APP_URL || 'https://web--gen-lang-client-0322888127.us-east4.hosted.app',
    images: [
      {
        url: `${process.env.NEXT_PUBLIC_APP_URL || 'https://web--gen-lang-client-0322888127.us-east4.hosted.app'}/og-image.png`,
        width: 1024,
        height: 1024,
        alt: 'SubHub · One Map | Zero Noise',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SubHub · One Map | Zero Noise',
    description: 'Find sublets on one map with zero noise.',
    images: [`${process.env.NEXT_PUBLIC_APP_URL || 'https://web--gen-lang-client-0322888127.us-east4.hosted.app'}/og-image.png`],
  },
};
export const viewport = {
  width: 'device-width' as const,
  initialScale: 1,
  viewportFit: 'cover' as const,
};

const MOBILE_UA = /Mobi|Android|iPhone|iPod/i;

// Fix: Added React import above to resolve 'Cannot find namespace React' error for React.ReactNode
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isMobileHint = MOBILE_UA.test((await headers()).get('user-agent') ?? '');
  return (
    <html lang="en" className={fontVars}>
      <head>
        <meta charSet="utf-8" />
        <script dangerouslySetInnerHTML={{
          __html: `window.process = window.process || { env: {} };`
        }} />
      </head>
      <body className="antialiased overflow-x-hidden" style={{ margin: 0 }}>
        <PlatformHintProvider isMobile={isMobileHint}>
        <AuthProvider>
          <CurrencyProvider>
            <LanguageProvider>
            <SavedProvider>
              {/* The consent message sits at the top of the page, in the flow, so it never covers anything. */}
              <PlatformWrapper
                web={<><ConsentBanner />{children}</>}
                mobile={
                  <div className="fixed inset-0 flex flex-col overflow-hidden">
                    <div className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
                      <ConsentBanner />
                      {children}
                    </div>
                  </div>
                }
              />
            </SavedProvider>
            </LanguageProvider>
          </CurrencyProvider>
        </AuthProvider>
        </PlatformHintProvider>
      </body>
    </html>
  );
}