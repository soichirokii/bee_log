// /admin の先頭に出す「今日見ておきたいこと」を決まった条件で選ぶ。データの取得は呼び出し側（admin-stats.ts）で行う。
import { getDeadlineStatus, type DeadlineStatus } from "@/lib/deadline";
import type { Post } from "@/types/notion";

// 締切までこの日数以内なら「締切が近い」
export const TODO_CLOSING_DAYS = 3;
// この応募率（%）より低いと「応募が少ない」
export const TODO_LOW_RATE = 10;
// 締切が近くて、閲覧がこの回数より少ないと「まだ見られていない」
export const TODO_FEW_VIEWS = 10;
// 応募率だけを理由に出すのは、この回数以上見られている記事。少ない閲覧では率がぶれる
export const TODO_LOW_RATE_MIN_VIEWS = 30;
const MAX_CLOSING = 3;
const MAX_LOW_RATE = 2;

export type TodoActivity = { activityId: string; viewCount: number; applyClickCount: number };

export type AdminTodo =
  | { kind: "contact"; count: number }
  | { kind: "closing" | "low_rate"; post: Post; status: DeadlineStatus; viewCount: number; applyClickCount: number }
  | { kind: "empty_category"; categories: string[] };

type Input = {
  posts: Post[];
  // 読めなかったときは null。数字がないのに「見られていない」と出さないため
  activities: TodoActivity[] | null;
  categories: readonly string[];
  unhandledCount: number | null;
  now?: number;
};

export function pickAdminTodos({ posts, activities, categories, unhandledCount, now = Date.now() }: Input): AdminTodo[] {
  const open = posts
    .map((post) => ({ post, status: getDeadlineStatus(post.deadline, now) }))
    .filter(({ status }) => status.kind !== "closed");

  const todos: AdminTodo[] = [];
  if (unhandledCount) todos.push({ kind: "contact", count: unhandledCount });

  if (activities) {
    const statsById = new Map(activities.map((activity) => [activity.activityId, activity]));
    const rows = open.map(({ post, status }) => {
      const stats = statsById.get(post.id);
      const viewCount = stats?.viewCount ?? 0;
      const applyClickCount = stats?.applyClickCount ?? 0;
      return { post, status, viewCount, applyClickCount, rate: viewCount > 0 ? (applyClickCount / viewCount) * 100 : 0 };
    });
    type Row = (typeof rows)[number];
    const isClosing = ({ status }: Row) =>
      status.kind === "today" || (status.kind === "soon" && status.daysLeft <= TODO_CLOSING_DAYS);
    const toTodo = (kind: "closing" | "low_rate") => ({ post, status, viewCount, applyClickCount }: Row): AdminTodo => ({
      kind,
      post,
      status,
      viewCount,
      applyClickCount,
    });

    // 締切の早い順。同じ締切なら、よく見られている（直す効果が大きい）順
    todos.push(
      ...rows
        .filter((row) => isClosing(row) && (row.viewCount < TODO_FEW_VIEWS || row.rate < TODO_LOW_RATE))
        .sort((a, b) => Date.parse(a.post.deadline ?? "") - Date.parse(b.post.deadline ?? "") || b.viewCount - a.viewCount)
        .slice(0, MAX_CLOSING)
        .map(toTodo("closing")),
      ...rows
        .filter((row) => !isClosing(row) && row.viewCount >= TODO_LOW_RATE_MIN_VIEWS && row.rate < TODO_LOW_RATE)
        .sort((a, b) => a.rate - b.rate || b.viewCount - a.viewCount)
        .slice(0, MAX_LOW_RATE)
        .map(toTodo("low_rate")),
    );
  }

  const openCategories = new Set(open.map(({ post }) => post.category));
  const empty = categories.filter((category) => !openCategories.has(category));
  if (empty.length > 0) todos.push({ kind: "empty_category", categories: empty });
  return todos;
}
