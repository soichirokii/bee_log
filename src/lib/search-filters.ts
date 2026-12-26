import type { Post } from "@/types/notion";
import { compareByDeadline } from "@/lib/deadline";
import { deadlineMonthOf, isMonth } from "@/lib/deadline-months";
import { isFree } from "@/lib/fee";
import { matchesFormat, normalizeFormat } from "@/constants/categories";

/** 探すページの1ページに並べる件数 */
export const SEARCH_PAGE_SIZE = 12;

export type SearchFilters = {
  keyword: string;
  categories: string[];
  grades: string[];
  formats: string[];
  freeOnly: boolean;
  /** 締切の月（"2027-01"）。指定なしは空文字 */
  month: string;
  tag: string;
  page: number;
};

/** 何も絞り込んでいない状態 */
export const EMPTY_SEARCH_FILTERS: SearchFilters = {
  keyword: "",
  categories: [],
  grades: [],
  formats: [],
  freeOnly: false,
  month: "",
  tag: "",
  page: 1,
};

export function readSearchFilters(params: Pick<URLSearchParams, "get">): SearchFilters {
  const page = Number(params.get("page"));
  const month = params.get("month") ?? "";
  return {
    keyword: params.get("q") ?? "",
    categories: params.get("category")?.split(",").filter(Boolean) ?? [],
    grades: params.get("grade")?.split(",").filter(Boolean) ?? [],
    formats: params.get("format") ? [normalizeFormat(params.get("format")!)] : [],
    freeOnly: params.get("free") === "1",
    month: isMonth(month) ? month : "",
    tag: params.get("tag") ?? "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function buildSearchUrl(input: string | Partial<SearchFilters>): string {
  const filters = typeof input === "string" ? { keyword: input } : input;
  const params = new URLSearchParams();
  if (filters.keyword?.trim()) params.set("q", filters.keyword.trim());
  if (filters.categories?.length) params.set("category", filters.categories.join(","));
  if (filters.grades?.length) params.set("grade", filters.grades.join(","));
  if (filters.formats?.length) params.set("format", filters.formats[0]);
  if (filters.freeOnly) params.set("free", "1");
  if (filters.month) params.set("month", filters.month);
  if (filters.tag) params.set("tag", filters.tag);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  return params.size ? `/search?${params}` : "/search";
}

function matchesFilters(post: Post, filters: SearchFilters): boolean {
  const keyword = filters.keyword.trim().toLowerCase();
  return (!keyword || [post.title, post.summary, post.organizer, ...post.tags].some((value) => value.toLowerCase().includes(keyword)))
    && (!filters.categories.length || filters.categories.includes(post.category))
    && (!filters.grades.length || filters.grades.some((grade) => post.targetGrade.includes(grade)))
    && (!filters.formats.length || filters.formats.some((format) => matchesFormat(format, post.format)))
    && (!filters.freeOnly || isFree(post.fee))
    && (!filters.month || deadlineMonthOf(post) === filters.month)
    && (!filters.tag || post.tags.includes(filters.tag));
}

export function filterPosts(posts: Post[], filters: SearchFilters): Post[] {
  return posts.filter((post) => matchesFilters(post, filters)).sort(compareByDeadline);
}

/** 画面に出すページ番号。URL のページは URL の検索語での番号なので、入力中で検索語が変わっていれば1ページ目にする。
 *  最後のページより大きい番号（件数が減ったあとの古いリンクなど）は、最後のページにする */
export function pageToShow(urlFilters: SearchFilters, keyword: string, totalPages: number): number {
  if (keyword.trim() !== urlFilters.keyword.trim()) return 1;
  return Math.min(urlFilters.page, Math.max(1, totalPages));
}

export function countFilteredPosts(posts: Post[], filters: SearchFilters): number {
  return posts.filter((post) => matchesFilters(post, filters)).length;
}
