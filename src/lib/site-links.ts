// サイト内ナビ（ヘッダー・モバイルメニュー・フッターで共通）
export const NAV_LINKS = [
  { href: "/", label: "HOME" },
  { href: "/search", label: "活動を探す" },
  { href: "/about", label: "About us" },
] as const;

// 公式SNS（フッター・LINE誘導・構造化データの sameAs で共通）
export const INSTAGRAM_URL = "https://www.instagram.com/beelog_jp?igsh=MTNieHBjanBkOTc4cA==";
export const X_URL = "https://x.com/beelog_jp?s=21";
export const LINE_URL = "https://lin.ee/FD2mNHZ";
