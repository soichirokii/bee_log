import "server-only";

import { cache } from "react";
import {
  AI_SOURCES,
  APPLY_RATE_MIN_VIEWS,
  DAILY_METRICS,
  LOW_APPLY_POOL,
  SOCIAL_SOURCES,
  type ActivityStatus,
  type AiSource,
  type DailyMetric,
  type SocialSource,
} from "@/lib/admin-constants";
import { getDeadlineStatus } from "@/lib/deadline";
import { LINE_PLACEMENTS, type LinePlacement } from "@/lib/line-placements";
import { getAllPublishedPosts, getArchivedPosts } from "@/lib/notion";
import { getSupabase } from "@/lib/supabase";
import type { Post } from "@/types/notion";

// One JST calendar day. Every day in the range is present; days without events are 0.
export type DailyPoint = { date: string } & Record<DailyMetric, number>;

export type WeekTotals = Record<DailyMetric, number> & { applyRate: number };
export type WeekSummary = {
  current: WeekTotals;
  previous: WeekTotals;
  currentStart: string;
  currentEnd: string;
};

export type AttentionItem = {
  activityId: string;
  title: string;
  slug: string;
  status: ActivityStatus;
  viewCount: number;
  applyRate?: number;
};

export type ActivityStat = {
  activityId: string;
  title: string;
  slug: string;
  category: string;
  status: ActivityStatus;
  viewCount: number;
  cardClickCount: number;
  applyClickCount: number;
};

export type ApplyRate = ActivityStat & { applyRate: number };

export type FilterStat = {
  filterName: string;
  filterValue: string;
  applyCount: number;
};

export type TagStat = { tag: string; viewCount: number };

export type HeatCell = { dow: number; hour: number; count: number };

const asNumber = (value: unknown) => Number(value ?? 0);

const DAY_MS = 86_400_000;
const JST_OFFSET_MS = 9 * 3_600_000;
// Always show at least the longest fixed range (90 days) even when tracking is newer.
const MIN_SERIES_DAYS = 90;
const WEEK_DAYS = 7;

const todayJst = () => new Date(Date.now() + JST_OFFSET_MS).toISOString().slice(0, 10);
const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

// events_daily only has rows for (day, event_type) pairs that had events, so a quiet
// day is missing entirely and a day with views but no applies lacks the apply row.
// Charting those rows directly leaves holes in the lines. Build every JST day from
// the first recorded day (or 90 days ago) through today and fill the gaps with 0.
export async function getDailySeries(): Promise<DailyPoint[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase.from("events_daily").select("event_date, event_type, event_count").order("event_date");
  if (error || !data?.length) return [];

  const counts = new Map<string, number>();
  for (const row of data) counts.set(`${row.event_date}|${row.event_type}`, asNumber(row.event_count));

  const today = todayJst();
  const earliest = String(data[0].event_date);
  const floor = addDays(today, -(MIN_SERIES_DAYS - 1));
  const series: DailyPoint[] = [];
  for (let date = earliest < floor ? earliest : floor; date <= today; date = addDays(date, 1)) {
    series.push({
      date,
      page_view: counts.get(`${date}|page_view`) ?? 0,
      card_click: counts.get(`${date}|card_click`) ?? 0,
      apply_click: counts.get(`${date}|apply_click`) ?? 0,
    });
  }
  return series;
}

const applyRateOf = (views: number, applies: number) => (views > 0 ? (applies / views) * 100 : 0);

function sumDays(days: DailyPoint[]): WeekTotals {
  const totals = { page_view: 0, card_click: 0, apply_click: 0 };
  for (const day of days) for (const metric of DAILY_METRICS) totals[metric] += day[metric];
  return { ...totals, applyRate: applyRateOf(totals.page_view, totals.apply_click) };
}

// The last 7 JST days including today, against the 7 days before them.
export function summarizeWeek(series: DailyPoint[]): WeekSummary {
  const today = todayJst();
  const currentStart = addDays(today, -(WEEK_DAYS - 1));
  const previousStart = addDays(currentStart, -WEEK_DAYS);
  return {
    current: sumDays(series.filter((day) => day.date >= currentStart)),
    previous: sumDays(series.filter((day) => day.date >= previousStart && day.date < currentStart)),
    currentStart,
    currentEnd: today,
  };
}

// ページが見られる記事。公開中の記事と、締切後に非公開になって「募集終了」で残っている記事
const getVisiblePosts = cache(async (): Promise<Post[]> => {
  const [published, archived] = await Promise.all([
    getAllPublishedPosts(),
    // 残している記事は題名と状態を出すためだけに使う。読めなくても管理画面は止めない
    getArchivedPosts().catch((): Post[] => []),
  ]);
  return [...published, ...archived];
});

