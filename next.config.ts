import type { NextConfig } from "next";

// Next.js 15.2 以降、動的なページ（/search）は title・description・canonical・robots を <head> の後ろへ
// ストリーミングで出す。<head> に出すのは htmlLimitedBots に当たる UA だけで、既定の一覧に Googlebot は入っていない
// （JS を実行するクローラーとして、わざと外されている）。Google は <body> の canonical を使わないので、
// Googlebot と、JS を実行しない AI 検索のクローラーを既定の一覧に足す。人の閲覧は今までどおりストリーミングのまま。
// htmlLimitedBots を設定すると既定の一覧は置き換わるため、既定の一覧もここに書く（Next.js の内部モジュールは読み込まない）。
// Next.js を更新したら `npm run check:bot-metadata` で、Googlebot に <head> で返っているか確かめる。

// Next.js の既定の一覧（next/dist/shared/lib/router/utils/html-bots.js、15.5.28 と 16.4.6 で同じ）
const NEXT_DEFAULT_HTML_LIMITED_BOTS = String.raw`[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight`;
const BLOCKING_METADATA_BOTS = [
  "Googlebot",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
];
const htmlLimitedBots = new RegExp(`${NEXT_DEFAULT_HTML_LIMITED_BOTS}|${BLOCKING_METADATA_BOTS.join("|")}`, "i");

// Next.js の開発モードは HMR で eval を使うため、dev のみ 'unsafe-eval' を許可する。
// 本番ビルドは eval を使わないので、production では付与しない（CSP を厳格に保つ）。
const isDev = process.env.NODE_ENV !== "production";

const ContentSecurityPolicy = [
  "default-src 'self'",
  // インラインスクリプト（Next.js がハイドレーション用に出力する）と Vercel Analytics、Turnstile（お問い合わせフォーム）、GA4（gtag.js）を許可
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://va.vercel-scripts.com https://challenges.cloudflare.com https://www.googletagmanager.com`,
  // Google Fonts のスタイル許可（インライン style は Next.js が生成）
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  // フォントファイル
  "font-src 'self' https://fonts.gstatic.com",
  // 画像：Cloudinary（移行先）・Notion S3・Imgur・OGP 等
  [
    "img-src 'self' data: blob:",
    "https://res.cloudinary.com",
    "https://i.imgur.com",
    "https://*.notion.so",
    "https://*.amazonaws.com",
    "https://prod-files-secure.s3.us-west-2.amazonaws.com",
    // GA4 は送信が使えないときに画像ビーコンへ切り替える
    "https://*.google-analytics.com",
    "https://*.googletagmanager.com",
  ].join(" "),
  // Vercel Analytics と GA4 の送信先
  "connect-src 'self' https://va.vercel-scripts.com https://vitals.vercel-insights.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
  // Turnstile のウィジェットは iframe で表示される
  "frame-src 'self' https://challenges.cloudflare.com",
  // Service Worker
  "worker-src 'self'",
  // frame-ancestors は X-Frame-Options: DENY と同等
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  staticPageGenerationTimeout: 180,
  experimental: {
    // プロセス内キューは全worker共有ではない。ビルド側の並列自体を制限する。
    cpus: 1,
    staticGenerationMaxConcurrency: 1,
  },
  htmlLimitedBots,
  eslint: {
    ignoreDuringBuilds: true,
  },
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: ContentSecurityPolicy },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "**.notion.so" },
      { protocol: "https", hostname: "**.amazonaws.com" },
      { protocol: "https", hostname: "prod-files-secure.s3.us-west-2.amazonaws.com" },
      { protocol: "https", hostname: "i.imgur.com" },
    ],
  },
};

export default nextConfig;
