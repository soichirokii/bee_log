// サイト内ナビ（ヘッダー・モバイルメニュー・フッターで共通）
export const NAV_LINKS = [
  { href: "/", label: "HOME" },
  { href: "/search", label: "活動を探す" },
  { href: "/about", label: "About us" },
] as const;

// 掲載基準のページと、種類を選んだ状態で開くお問い合わせフォーム（ContactForm が ?kind= を読む）
export const EDITORIAL_POLICY_PATH = "/editorial-policy";
export const EDITORIAL_POLICY_LABEL = "掲載基準";
export const CONTACT_LISTING_PATH = "/contact?kind=listing";
export const CONTACT_CORRECTION_PATH = "/contact?kind=correction";

// 公式SNS（フッター・LINE誘導で共通。共有用のパラメータ付き）
export const INSTAGRAM_URL = "https://www.instagram.com/beelog_jp?igsh=MTNieHBjanBkOTc4cA==";
export const X_URL = "https://x.com/beelog_jp?s=21";
export const LINE_URL = "https://lin.ee/FD2mNHZ";

// 構造化データの sameAs に載せる、公式アカウントそのものの URL（共有用のパラメータなし）
export const OFFICIAL_PROFILE_URLS = [
  "https://www.instagram.com/beelog_jp",
  "https://x.com/beelog_jp",
  "https://note.com/beelog",
  LINE_URL,
];
