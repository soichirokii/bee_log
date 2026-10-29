// Shared by the server-side stats (admin-stats.ts) and the dashboard's labels.
// An apply rate is only computed for activities with at least this many views.
export const APPLY_RATE_MIN_VIEWS = 10;
// "Viewed but not applied" looks only at this many most-viewed activities, so a page
// with a handful of views does not crowd out the ones that actually lose applicants.
export const LOW_APPLY_POOL = 10;

// The daily metrics the dashboard charts, in display order.
export const DAILY_METRICS = ["page_view", "card_click", "apply_click"] as const;
export type DailyMetric = (typeof DAILY_METRICS)[number];