const statusOf = (post: Post | undefined): ActivityStatus => {
  if (!post) return "private";
  return getDeadlineStatus(post.deadline).kind === "closed" ? "closed" : "open";
};

const getActivityStats = cache(async (): Promise<ActivityStat[]> => {
  const supabase = getSupabase();
  if (!supabase) return [];

  const [{ data, error }, posts] = await Promise.all([
    supabase
      .from("activity_stats")
      .select("activity_id, slug, view_count, card_click_count, apply_click_count")
      .order("view_count", { ascending: false }),
    getVisiblePosts(),
  ]);
  if (error) return [];

  const postsById = new Map<string, Post>(posts.map((post) => [post.id, post]));
  return (data ?? []).map((row) => {
    const post = postsById.get(String(row.activity_id));
    const fallback = String(row.slug || row.activity_id);
    return {
      activityId: String(row.activity_id),
      title: post?.title ?? fallback,
      slug: post?.slug ?? fallback,
      category: post?.category ?? "",
      status: statusOf(post),
      viewCount: asNumber(row.view_count),
      cardClickCount: asNumber(row.card_click_count),
      applyClickCount: asNumber(row.apply_click_count),
    };
  });
});

export async function getActivityRanking(): Promise<ActivityStat[]> {
  return getActivityStats();
}

export async function getApplyRates(): Promise<ApplyRate[]> {
  const activities = await getActivityStats();
  return activities
    .filter((activity) => activity.viewCount >= APPLY_RATE_MIN_VIEWS)
    .map((activity) => ({ ...activity, applyRate: applyRateOf(activity.viewCount, activity.applyClickCount) }))
    .sort((a, b) => b.applyRate - a.applyRate);
}

const ATTENTION_COUNT = 3;

// Among the most-viewed activities that pass getApplyRates' cutoff, the lowest apply rates.
// 締切済み・非公開の記事は直しても応募につながらないので、募集中の記事だけから選ぶ
export async function getLowApplyActivities(): Promise<AttentionItem[]> {
  const rates = await getApplyRates();
  return rates
    .filter((activity) => activity.status === "open")
    .sort((a, b) => b.viewCount - a.viewCount)
    .slice(0, LOW_APPLY_POOL)
    .sort((a, b) => a.applyRate - b.applyRate || b.viewCount - a.viewCount)
    .slice(0, ATTENTION_COUNT)
    .map(({ activityId, title, slug, status, viewCount, applyRate }) => ({
      activityId,
      title,
      slug,
      status,
      viewCount,
      applyRate,
    }));
}

const EVENTS_PAGE_SIZE = 1000; // PostgREST's default max rows per request
const EVENTS_MAX_PAGES = 50;

type EventRow = { activity_id: string | null; metadata: Record<string, unknown> | null; created_at: string };

// 1種類の記録を、since 以降ぶんすべて読む（since なしは保存している1年ぶん）。読めなければ null
async function readEvents(eventType: string, since?: string): Promise<EventRow[] | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const rows: EventRow[] = [];
  for (let page = 0; page < EVENTS_MAX_PAGES; page++) {
    const from = page * EVENTS_PAGE_SIZE;
    let query = supabase.from("events").select("activity_id, metadata, created_at").eq("event_type", eventType);
    if (since) query = query.gte("created_at", since);
    const { data, error } = await query.order("id").range(from, from + EVENTS_PAGE_SIZE - 1);
    if (error) return null;
    rows.push(...((data ?? []) as EventRow[]));
    if ((data?.length ?? 0) < EVENTS_PAGE_SIZE) break;
  }
  return rows;
}

// activity_stats is all-time, so recent views are counted from the raw events.
export async function getRecentTopActivities(): Promise<AttentionItem[]> {
  const events = await readEvents("page_view", `${addDays(todayJst(), -(WEEK_DAYS - 1))}T00:00:00+09:00`);
  if (!events) return [];

  const counts = new Map<string, number>();
  for (const { activity_id: id } of events) if (id) counts.set(id, (counts.get(id) ?? 0) + 1);

  const activitiesById = new Map((await getActivityStats()).map((activity) => [activity.activityId, activity]));
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, ATTENTION_COUNT)
    .map(([activityId, viewCount]) => {
      const activity = activitiesById.get(activityId);
      return {
        activityId,
        title: activity?.title ?? activityId,
        slug: activity?.slug ?? activityId,
        status: activity?.status ?? "private",
        viewCount,
      };
    });
}

