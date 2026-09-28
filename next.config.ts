import type { NextConfig } from "next";

// Next.js の開発モードは HMR で eval を使うため、dev のみ 'unsafe-eval' を許可する。
// 本番ビルドは eval を使わないので、production では付与しない（CSP を厳格に保つ）。
const isDev = process.env.NODE_ENV !== "production";

const ContentSecurityPolicy = [
  "default-src 'self'",
  // インラインスクリプト（SW登録）と Vercel Analytics、Turnstile（お問い合わせフォーム）を許可
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://va.vercel-scripts.com https://challenges.cloudflare.com`,
  // Typekit・Google Fonts のスタイル許可（インライン style は Next.js が生成）
  "style-src 'self' 'unsafe-inline' https://use.typekit.net https://fonts.googleapis.com",
  // フォントファイル
  "font-src 'self' https://use.typekit.net https://fonts.gstatic.com",
  // 画像：Cloudinary（移行先）・Notion S3・Imgur・OGP 等
  [
    "img-src 'self' data: blob:",
    "https://res.cloudinary.com",
    "https://i.imgur.com",
    "https://*.notion.so",
    "https://*.amazonaws.com",
    "https://prod-files-secure.s3.us-west-2.amazonaws.com",
  ].join(" "),
  // Vercel Analytics の送信先
  "connect-src 'self' https://va.vercel-scripts.com https://vitals.vercel-insights.com",
  // Turnstile のウィジェットは iframe で表示される
  "frame-src 'self' https://challenges.cloudflare.com",
  // Service Worker
  "worker-src 'self'",
  // frame-ancestors は X-Frame-Options: DENY と同等
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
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
