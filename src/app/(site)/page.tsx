import { Suspense } from "react";
import type { Metadata } from "next";
import { getPublishedPosts, getPopularTags } from "@/lib/notion";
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

      <Suspense fallback={<div className="min-h-screen bg-[#FFFFF0]" />}>
        <TopPageClient posts={posts} popularTags={popularTags} />
      </Suspense>
    </main>
  );
}