export type LinePlacementStat = { placement: LinePlacement; current: number; previous: number; total: number };
export type LineActivityStat = { activityId: string; title: string; slug: string; status: ActivityStatus; clickCount: number };
export type LineClicks = { placements: LinePlacementStat[]; activities: LineActivityStat[] };

const isLinePlacement = (value: unknown): value is LinePlacement =>
  typeof value === "string" && (LINE_PLACEMENTS as readonly string[]).includes(value);

// LINE の友だち追加ボタンが押された回数。置き場所ごとと、記事ごと。読めなければ null（0回と区別する）
export async function getLineClicks(): Promise<LineClicks | null> {
  const [events, posts] = await Promise.all([readEvents("line_click"), getVisiblePosts()]);
  if (!events) return null;

  const currentStart = Date.parse(`${addDays(todayJst(), -(WEEK_DAYS - 1))}T00:00:00+09:00`);
  const previousStart = currentStart - WEEK_DAYS * DAY_MS;
  const byPlacement = new Map<LinePlacement, LinePlacementStat>(
    LINE_PLACEMENTS.map((placement) => [placement, { placement, current: 0, previous: 0, total: 0 }]),
  );
  const byActivity = new Map<string, number>();
  for (const event of events) {
    const placement = event.metadata?.placement;
    const stat = isLinePlacement(placement) ? byPlacement.get(placement) : undefined;
    if (!stat) continue;
    const time = Date.parse(event.created_at);
    stat.total += 1;
    if (time >= currentStart) stat.current += 1;
    else if (time >= previousStart) stat.previous += 1;
    if (event.activity_id) byActivity.set(event.activity_id, (byActivity.get(event.activity_id) ?? 0) + 1);
  }

  const postsById = new Map<string, Post>(posts.map((post) => [post.id, post]));
  return {
    placements: [...byPlacement.values()],
    activities: [...byActivity.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([activityId, clickCount]) => {
        const post = postsById.get(activityId);
        return { activityId, title: post?.title ?? activityId, slug: post?.slug ?? activityId, status: statusOf(post), clickCount };
      }),
  };
}

export async function getFilterStats(): Promise<FilterStat[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("filter_apply_stats")
    .select("filter_name, filter_value, apply_count")
    .order("apply_count", { ascending: false });
  if (error) return [];
  return (data ?? []).map((row) => ({
    filterName: String(row.filter_name),
    filterValue: String(row.filter_value),
    applyCount: asNumber(row.apply_count),
  }));
}

export async function getHourlyHeatmap(): Promise<HeatCell[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("events_hourly")
    .select("dow, hour, event_count")
    .eq("event_type", "page_view");
  if (error) return [];
  return (data ?? []).map((row) => ({
    dow: asNumber(row.dow),
    hour: asNumber(row.hour),
    count: asNumber(row.event_count),
  }));
}

export async function getTagRanking(): Promise<TagStat[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("tag_stats")
    .select("tag, view_count")
    .order("view_count", { ascending: false });
  if (error) return [];
  return (data ?? []).map((row) => ({ tag: String(row.tag), viewCount: asNumber(row.view_count) }));
}

// ---------------------------------------------------------------------------
// X と Instagram からの流入（docs/db/social_traffic.sql のビュー）
// ---------------------------------------------------------------------------


// 1つの期間（日なら "2026-11-25"、週なら週の月曜日）の、流入元ごとの訪問と端末
export type SocialPoint = { period: string } & Record<`${SocialSource}_visits` | `${SocialSource}_devices`, number>;

type SocialCounts = {
  visitCount: number;
  deviceCount: number;
  pageViewCount: number;
  activityCount: number;
  applyClickCount: number;
};

export type SocialCampaignStat = SocialCounts & { source: SocialSource; campaign: string };

export type SocialContentActivity = {
  activityId: string;
  title: string;
  slug: string;
  status: ActivityStatus;
  pageViewCount: number;
  deviceCount: number;
  applyClickCount: number;
};

export type SocialContentStat = SocialCounts & {
  source: SocialSource;
  campaign: string;
  content: string;
  lastSeenAt: string;
  activities: SocialContentActivity[];
};

export type SocialTraffic = {
  daily: SocialPoint[];
  weekly: SocialPoint[];
  campaigns: SocialCampaignStat[];
  contents: SocialContentStat[];
};

const MIN_SOCIAL_WEEKS = 13;

const isSocialSource = (value: unknown): value is SocialSource =>
  typeof value === "string" && (SOCIAL_SOURCES as readonly string[]).includes(value);

const emptySocialPoint = (period: string): SocialPoint => ({
  period,
  x_visits: 0,
  x_devices: 0,
  instagram_visits: 0,
  instagram_devices: 0,
});

