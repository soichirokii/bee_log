import { compareByDeadline, getDeadlineStatus } from "@/lib/deadline";
import type { Post } from "@/types/notion";

// 記事ページの下に並べる活動を選ぶ

// カテゴリ/タグ一致でスコア付けし、一致が count に満たない場合は新着記事で補完する。
// これにより孤立記事でも必ず他記事への内部リンクが張られ、クロール導線が途切れない（SEO）。
export function getRelatedPosts(allPosts: Post[], current: Post, count = 3): Post[] {
  const others = allPosts.filter((p) => p.id !== current.id);

  const scored = others
    .map((p) => {
      let score = 0;
      if (p.category && p.category === current.category) score += 10;
      current.tags.forEach((tag) => { if (p.tags.includes(tag)) score += 1; });
      return { post: p, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ post }) => post);

  if (scored.length >= count) return scored.slice(0, count);

  // 不足分を新着（updatedAt降順）で補完。既に選ばれた記事は除外する。
  const picked = new Set(scored.map((p) => p.id));
  const fallback = others
    .filter((p) => !picked.has(p.id))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return [...scored, ...fallback].slice(0, count);
}

// 締切が近い活動（カテゴリを問わず、締切前のものを締切順に）。関連する活動と重ならないようにし、
// 記事から記事への入口を増やす。締切日のない活動は「近い」とは言えないので入れない
export function getDeadlineSoonPosts(allPosts: Post[], excludeIds: Set<string>, count = 3): Post[] {
  return allPosts
    .filter((p) => !excludeIds.has(p.id) && p.deadline && getDeadlineStatus(p.deadline).kind !== "closed")
    .sort(compareByDeadline)
    .slice(0, count);
}
