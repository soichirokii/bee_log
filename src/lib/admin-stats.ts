import "server-only";

import { cache } from "react";
import { APPLY_RATE_MIN_VIEWS, DAILY_METRICS, LOW_APPLY_POOL, type DailyMetric } from "@/lib/admin-constants";
import { getAllPublishedPosts } from "@/lib/notion";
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
  isPublished: boolean;
  viewCount: number;
  applyRate?: number;
};

export type ActivityStat = {
  activityId: string;
  title: string;
  slug: string;
  category: string;
  isPublished: boolean;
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

const getActivityStats = cache(async (): Promise<ActivityStat[]> => {
  const supabase = getSupabase();
  if (!supabase) return [];

  const [{ data, error }, posts] = await Promise.all([
    supabase
      .from("activity_stats")
      .select("activity_id, slug, view_count, card_click_count, apply_click_count")
      .order("view_count", { ascending: false }),
    getAllPublishedPosts(),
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
      isPublished: Boolean(post),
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
export async function getLowApplyActivities(): Promise<AttentionItem[]> {
  const rates = await getApplyRates();
  return [...rates]
    .sort((a, b) => b.viewCount - a.viewCount)
    .slice(0, LOW_APPLY_POOL)
    .sort((a, b) => a.applyRate - b.applyRate || b.viewCount - a.viewCount)
    .slice(0, ATTENTION_COUNT)
    .map(({ activityId, title, slug, isPublished, viewCount, applyRate }) => ({
      activityId,
      title,
      slug,
      isPublished,
      viewCount,
      applyRate,
    }));
}

const EVENTS_PAGE_SIZE = 1000; // PostgREST's default max rows per request
const EVENTS_MAX_PAGES = 50;

// activity_stats is all-time, so recent views are counted from the raw events.
export async function getRecentTopActivities(): Promise<AttentionItem[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const since = `${addDays(todayJst(), -(WEEK_DAYS - 1))}T00:00:00+09:00`;

  const counts = new Map<string, number>();
  for (let page = 0; page < EVENTS_MAX_PAGES; page++) {
    const from = page * EVENTS_PAGE_SIZE;
    const { data, error } = await supabase
      .from("events")
      .select("activity_id")
      .eq("event_type", "page_view")
      .not("activity_id", "is", null)
      .gte("created_at", since)
      .order("id")
      .range(from, from + EVENTS_PAGE_SIZE - 1);
    if (error) return [];
    for (const row of data ?? []) {
      const id = String(row.activity_id);
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    if ((data?.length ?? 0) < EVENTS_PAGE_SIZE) break;
  }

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
        isPublished: activity?.isPublished ?? false,
        viewCount,
      };
    });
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

// Notion で「公開」チェックが付いた活動の総数（締切経過分も含む）。
// getAllPublishedPosts は React cache 済みで、活動ランキング側の呼び出しと重複しない。
export async function getPublishedCount(): Promise<number> {
  const posts = await getAllPublishedPosts();
  return posts.length;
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
