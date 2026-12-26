import type { Metadata } from "next";
import { getPublishedPosts } from "@/lib/notion";
import { getPopularTags } from "@/lib/popular-tags";
import TopPageClient from "./TopPageClient";
import { safeJsonLd } from "@/lib/json-ld";
import { activityItemListJsonLd } from "@/lib/seo";

// ISR: 30分ごとに再生成しCDNからHTMLを配信（データ側の REVALIDATE と同じ。lib/notion.ts を参照）
export const revalidate = 1800;

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default async function Home() {
  const [posts, popularTags] = await Promise.all([
    getPublishedPosts(),
    getPopularTags(),
  ]);

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(activityItemListJsonLd(posts, "募集中の課外活動")) }}
      />
      <p className="sr-only">
        BEE logは、10代向けにコンテスト、インターン、留学、探究活動、イベントなどの挑戦機会を紹介するメディアです。
      </p>

      {/* Suspense で包まない。React 19 は 12.8KB を超える境界の中身を末尾へ回し、
          JS で差し替えるまで fallback を見せる（JS なしでは本文が出ず、LCP も遅れる） */}
      <TopPageClient posts={posts} popularTags={popularTags} />
    </main>
  );
}
