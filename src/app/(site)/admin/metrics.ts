import type { DailyMetric } from "@/lib/admin-constants";

// 1つの指標はページ内のどこでも同じ色。Honey は塗りにだけ使い、文字色にはしない。
export const NAVY = "#092040";
export const HONEY = "#FCBC2A";
export const GRAY_DARK = "#4B5563"; // gray-600
export const GRAY_MID = "#9CA3AF"; // gray-400
export const GRID = "#E5E7EB"; // gray-200

export const METRICS: Record<DailyMetric, { label: string; color: string }> = {
  page_view: { label: "閲覧", color: NAVY },
  card_click: { label: "カードクリック", color: HONEY },
  apply_click: { label: "応募クリック", color: GRAY_DARK },
};
export const APPLY_RATE_LABEL = "応募率";
export const FILTER_COLOR = GRAY_MID;
export const EMPTY_MESSAGE = "まだデータがありません";

const numberFmt = new Intl.NumberFormat("ja-JP");
export const formatNumber = (value: number) => numberFmt.format(value);
export const formatPercent = (value: number) => `${value.toFixed(1)}%`;

// "2026-10-29" → "10/29"
export const formatMonthDay = (value: string | number) => {
  const [, month, day] = String(value).split("-");
  return month && day ? `${Number(month)}/${Number(day)}` : String(value);
};

export const postHref = (slug: string) => `/posts/${slug}`;