type SocialPeriodRow = { period: string; source: SocialSource; visits: number; devices: number };

// 期間の抜けを 0 で埋める（getDailySeries と同じ理由）。step は 1（日）か 7（週）
function fillSocialSeries(rows: SocialPeriodRow[], floor: string, today: string, step: number): SocialPoint[] {
  const byPeriod = new Map<string, SocialPoint>();
  for (const row of rows) {
    const point = byPeriod.get(row.period) ?? emptySocialPoint(row.period);
    point[`${row.source}_visits`] = row.visits;
    point[`${row.source}_devices`] = row.devices;
    byPeriod.set(row.period, point);
  }
  const earliest = rows.reduce((min, row) => (row.period < min ? row.period : min), floor);
  const series: SocialPoint[] = [];
  for (let period = earliest; period <= today; period = addDays(period, step)) {
    series.push(byPeriod.get(period) ?? emptySocialPoint(period));
  }
  return series;
}

// 日本時間の今日を含む週の月曜日
const mondayOf = (date: string) => addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));

const countsOf = (row: Record<string, unknown>): SocialCounts => ({
  visitCount: asNumber(row.visit_count),
  deviceCount: asNumber(row.device_count),
  pageViewCount: asNumber(row.page_view_count),
  activityCount: asNumber(row.activity_count),
  applyClickCount: asNumber(row.apply_click_count),
});

const contentKey = (source: string, campaign: string, content: string) => JSON.stringify([source, campaign, content]);

export async function getSocialTraffic(): Promise<SocialTraffic> {
  const empty: SocialTraffic = { daily: [], weekly: [], campaigns: [], contents: [] };
  const supabase = getSupabase();
  if (!supabase) return empty;

  const [daily, weekly, campaigns, contents, contentActivities, posts] = await Promise.all([
    supabase.from("social_visits_daily").select("visit_date, source, visit_count, device_count"),
    supabase.from("social_visits_weekly").select("week_start, source, visit_count, device_count"),
    supabase
      .from("social_campaign_stats")
      .select("source, campaign, visit_count, device_count, page_view_count, activity_count, apply_click_count")
      .order("visit_count", { ascending: false }),
    supabase
      .from("social_content_stats")
      .select("source, campaign, content, visit_count, device_count, page_view_count, activity_count, apply_click_count, last_seen_at")
      .order("last_seen_at", { ascending: false }),
    supabase
      .from("social_content_activities")
      .select("source, campaign, content, activity_id, page_view_count, device_count, apply_click_count")
      .order("page_view_count", { ascending: false }),
    getVisiblePosts(),
  ]);
  // ビューを流す前（SQL 未適用）や読めなかったときは、画面に「まだデータがありません」を出す
  if (daily.error || weekly.error || campaigns.error || contents.error || contentActivities.error) return empty;

  const today = todayJst();
  const toPeriodRows = (rows: Record<string, unknown>[], periodKey: string): SocialPeriodRow[] =>
    rows.flatMap((row) =>
      isSocialSource(row.source)
        ? [{ period: String(row[periodKey]), source: row.source, visits: asNumber(row.visit_count), devices: asNumber(row.device_count) }]
        : [],
    );
  const dailyRows = toPeriodRows(daily.data ?? [], "visit_date");
  const weeklyRows = toPeriodRows(weekly.data ?? [], "week_start");
  const thisMonday = mondayOf(today);

  const postsById = new Map<string, Post>(posts.map((post) => [post.id, post]));
  const activitiesByContent = new Map<string, SocialContentActivity[]>();
  for (const row of contentActivities.data ?? []) {
    const key = contentKey(String(row.source), String(row.campaign), String(row.content));
    const activityId = String(row.activity_id);
    const post = postsById.get(activityId);
    const list = activitiesByContent.get(key) ?? [];
    list.push({
      activityId,
      title: post?.title ?? activityId,
      slug: post?.slug ?? activityId,
      status: statusOf(post),
      pageViewCount: asNumber(row.page_view_count),
      deviceCount: asNumber(row.device_count),
      applyClickCount: asNumber(row.apply_click_count),
    });
    activitiesByContent.set(key, list);
  }

  return {
    daily: dailyRows.length ? fillSocialSeries(dailyRows, addDays(today, -(MIN_SERIES_DAYS - 1)), today, 1) : [],
    weekly: weeklyRows.length
      ? fillSocialSeries(weeklyRows, addDays(thisMonday, -(MIN_SOCIAL_WEEKS - 1) * WEEK_DAYS), thisMonday, WEEK_DAYS)
      : [],
    campaigns: (campaigns.data ?? []).flatMap((row) =>
      isSocialSource(row.source) ? [{ source: row.source, campaign: String(row.campaign ?? ""), ...countsOf(row) }] : [],
    ),
    contents: (contents.data ?? []).flatMap((row) => {
      if (!isSocialSource(row.source)) return [];
      const campaign = String(row.campaign ?? "");
      const content = String(row.content ?? "");
      return [
        {
          source: row.source,
          campaign,
          content,
          lastSeenAt: String(row.last_seen_at ?? ""),
          ...countsOf(row),
          activities: activitiesByContent.get(contentKey(row.source, campaign, content)) ?? [],
        },
      ];
    }),
  };
}

