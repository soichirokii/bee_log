import "server-only";

import { AI_SOURCES, type ActivityStatus, type AiSource } from "@/lib/admin-constants";
import { shiftJstDate, todayJst } from "@/lib/date";
import { getSupabase } from "@/lib/supabase";
import type { Post } from "@/types/notion";
import { asNumber, getVisiblePosts, MIN_SERIES_WEEKS, mondayOf, statusOf, WEEK_DAYS } from "./shared";
import { readAllRows } from "./read-all-rows";

// AI（ChatGPT・Perplexity など）からの流入（docs/db/ai_traffic.sql のビュー）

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
    readAllRows("ai_visits_weekly", (from, to) =>
      supabase
        .from("ai_visits_weekly")
        .select("week_start, source, visit_count")
        .order("week_start")
        .order("source")
        .range(from, to),
    ),
    readAllRows("ai_landing_stats", (from, to) =>
      supabase
        .from("ai_landing_stats")
        .select("source, path, visit_count, device_count, last_seen_at")
        .order("visit_count", { ascending: false })
        .order("source")
        .order("path")
        .range(from, to),
    ),
    getVisiblePosts(),
  ]);
  // ビューを流す前（SQL 未適用）や読めなかったときは、画面に「まだデータがありません」を出す
  if (!weekly || !landings) return empty;

  // 週ごとの合計と、流入元ごとの合計
  const visitsByWeek = new Map<string, number>();
  const visitsBySource = new Map<AiSource, number>();
  for (const row of weekly) {
    if (!isAiSource(row.source)) continue;
    const period = String(row.week_start);
    const visits = asNumber(row.visit_count);
    visitsByWeek.set(period, (visitsByWeek.get(period) ?? 0) + visits);
    visitsBySource.set(row.source, (visitsBySource.get(row.source) ?? 0) + visits);
  }

  // 抜けた週を 0 で埋める（SNS の週グラフと同じく最低13週ぶん）
  const thisMonday = mondayOf(todayJst());
  const floor = shiftJstDate(thisMonday, -(MIN_SERIES_WEEKS - 1) * WEEK_DAYS);
  const earliest = [...visitsByWeek.keys()].reduce((min, period) => (period < min ? period : min), floor);
  const series: AiWeekPoint[] = [];
  if (visitsByWeek.size > 0) {
    for (let period = earliest; period <= thisMonday; period = shiftJstDate(period, WEEK_DAYS)) {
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
    landings: landings.flatMap((row) => {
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
