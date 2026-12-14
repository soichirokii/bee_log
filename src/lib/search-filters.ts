import type { Post } from "@/types/notion";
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
  tag: string;
  page: number;
};

export function readSearchFilters(params: Pick<URLSearchParams, "get">): SearchFilters {
  const page = Number(params.get("page"));
  return {
    keyword: params.get("q") ?? "",
    categories: params.get("category")?.split(",").filter(Boolean) ?? [],
    grades: params.get("grade")?.split(",").filter(Boolean) ?? [],
    formats: params.get("format") ? [normalizeFormat(params.get("format")!)] : [],
    freeOnly: params.get("free") === "1",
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
    && (!filters.tag || post.tags.includes(filters.tag));
}

export function filterPosts(posts: Post[], filters: SearchFilters): Post[] {
  return posts.filter((post) => matchesFilters(post, filters)).sort((a, b) => {
    if (!a.deadline && !b.deadline) return 0;
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
  });
}

export function countFilteredPosts(posts: Post[], filters: SearchFilters): number {
  return posts.filter((post) => matchesFilters(post, filters)).length;
}
