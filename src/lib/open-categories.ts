import type { Post } from "@/types/notion";
import { CATEGORY_NAMES } from "@/constants/categories";

/** 募集中の活動があるカテゴリ。押しても0件になるカテゴリを出さないために使う。posts には募集中の活動を渡す。
 *  URL などで選択中のカテゴリは、0件でも外せるように残す */
export function openCategoryNames(posts: Pick<Post, "category">[], selected: string[] = []): string[] {
  return CATEGORY_NAMES.filter((name) => selected.includes(name) || posts.some((post) => post.category === name));
}
