import "server-only";

import { SOCIAL_SOURCES, type ActivityStatus, type SocialSource } from "@/lib/admin-constants";
import { shiftJstDate, todayJst } from "@/lib/date";
import { getSupabase } from "@/lib/supabase";
import type { Post } from "@/types/notion";
import { asNumber, getVisiblePosts, MIN_SERIES_DAYS, MIN_SERIES_WEEKS, mondayOf, statusOf, WEEK_DAYS } from "./shared";
import { readAllRows } from "./read-all-rows";

// X と Instagram からの流入（docs/db/social_traffic.sql のビュー）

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
  for (let period = earliest; period <= today; period = shiftJstDate(period, step)) {
    series.push(byPeriod.get(period) ?? emptySocialPoint(period));
  }
  return series;
}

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
    readAllRows("social_visits_daily", (from, to) =>
      supabase
        .from("social_visits_daily")
        .select("visit_date, source, visit_count, device_count")
        .order("visit_date")
        .order("source")
        .range(from, to),
    ),
    readAllRows("social_visits_weekly", (from, to) =>
      supabase
        .from("social_visits_weekly")
        .select("week_start, source, visit_count, device_count")
        .order("week_start")
        .order("source")
        .range(from, to),
    ),
    readAllRows("social_campaign_stats", (from, to) =>
      supabase
        .from("social_campaign_stats")
        .select("source, campaign, visit_count, device_count, page_view_count, activity_count, apply_click_count")
        .order("visit_count", { ascending: false })
        .order("source")
        .order("campaign")
        .range(from, to),
    ),
    readAllRows("social_content_stats", (from, to) =>
      supabase
        .from("social_content_stats")
        .select("source, campaign, content, visit_count, device_count, page_view_count, activity_count, apply_click_count, last_seen_at")
        .order("last_seen_at", { ascending: false })
        .order("source")
        .order("campaign")
        .order("content")
        .range(from, to),
    ),
    readAllRows("social_content_activities", (from, to) =>
      supabase
        .from("social_content_activities")
        .select("source, campaign, content, activity_id, page_view_count, device_count, apply_click_count")
        .order("page_view_count", { ascending: false })
        .order("source")
        .order("campaign")
        .order("content")
        .order("activity_id")
        .range(from, to),
    ),
    getVisiblePosts(),
  ]);
  // ビューを流す前（SQL 未適用）や読めなかったときは、画面に「まだデータがありません」を出す
  if (!daily || !weekly || !campaigns || !contents || !contentActivities) return empty;

  const today = todayJst();
  const toPeriodRows = (rows: Record<string, unknown>[], periodKey: string): SocialPeriodRow[] =>
    rows.flatMap((row) =>
      isSocialSource(row.source)
        ? [{ period: String(row[periodKey]), source: row.source, visits: asNumber(row.visit_count), devices: asNumber(row.device_count) }]
        : [],
    );
  const dailyRows = toPeriodRows(daily, "visit_date");
  const weeklyRows = toPeriodRows(weekly, "week_start");
  const thisMonday = mondayOf(today);

  const postsById = new Map<string, Post>(posts.map((post) => [post.id, post]));
  const activitiesByContent = new Map<string, SocialContentActivity[]>();
  for (const row of contentActivities) {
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
    daily: dailyRows.length ? fillSocialSeries(dailyRows, shiftJstDate(today, -(MIN_SERIES_DAYS - 1)), today, 1) : [],
    weekly: weeklyRows.length
      ? fillSocialSeries(weeklyRows, shiftJstDate(thisMonday, -(MIN_SERIES_WEEKS - 1) * WEEK_DAYS), thisMonday, WEEK_DAYS)
      : [],
    campaigns: campaigns.flatMap((row) =>
      isSocialSource(row.source) ? [{ source: row.source, campaign: String(row.campaign ?? ""), ...countsOf(row) }] : [],
    ),
    contents: contents.flatMap((row) => {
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
