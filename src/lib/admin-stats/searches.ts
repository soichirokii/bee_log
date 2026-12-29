import "server-only";

import type { ActivityStatus } from "@/lib/admin-constants";
import { countSearches, listSearchVisits, SEARCH_LOG_EVENTS, type SearchInsights, type SearchLogEvent, type SearchVisit } from "./count-searches";
import { getVisiblePosts, readEvents, statusOf } from "./shared";

export type { GradeSearchStat, KeywordStat, SearchInsights, SearchStep, SearchVisit } from "./count-searches";

const DAY_MS = 86_400_000;
// 保存しているのは1年ぶんなので、0 は「直近1年」
export const SEARCH_RANGE_DAYS = [30, 90, 0] as const;
const LOG_LIMIT = 100;

export type SearchLogActivity = { title: string; slug: string; status: ActivityStatus };
export type SearchLog = {
  ranges: { days: number; insights: SearchInsights }[];
  visits: SearchVisit[];
  /** visits に出てくる記事 */
  activities: Record<string, SearchLogActivity>;
};

// 探し方の集計と、1人ずつの探し方。1種類でも読めなければ null（0件と区別する）
export async function getSearchLog(): Promise<SearchLog | null> {
  const [posts, ...rows] = await Promise.all([getVisiblePosts(), ...SEARCH_LOG_EVENTS.map((type) => readEvents(type))]);
  const events: SearchLogEvent[] = [];
  for (const [index, type] of SEARCH_LOG_EVENTS.entries()) {
    const found = rows[index];
    if (!found) return null;
    for (const row of found) events.push({ ...row, type });
  }

  const now = Date.now();
  const visits = listSearchVisits(events, LOG_LIMIT);
  const postsById = new Map(posts.map((post) => [post.id, post]));
  const activities: Record<string, SearchLogActivity> = {};
  for (const step of visits.flatMap((visit) => visit.steps)) {
    if (step.kind !== "open" && step.kind !== "apply") continue;
    const post = postsById.get(step.activityId);
    activities[step.activityId] = { title: post?.title ?? "（非公開の活動）", slug: post?.slug ?? "", status: statusOf(post) };
  }
  return {
    ranges: SEARCH_RANGE_DAYS.map((days) => ({
      days,
      insights: countSearches(days === 0 ? events : events.filter((event) => Date.parse(event.created_at) >= now - days * DAY_MS)),
    })),
    visits,
    activities,
  };
}
