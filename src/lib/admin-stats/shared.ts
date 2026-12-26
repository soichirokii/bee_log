import "server-only";

import { cache } from "react";
import type { ActivityStatus } from "@/lib/admin-constants";
import { shiftJstDate } from "@/lib/date";
import { getDeadlineStatus } from "@/lib/deadline";
import { getAllPublishedPosts, getArchivedPosts } from "@/lib/notion";
import { getSupabase } from "@/lib/supabase";
import type { Post } from "@/types/notion";

// /admin の集計で共通に使う部品

export const asNumber = (value: unknown) => Number(value ?? 0);

export const WEEK_DAYS = 7;
// Always show at least the longest fixed range (90 days) even when tracking is newer.
export const MIN_SERIES_DAYS = 90;
// 週ごとの集計は最低13週ぶん出す
export const MIN_SERIES_WEEKS = 13;

// 日本時間の今日を含む週の月曜日
export const mondayOf = (date: string) => shiftJstDate(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));

// ページが見られる記事。公開中の記事と、締切後に非公開になって「募集終了」で残っている記事
export const getVisiblePosts = cache(async (): Promise<Post[]> => {
  const [published, archived] = await Promise.all([
    getAllPublishedPosts(),
    // 残している記事は題名と状態を出すためだけに使う。読めなくても管理画面は止めない
    getArchivedPosts().catch((): Post[] => []),
  ]);
  return [...published, ...archived];
});

export const statusOf = (post: Post | undefined): ActivityStatus => {
  if (!post) return "private";
  return getDeadlineStatus(post.deadline).kind === "closed" ? "closed" : "open";
};

const EVENTS_PAGE_SIZE = 1000; // PostgREST's default max rows per request
const EVENTS_MAX_PAGES = 50;

type EventRow = { activity_id: string | null; metadata: Record<string, unknown> | null; created_at: string };

// 1種類の記録を、since 以降ぶんすべて読む（since なしは保存している1年ぶん）。読めなければ null
export async function readEvents(eventType: string, since?: string): Promise<EventRow[] | null> {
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
