import type { Metadata } from "next";
import { Noto_Sans_JP, Inter } from "next/font/google";
import "./globals.css";
import PageTransition from "./components/PageTransition";
import LinePopup from "./components/LinePopup";
import TrackSessionStart from "./components/TrackSessionStart";
import MobileSearchFab from "./components/MobileSearchFab";
import { INSTAGRAM_URL, LINE_URL, X_URL } from "@/lib/site-links";
import { Analytics } from "@vercel/analytics/react";
import { GoogleAnalytics } from "@next/third-parties/google";
import { BASE_URL } from "@/constants/site";
import { GA_ID } from "@/constants/analytics";
import { safeJsonLd } from "@/lib/json-ld";

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "BEE log",
  url: BASE_URL,
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${BASE_URL}/search?q={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "BEE log",
  url: BASE_URL,
  logo: `${BASE_URL}/ogp.png`,
  sameAs: [
    INSTAGRAM_URL,
    X_URL,
    LINE_URL,
  ],
};

// ── フォント定義（ビルド時ダウンロード → ローカル配信 → FOUT ゼロ） ──────────
const notoSansJP = Noto_Sans_JP({
  subsets: ["latin"],
  weight: ["400", "500", "700", "800", "900"],
  variable: "--font-noto-sans-jp",
  display: "swap",
  preload: false, // 日本語フォントはサイズが大きいため preload しない
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["500", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  manifest: "/manifest.json",
  title: {
    default: "BEE log | 10代のための探求メディア",
    template: "%s | BEE log",
  },
  description:
    "BEE logは、10代のための探求・課外活動メディアです。コンテスト、インターン、留学、イベントなどの挑戦の機会を見つけ、自分の興味や可能性を広げるきっかけを届けます。",
  verification: {
    google: "ZH1OcT_VNklTaZEHfcloZ-MN-K_RjwZ21yedcNFRoU4",
  },
  icons: {
    icon: [
      { url: "/beelog.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", type: "image/x-icon" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BEE log",
  },
  openGraph: {
    type: "website",
    url: BASE_URL,
    siteName: "BEE log",
    title: "BEE log | 10代のための探求メディア",
    description:
      "10代のための探求・課外活動メディア。コンテスト、インターン、留学、イベントなど、興味を広げる挑戦の機会が見つかる。",
    images: [
      {
        url: "/ogp.png",
        width: 1200,
        height: 630,
        alt: "BEE log",
      },
    ],
    locale: "ja_JP",
  },
  twitter: {
    card: "summary_large_image",
    title: "BEE log | 10代のための探求メディア",
    description:
      "10代のための探求・課外活動メディア。コンテスト、インターン、留学、イベントなどの挑戦の機会を届けます。",
    images: ["/ogp.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja" className={`${notoSansJP.variable} ${inter.variable}`}>
      <head>
        <meta name="theme-color" content="#092040" />
      </head>
      <body className="bg-[#FFFFF0] font-sans">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationJsonLd) }}
        />
        <script dangerouslySetInnerHTML={{ __html: `
          (function() {
            var root = document.documentElement;
            document.addEventListener('keydown', function(event) {
              if (event.key === 'Tab') root.dataset.keyboardNav = 'true';
            });
            document.addEventListener('pointerdown', function() {
              delete root.dataset.keyboardNav;
            });
          })();
          if ('serviceWorker' in navigator) {
            window.addEventListener('load', function() {
              navigator.serviceWorker.register('/sw.js');
            });
          }
        `}} />
        <PageTransition />
        <TrackSessionStart />
        {children}
        <MobileSearchFab />
        <LinePopup />
        <Analytics />
      </body>
      {GA_ID && <GoogleAnalytics gaId={GA_ID} />}
    </html>
  );
}
