import type { Metadata } from "next";
import { getPublishedPosts, getPopularTags } from "@/lib/notion";
import { Post } from "@/types/notion";
import SearchClient from "./SearchClient";
import { Suspense } from "react";
import { safeJsonLd } from "@/lib/json-ld";
import {
  activityItemListJsonLd,
  categoryListingDescription,
  categoryListingHeading,
  categoryListingPath,
  categoryListingTitle,
  isListingCategory,
  SEARCH_TITLE,
  searchDescription,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// カテゴリ1つだけの絞り込みなら、そのカテゴリ名を返す（検索結果に出す一覧）。それ以外は null
function pickListingCategory(params: Awaited<SearchParams>): string | null {
  const keys = Object.keys(params);
  const category = params.category;
  if (keys.length !== 1 || typeof category !== "string") return null;
  return isListingCategory(category) ? category : null;
}

// openGraph・twitter は layout の設定を丸ごと置き換えるので、画像なども書く
function socialMetadata(url: string, title: string, description: string): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      url,
      siteName: "BEE log",
      locale: "ja_JP",
      title,
      description,
      images: [{ url: "/ogp.png", width: 1200, height: 630, alt: "BEE log" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/ogp.png"],
    },
  };
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await searchParams;
  const category = pickListingCategory(params);
  if (category) {
    // 募集中の活動が0件の一覧は中身のないページになるので、件数が戻るまで検索結果に出さない
    const posts = await getPublishedPosts().catch((): Post[] => []);
    const isEmpty = !posts.some((p) => p.category === category);
    const title = categoryListingTitle(category);
    const description = categoryListingDescription(category);
    const path = categoryListingPath(category);
    return {
      title,
      description,
      alternates: { canonical: path },
      // 共有したときにトップの URL・説明文にならないよう、一覧の URL と説明文を出す
      ...socialMetadata(path, `${title} | BEE log`, description),
      ...(isEmpty ? { robots: { index: false, follow: true } } : {}),
    };
  }
  // 件数は「いま応募できる活動」の数。取得に失敗したら件数なしの文にする
  const openCount = await getPublishedPosts().then((posts) => posts.length, () => null);
  const description = searchDescription(openCount);
  return {
    // layout の template（%s | BEE log）で BEE log が重ならないよう absolute にする
    title: { absolute: SEARCH_TITLE },
    description,
    alternates: { canonical: "/search" },
    ...socialMetadata("/search", SEARCH_TITLE, description),
    // キーワードや複数条件の組み合わせは無数にできるので、リンクはたどらせつつ検索結果には出さない
    ...(Object.keys(params).length > 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const category = pickListingCategory(params);
  // 取得失敗はエラー境界で再試行する。実際の検索0件と区別する。
  const posts = await getPublishedPosts();
  // 一覧の構造化データは、検索結果に出す「全件」と「カテゴリ1つ」のときだけ。ほかの絞り込みは画面と一致しないので出さない
  const popularTags = await getPopularTags().catch((): string[] => []);
  const isListing = category !== null || Object.keys(params).length === 0;
  const listed = category ? posts.filter((p) => p.category === category) : posts;
  return (
    <>
      {isListing && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(activityItemListJsonLd(listed, categoryListingHeading(category))) }}
        />
      )}
      <Suspense fallback={<div>読み込み中...</div>}>
        <SearchClient posts={posts} popularTags={popularTags} />
      </Suspense>
    </>
  );
}
