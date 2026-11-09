import type { Metadata } from "next";
import { getPublishedPosts } from "@/lib/notion";
import { Post } from "@/types/notion";
import SearchClient from "./SearchClient";
import { Suspense } from "react";
import { safeJsonLd } from "@/lib/json-ld";
import {
  activityItemListJsonLd,
  categoryListingDescription,
  categoryListingHeading,
  categoryListingPath,
  isListingCategory,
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

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await searchParams;
  const category = pickListingCategory(params);
  if (category) {
    // 募集中の活動が0件の一覧は中身のないページになるので、件数が戻るまで検索結果に出さない
    const posts = await getPublishedPosts().catch((): Post[] => []);
    const isEmpty = !posts.some((p) => p.category === category);
    return {
      title: `10代向け${categoryListingHeading(category)}`,
      description: categoryListingDescription(category),
      alternates: { canonical: categoryListingPath(category) },
      ...(isEmpty ? { robots: { index: false, follow: true } } : {}),
    };
  }
  return {
    title: { absolute: "課外活動を探す｜中学生・高校生向けのコンテスト・イベントを検索｜BEE log" },
    description:
      "コンテスト、インターン、留学、イベントなど、10代向けの課外活動をカテゴリ・締切・対象学年から探せます。今応募できる活動だけを載せています。",
    alternates: { canonical: "/search" },
    // キーワードや複数条件の組み合わせは無数にできるので、リンクはたどらせつつ検索結果には出さない
    ...(Object.keys(params).length > 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const category = pickListingCategory(params);
  let posts: Post[] = [];
  try {
    posts = await getPublishedPosts();
  } catch (e) {
    console.error(e);
  }
  // 一覧の構造化データは、検索結果に出す「全件」と「カテゴリ1つ」のときだけ。ほかの絞り込みは画面と一致しないので出さない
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
        <SearchClient posts={posts} />
      </Suspense>
    </>
  );
}
