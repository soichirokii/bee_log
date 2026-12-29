import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ActivitiesByDeadline from "@/app/components/ActivitiesByDeadline";
import ArrowCapsule from "@/app/components/ArrowCapsule";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import SiteFooter from "@/app/components/SiteFooter";
import Navbar from "@/app/components/Navbar";
import { CARD_MOTION_CLASS } from "@/constants/buttons";
import { safeJsonLd } from "@/lib/json-ld";
import { getPublishedPosts } from "@/lib/notion";
import { activityItemListJsonLd, pageSocialMetadata } from "@/lib/seo";
import { findTopic, postsInTopic, topicCountText, topicPath, TOPICS } from "@/lib/topics";

// ISR：データ側の REVALIDATE と同じ30分（lib/notion.ts を参照）
export const revalidate = 1800;
export const dynamicParams = false;

export function generateStaticParams(): { topic: string }[] {
  return TOPICS.map(({ slug }) => ({ topic: slug }));
}

type Params = { params: Promise<{ topic: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const topic = findTopic((await params).topic);
  if (!topic) notFound();
  const posts = postsInTopic(await getPublishedPosts(), topic);
  const path = topicPath(topic);
  return {
    title: topic.title,
    description: topic.description,
    alternates: { canonical: path },
    ...pageSocialMetadata(path, `${topic.title} | BEE log`, topic.description),
    // 募集中の活動がない間は、検索結果に出さない
    ...(posts.length === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function TopicPage({ params }: Params) {
  const topic = findTopic((await params).topic);
  if (!topic) notFound();

  const openPosts = await getPublishedPosts();
  const posts = postsInTopic(openPosts, topic);
  const otherTopics = TOPICS
    .filter((item) => item !== topic)
    .map((item) => ({ item, count: postsInTopic(openPosts, item).length }))
    .filter(({ count }) => count > 0);
  const intro = (
    <>
      <h1 className="text-2xl font-black leading-snug text-navy md:text-4xl md:leading-snug">
        {topic.heading.map((part) => <span key={part} className="inline-block">{part}</span>)}
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-navy md:text-base md:leading-relaxed">
        {topic.intro}
        {topicCountText(posts)}
      </p>
    </>
  );

  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      {posts.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(activityItemListJsonLd(posts, topic.heading.join(""))) }}
        />
      )}
      <Navbar currentPath={topicPath(topic)} />
      <Breadcrumbs items={[{ label: topic.label, path: topicPath(topic) }]} />

      {posts.length > 0 ? (
        <ActivitiesByDeadline key={topic.slug} posts={posts} subject="活動" source="topic" hideGradeFilter={topic.hideGradeFilter} intro={intro} />
      ) : (
        <main className="px-[5vw] py-6 md:px-16 md:py-8">
          {intro}
          <Link href="/search" className="mt-6 inline-flex min-h-11 items-center gap-4 rounded-full font-bold text-navy">
            いま募集中の活動を見る
            <ArrowCapsule direction="right" />
          </Link>
        </main>
      )}

      {otherTopics.length > 0 && (
        <section aria-labelledby="other-topics-heading" className="border-t border-line px-[5vw] py-10 md:px-16">
          <h2 id="other-topics-heading" className="mb-4 text-lg font-black text-navy md:text-2xl">ほかのまとめも見る</h2>
          <ul className="grid gap-4 md:grid-cols-2">
            {otherTopics.map(({ item, count }) => (
              <li key={item.slug}>
                <Link href={topicPath(item)} className={`flex h-full items-center justify-between gap-4 rounded-card border border-line bg-surface p-4 text-navy ${CARD_MOTION_CLASS}`}>
                  <span>
                    <span className="block font-black md:text-lg">{item.label}</span>
                    <span className="text-sm">{count}件</span>
                  </span>
                  <ArrowCapsule direction="right" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <SiteFooter />
    </div>
  );
}