// ---------------------------------------------------------------------------
// AI（ChatGPT・Perplexity など）からの流入（docs/db/ai_traffic.sql のビュー）
// ---------------------------------------------------------------------------

// 週（月曜日）ごとの、AI 全体の訪問
export type AiWeekPoint = { period: string; visits: number };

export type AiSourceStat = { source: AiSource; visitCount: number };

export type AiLandingStat = {
  source: AiSource;
  path: string;
  // 記事ページなら記事名。記事以外や、ページが見られない記事は path のまま
  title: string;
  status: ActivityStatus;
  visitCount: number;
  deviceCount: number;
  lastSeenAt: string;
};

export type AiTraffic = { weekly: AiWeekPoint[]; sources: AiSourceStat[]; landings: AiLandingStat[] };

const isAiSource = (value: unknown): value is AiSource =>
  typeof value === "string" && (AI_SOURCES as readonly string[]).includes(value);

const POST_PATH = /^\/posts\/([^/?#]+)/;

const decodeSlug = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

export async function getAiTraffic(): Promise<AiTraffic> {
  const empty: AiTraffic = { weekly: [], sources: [], landings: [] };
  const supabase = getSupabase();
  if (!supabase) return empty;

  const [weekly, landings, posts] = await Promise.all([
    supabase.from("ai_visits_weekly").select("week_start, source, visit_count"),
    supabase
      .from("ai_landing_stats")
      .select("source, path, visit_count, device_count, last_seen_at")
      .order("visit_count", { ascending: false }),
    getVisiblePosts(),
  ]);
  // ビューを流す前（SQL 未適用）や読めなかったときは、画面に「まだデータがありません」を出す
  if (weekly.error || landings.error) return empty;

  // 週ごとの合計と、流入元ごとの合計
  const visitsByWeek = new Map<string, number>();
  const visitsBySource = new Map<AiSource, number>();
  for (const row of weekly.data ?? []) {
    if (!isAiSource(row.source)) continue;
    const period = String(row.week_start);
    const visits = asNumber(row.visit_count);
    visitsByWeek.set(period, (visitsByWeek.get(period) ?? 0) + visits);
    visitsBySource.set(row.source, (visitsBySource.get(row.source) ?? 0) + visits);
  }

  // 抜けた週を 0 で埋める（SNS の週グラフと同じく最低13週ぶん）
  const thisMonday = mondayOf(todayJst());
  const floor = addDays(thisMonday, -(MIN_SOCIAL_WEEKS - 1) * WEEK_DAYS);
  const earliest = [...visitsByWeek.keys()].reduce((min, period) => (period < min ? period : min), floor);
  const series: AiWeekPoint[] = [];
  if (visitsByWeek.size > 0) {
    for (let period = earliest; period <= thisMonday; period = addDays(period, WEEK_DAYS)) {
      series.push({ period, visits: visitsByWeek.get(period) ?? 0 });
    }
  }

  const postsBySlug = new Map<string, Post>(posts.map((post) => [post.slug, post]));
  return {
    weekly: series,
    sources: AI_SOURCES.flatMap((source) => {
      const visitCount = visitsBySource.get(source) ?? 0;
      return visitCount > 0 ? [{ source, visitCount }] : [];
    }).sort((a, b) => b.visitCount - a.visitCount),
    landings: (landings.data ?? []).flatMap((row) => {
      if (!isAiSource(row.source)) return [];
      const path = String(row.path ?? "/");
      const slug = POST_PATH.exec(path)?.[1];
      const post = slug ? postsBySlug.get(decodeSlug(slug)) : undefined;
      return [
        {
          source: row.source,
          path,
          title: post?.title ?? path,
          // 記事以外のページ（トップなど）はいつでも見られる
          status: slug ? statusOf(post) : "open",
          visitCount: asNumber(row.visit_count),
          deviceCount: asNumber(row.device_count),
          lastSeenAt: String(row.last_seen_at ?? ""),
        },
      ];
    }),
  };
}
