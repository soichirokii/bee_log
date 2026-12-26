import "server-only";

import type { ActivityStatus } from "@/lib/admin-constants";
import { shiftJstDate, todayJst } from "@/lib/date";
import { LINE_PLACEMENTS, type LinePlacement } from "@/lib/line-placements";
import type { Post } from "@/types/notion";
import { getVisiblePosts, readEvents, statusOf, WEEK_DAYS } from "./shared";

const DAY_MS = 86_400_000;

export type LinePlacementStat = { placement: LinePlacement; current: number; previous: number; total: number };
export type LineActivityStat = { activityId: string; title: string; slug: string; status: ActivityStatus; clickCount: number };
export type LineClicks = { placements: LinePlacementStat[]; activities: LineActivityStat[] };

const isLinePlacement = (value: unknown): value is LinePlacement =>
  typeof value === "string" && (LINE_PLACEMENTS as readonly string[]).includes(value);

// LINE の友だち追加ボタンが押された回数。置き場所ごとと、記事ごと。読めなければ null（0回と区別する）
export async function getLineClicks(): Promise<LineClicks | null> {
  const [events, posts] = await Promise.all([readEvents("line_click"), getVisiblePosts()]);
  if (!events) return null;

  const currentStart = Date.parse(`${shiftJstDate(todayJst(), -(WEEK_DAYS - 1))}T00:00:00+09:00`);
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
