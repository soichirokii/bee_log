import { unstable_cache } from "next/cache";
import { getPublishedPosts } from "@/lib/notion";
import { getSupabase } from "@/lib/supabase";
import type { Post } from "@/types/notion";

// トップと探すページに並べる「人気のタグ」

const POPULAR_TAG_COUNT = 5;
// tag_stats は /api/track 経由で誰でも数を増やせるうえ、募集が終わった活動だけのタグも残っている。
// 募集中の活動にあるタグだけに絞るので、多めに取っておく
const TRACKED_TAG_CANDIDATES = 50;

// よく見られたタグ（多い順）。順位はゆっくりしか変わらないので6時間保存する
const readTrackedTags = unstable_cache(
  async (): Promise<string[]> => {
    const supabase = getSupabase();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("tag_stats")
      .select("tag")
      .order("view_count", { ascending: false })
      .limit(TRACKED_TAG_CANDIDATES);
    if (error) throw error;
    return (data ?? []).map(({ tag }) => String(tag));
  },
  ["tracked-popular-tags-v3"],
  { revalidate: 21600 },
);

/** 募集中の活動にあるタグだけを、よく見られた順に返す（押しても0件になるタグを出さない）。
 *  足りない分は、付いている活動が多いタグで埋める */
export function pickPopularTags(openPosts: Pick<Post, "tags">[], trackedTags: string[], limit: number): string[] {
  const counts = new Map<string, number>();
  for (const tag of openPosts.flatMap((post) => post.tags)) if (tag) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  const tracked = trackedTags.filter((tag) => counts.has(tag));
  const frequent = [...counts].sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
  return [...new Set([...tracked, ...frequent])].slice(0, limit);
}

export async function getPopularTags(): Promise<string[]> {
  const [openPosts, trackedTags] = await Promise.all([
    getPublishedPosts(),
    // 閲覧数を読めなくても、付いている活動の多さで選べる
    readTrackedTags().catch((): string[] => []),
  ]);
  return pickPopularTags(openPosts, trackedTags, POPULAR_TAG_COUNT);
}
