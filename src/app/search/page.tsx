import type { Metadata } from "next";
import { getPublishedPosts } from "@/lib/notion";
import { getPopularTags } from "@/lib/popular-tags";
import { Post } from "@/types/notion";
import SearchClient from "./SearchClient";
import { safeJsonLd } from "@/lib/json-ld";
import { SEARCH_PAGE_SIZE } from "@/lib/search-filters";
import {
  activityItemListJsonLd,
  categoryListingDescription,
  categoryListingHeading,
  categoryListingPath,
  categoryListingTitle,
  isListingCategory,
  listingPagePath,
  pageSocialMetadata,
  SEARCH_TITLE,
  searchDescription,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type Listing = { category: string | null; page: number };

// 検索結果に出す一覧（全件か、カテゴリ1つだけ）なら、カテゴリとページ番号を返す。それ以外の絞り込みは null。
// 2ページ目以降も一覧の続きとして扱う（13件目からの活動に、検索エンジンや AI がたどり着けるようにする）
function pickListing(params: Awaited<SearchParams>): Listing | null {
  const { category, page, ...rest } = params;
  if (Object.keys(rest).length > 0) return null;
  if (category !== undefined && (typeof category !== "string" || !isListingCategory(category))) return null;
  // 「page=1」「page=02」のような書き方の違いは、同じ内容の別 URL になるので一覧とみなさない
  if (page !== undefined && (typeof page !== "string" || !/^([2-9]|[1-9]\d+)$/.test(page))) return null;
  return { category: category ?? null, page: page ? Number(page) : 1 };
}

const NOINDEX: Pick<Metadata, "robots"> = { robots: { index: false, follow: true } };

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const listing = pickListing(await searchParams);
  // 取得に失敗したら null。件数なしの文にする
  const posts = await getPublishedPosts().then((found): Post[] | null => found, () => null);
  const category = listing?.category ?? null;
  const page = listing?.page ?? 1;
  const pageLabel = page > 1 ? `（${page}ページ目）` : "";

  if (category) {
    const listed = (posts ?? []).filter((p) => p.category === category);
    const title = `${categoryListingTitle(category)}${pageLabel}`;
    const description = categoryListingDescription(category);
    const path = listingPagePath(categoryListingPath(category), page);
    return {
      title,
      description,
      alternates: { canonical: path },
      // 共有したときにトップの URL・説明文にならないよう、一覧の URL と説明文を出す
      ...pageSocialMetadata(path, `${title} | BEE log`, description),
      // 募集中の活動が0件の一覧（範囲外のページも）は中身のないページになるので、件数が戻るまで検索結果に出さない
      ...(listed.length <= (page - 1) * SEARCH_PAGE_SIZE ? NOINDEX : {}),
    };
  }

  const title = `${SEARCH_TITLE}${pageLabel}`;
  const description = searchDescription(posts ? posts.length : null);
  const path = listingPagePath("/search", page);
  const isOutOfRange = page > 1 && (posts?.length ?? 0) <= (page - 1) * SEARCH_PAGE_SIZE;
  return {
    // layout の template（%s | BEE log）で BEE log が重ならないよう absolute にする
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    ...pageSocialMetadata(path, title, description),
    // キーワードや複数条件の組み合わせは無数にできるので、リンクはたどらせつつ検索結果には出さない
    ...(!listing || isOutOfRange ? NOINDEX : {}),
  };
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const listing = pickListing(await searchParams);
  // 取得失敗はエラー境界で再試行する。実際の検索0件と区別する。
  const posts = await getPublishedPosts();
  const popularTags = await getPopularTags();
  // 一覧の構造化データは全件分を1ページ目にだけ出す。ほかの絞り込みや続きのページは画面と一致しないので出さない
  const category = listing?.category ?? null;
  const listed = category ? posts.filter((p) => p.category === category) : posts;
  return (
    <>
      {listing?.page === 1 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(activityItemListJsonLd(listed, categoryListingHeading(category))) }}
        />
      )}
      {/* loading.tsx や <Suspense> で包まない。包むと React 19 が一覧を HTML の末尾の hidden な場所へ回し、
          JS で差し替えるまで出さない（JS なしでは出ないまま）。このページは毎回サーバーで組み立てる（force-dynamic）ので、
          useSearchParams はサーバーでも今の URL の値を返し、Suspense がなくても止まらない */}
      <SearchClient posts={posts} popularTags={popularTags} />
    </>
  );
}
