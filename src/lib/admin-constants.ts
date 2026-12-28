// /admin のタブ。?tab=contact でお問い合わせ、それ以外はアナリティクス
export const ADMIN_TAB_PARAM = "tab";
export const ADMIN_TABS = ["analytics", "contact"] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];
// お問い合わせタブの URL（LINE 通知のリンクにも使う）
export const ADMIN_CONTACT_PATH = `/admin?${ADMIN_TAB_PARAM}=contact`;

// Shared by the server-side stats (admin-stats.ts) and the dashboard's labels.
// An apply rate is only computed for activities with at least this many views.
export const APPLY_RATE_MIN_VIEWS = 10;
// "Viewed but not applied" looks only at this many most-viewed activities, so a page
// with a handful of views does not crowd out the ones that actually lose applicants.
export const LOW_APPLY_POOL = 10;

// The daily metrics the dashboard charts, in display order.
export const DAILY_METRICS = ["page_view", "card_click", "apply_click"] as const;
export type DailyMetric = (typeof DAILY_METRICS)[number];

// /admin で流入を出す utm_source（docs/db/social_traffic.sql のビューと同じ並び）
export const SOCIAL_SOURCES = ["x", "instagram"] as const;
export type SocialSource = (typeof SOCIAL_SOURCES)[number];

// /admin で数える AI の流入元（docs/db/ai_traffic.sql の判定と同じ並び）
export const AI_SOURCES = ["chatgpt", "perplexity", "gemini", "copilot", "claude"] as const;
export type AiSource = (typeof AI_SOURCES)[number];

// 「Googleカレンダーに追加」の置き場所（ApplyActions の placement）。並びは /admin の表示順
export const CALENDAR_PLACEMENTS = ["body", "sidebar"] as const;
export type CalendarPlacement = (typeof CALENDAR_PLACEMENTS)[number];

// 活動の今の状態。open＝募集中、closed＝締切済み（記事ページは残っている）、private＝ページが見られない
export type ActivityStatus = "open" | "closed" | "private";
