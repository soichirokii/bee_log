import "server-only";

import { cache } from "react";
import { APPLY_RATE_MIN_VIEWS, DAILY_METRICS, LOW_APPLY_POOL, type ActivityStatus, type DailyMetric } from "@/lib/admin-constants";
import { shiftJstDate, todayJst } from "@/lib/date";
import { getSupabase } from "@/lib/supabase";
import type { Post } from "@/types/notion";
import { asNumber, getVisiblePosts, MIN_SERIES_DAYS, readEvents, statusOf, WEEK_DAYS } from "./shared";
import { readAllRows } from "./read-all-rows";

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

// events_daily only has rows for (day, event_type) pairs that had events, so a quiet
// day is missing entirely and a day with views but no applies lacks the apply row.
// Charting those rows directly leaves holes in the lines. Build every JST day from
// the first recorded day (or 90 days ago) through today and fill the gaps with 0.
export async function getDailySeries(): Promise<DailyPoint[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const data = await readAllRows("events_daily", (from, to) =>
    supabase
      .from("events_daily")
      .select("event_date, event_type, event_count")
      .in("event_type", [...DAILY_METRICS])
      .order("event_date")
      .order("event_type")
      .range(from, to),
  );
  if (!data?.length) return [];

  const counts = new Map<string, number>();
  for (const row of data) counts.set(`${row.event_date}|${row.event_type}`, asNumber(row.event_count));

  const today = todayJst();
  const earliest = String(data[0].event_date);
  const floor = shiftJstDate(today, -(MIN_SERIES_DAYS - 1));
  const series: DailyPoint[] = [];
  for (let date = earliest < floor ? earliest : floor; date <= today; date = shiftJstDate(date, 1)) {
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
  const currentStart = shiftJstDate(today, -(WEEK_DAYS - 1));
  const previousStart = shiftJstDate(currentStart, -WEEK_DAYS);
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

  const [data, posts] = await Promise.all([
    readAllRows("activity_stats", (from, to) =>
      supabase
        .from("activity_stats")
        .select("activity_id, slug, view_count, card_click_count, apply_click_count")
        .order("view_count", { ascending: false })
        .order("activity_id")
        .range(from, to),
    ),
    getVisiblePosts(),
  ]);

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

// activity_stats is all-time, so recent views are counted from the raw events.
export async function getRecentTopActivities(): Promise<AttentionItem[]> {
  const events = await readEvents("page_view", `${shiftJstDate(todayJst(), -(WEEK_DAYS - 1))}T00:00:00+09:00`);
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

export async function getFilterStats(): Promise<FilterStat[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const data = await readAllRows("filter_apply_stats", (from, to) =>
    supabase
      .from("filter_apply_stats")
      .select("filter_name, filter_value, apply_count")
      .order("apply_count", { ascending: false })
      .order("filter_name")
      .order("filter_value")
      .range(from, to),
  );
  return (data ?? []).map((row) => ({
    filterName: String(row.filter_name),
    filterValue: String(row.filter_value),
    applyCount: asNumber(row.apply_count),
  }));
}

export async function getHourlyHeatmap(): Promise<HeatCell[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const data = await readAllRows("events_hourly", (from, to) =>
    supabase
      .from("events_hourly")
      .select("dow, hour, event_count")
      .eq("event_type", "page_view")
      .order("dow")
      .order("hour")
      .range(from, to),
  );
  return (data ?? []).map((row) => ({
    dow: asNumber(row.dow),
    hour: asNumber(row.hour),
    count: asNumber(row.event_count),
  }));
}

export async function getTagRanking(): Promise<TagStat[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const data = await readAllRows("tag_stats", (from, to) =>
    supabase
      .from("tag_stats")
      .select("tag, view_count")
      .order("view_count", { ascending: false })
      .order("tag")
      .range(from, to),
  );
  return (data ?? []).map((row) => ({ tag: String(row.tag), viewCount: asNumber(row.view_count) }));
}
