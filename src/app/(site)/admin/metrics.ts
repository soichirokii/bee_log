import type { LinePlacement } from "@/lib/line-placements";
import type { CalendarPlacement, DailyMetric } from "@/lib/admin-constants";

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
export const LOAD_FAILED_MESSAGE = "データを読めませんでした。時間をおいて開き直してください。";

const numberFmt = new Intl.NumberFormat("ja-JP");
export const formatNumber = (value: number) => numberFmt.format(value);
export const formatPercent = (value: number) => `${value.toFixed(1)}%`;

// "2026-10-29" → "10/29"
export const formatMonthDay = (value: string | number) => {
  const [, month, day] = String(value).split("-");
  return month && day ? `${Number(month)}/${Number(day)}` : String(value);
};

export const postHref = (slug: string) => `/posts/${slug}`;

// X と Instagram からの流入。流入元は色で分ける
export const SOCIAL_LABELS = { x: "X", instagram: "Instagram" } as const;
export const SOCIAL_COLORS = { x: NAVY, instagram: HONEY } as const;

// AI からの流入（docs/db/ai_traffic.sql の流入元）
export const AI_LABELS = {
  chatgpt: "ChatGPT",
  perplexity: "Perplexity",
  gemini: "Gemini",
  copilot: "Copilot",
  claude: "Claude",
} as const;
export const VISIT_LABEL = "訪問";
export const DEVICE_LABEL = "端末";
// campaign や content が付いていないリンク（プロフィールのリンクなど）
export const NO_UTM_VALUE_LABEL = "（なし）";

// ISO 形式の日時 → 日本時間の "11/25"
const jstMonthDayFmt = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" });
export const formatJstMonthDay = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : jstMonthDayFmt.format(date);
};

// ISO 形式の日時 → 日本時間の "11/25 16:05"
const jstDateTimeFmt = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
export const formatJstDateTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : jstDateTimeFmt.format(date);
};

// LINE の友だち追加ボタンの置き場所
export const LINE_PLACEMENT_LABELS: Record<LinePlacement, string> = {
  closed: "締切後の記事の案内",
  inline: "募集中の記事の下（スマホ）",
  popup: "右下のポップアップ",
  search_empty: "検索結果が0件のとき",
  footer: "フッター",
};

// 「Googleカレンダーに追加」の置き場所。画面の幅でどちらか一方だけが出る
export const CALENDAR_PLACEMENT_LABELS: Record<CalendarPlacement, string> = {
  body: "スマホの表示",
  sidebar: "PCの表示",
};
