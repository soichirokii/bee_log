export const BASE_URL =
  process.env.NEXT_PUBLIC_BASE_URL ?? "https://www.beelog-jp.com";

// ロゴ（public/Logo.svg）の本来の大きさ。高さだけ CSS で決めて幅を w-auto にする所で使う。
// 縦横比が SVG と違う値（120×48 など）を渡すと、SVG が届くまで幅がその比で取られ、届いた瞬間に横の要素がずれる
export const LOGO_IMAGE = { src: "/Logo.svg", width: 988, height: 421 } as const;
