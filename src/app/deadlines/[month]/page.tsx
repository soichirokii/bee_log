import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import ActivitiesByDeadline from "@/app/components/ActivitiesByDeadline";
import ArrowCapsule from "@/app/components/ArrowCapsule";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import { DeadlineMonthPills, DeadlineMonthTiles } from "@/app/components/DeadlineMonthLinks";
import Footer from "@/app/components/Footer";
import Navbar from "@/app/components/Navbar";
import { formatDeadlineWithYear } from "@/lib/date";
import { getDeadlineStatus } from "@/lib/deadline";
import {
  DEADLINES_LABEL,
  DEADLINES_PATH,
  deadlineMonthPath,
  fullMonthLabel,
  isMonth,
  monthHeadingParts,
  monthIntro,
  monthTitle,
  openDeadlineMonths,
  postsInMonth,
} from "@/lib/deadline-months";
import { safeJsonLd } from "@/lib/json-ld";
import { getAllPublishedPosts, getArchivedPosts, getPublishedPosts } from "@/lib/notion";
import { activityItemListJsonLd, pageSocialMetadata } from "@/lib/seo";
import type { Post } from "@/types/notion";

// ISR：データ側の REVALIDATE と同じ30分（lib/notion.ts を参照）
export const revalidate = 1800;

export async function generateStaticParams(): Promise<{ month: string }[]> {
  return openDeadlineMonths(await getPublishedPosts()).map(({ month }) => ({ month }));
}

/** その月の活動。closed は受付が終わったもの（毎年開催で公開中の記事と、締切後に自動で非公開になった記事） */
const getMonth = cache(async (month: string): Promise<{ open: Post[]; closed: Post[] }> => {
  if (!isMonth(month)) return { open: [], closed: [] };
  const [openPosts, published, archived] = await Promise.all([getPublishedPosts(), getAllPublishedPosts(), getArchivedPosts()]);
  // 次の年度の記事が公開済みの記事は転送されるので載せない（sitemap と同じ）
  const publishedIds = new Set(published.map((post) => post.id));
  const closed = [...published, ...archived]
    .filter((post) => getDeadlineStatus(post.deadline).kind === "closed")
    .filter((post) => !(post.nextPostId && publishedIds.has(post.nextPostId)));
  return {
    open: postsInMonth(openPosts, month),
    closed: postsInMonth(closed, month).sort((a, b) => Date.parse(a.deadline ?? "") - Date.parse(b.deadline ?? "")),
  };
});

type Params = { params: Promise<{ month: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { month } = await params;
  const { open, closed } = await getMonth(month);
  if (open.length + closed.length === 0) notFound();
  const title = monthTitle(month);
  const description = open.length > 0
    ? `${monthIntro(month, open)}対象学年・形式・参加費もひと目でわかります。`
    : monthIntro(month, open);
  const path = deadlineMonthPath(month);
  return {
    title,
    description,
    alternates: { canonical: path },
    ...pageSocialMetadata(path, `${title} | BEE log`, description),
    // 募集中の活動がない月（過ぎた月も）は、来た人を案内するために残し、検索結果には出さない
    ...(open.length === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function DeadlineMonthPage({ params }: Params) {
  const { month } = await params;
  const { open, closed } = await getMonth(month);
  if (open.length + closed.length === 0) notFound();

  const months = openDeadlineMonths(await getPublishedPosts());
  const otherMonths = months.filter((item) => item.month !== month);
  const heading = monthHeadingParts(month);
  const intro = (
    <>
      <h1 className="text-2xl font-black leading-snug text-navy md:text-4xl md:leading-snug">
        {heading.map((part) => <span key={part} className="inline-block">{part}</span>)}
      </h1>
      <p className="mb-5 mt-3 max-w-2xl text-sm leading-relaxed text-navy-sub md:text-base md:leading-relaxed">{monthIntro(month, open)}</p>
      {months.length > 0 && (
        <nav aria-label="締切の月">
          <DeadlineMonthPills months={months} current={month} />
        </nav>
      )}
    </>
  );

  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      {open.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(activityItemListJsonLd(open, heading.join(""))) }}
        />
      )}
      <Navbar currentPath={deadlineMonthPath(month)} />
      <Breadcrumbs items={[{ label: DEADLINES_LABEL, path: DEADLINES_PATH }, { label: fullMonthLabel(month), path: deadlineMonthPath(month) }]} />

      {open.length > 0 ? (
        <ActivitiesByDeadline key={month} posts={open} subject={`${fullMonthLabel(month)}の活動`} source="deadline_month" intro={intro} />
      ) : (
        <main className="px-[5vw] py-6 md:px-16 md:py-8">
          {intro}
          <Link href="/search" className="mt-6 inline-flex min-h-11 items-center gap-4 rounded-full font-bold text-navy">
            いま募集中の活動を見る
            <ArrowCapsule direction="right" />
          </Link>
        </main>
      )}

      {closed.length > 0 && (
        <section aria-labelledby="closed-heading" className="border-t border-line px-[5vw] py-8 md:px-16">
          <h2 id="closed-heading" className="mb-3 text-lg font-black text-navy">受付が終わった活動</h2>
          <ul className="text-sm text-navy-sub">
            {closed.map((post) => (
              <li key={post.id} className="flex flex-col border-t border-line py-3 md:flex-row md:gap-6">
                <span className="shrink-0 md:w-56">{post.deadline && formatDeadlineWithYear(post.deadline)}締切</span>
                <Link href={`/posts/${post.slug}`} className="text-link self-start font-medium underline underline-offset-4">{post.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {otherMonths.length > 0 && (
        <section aria-labelledby="other-months-heading" className="border-t border-line px-[5vw] py-10 md:px-16">
          <h2 id="other-months-heading" className="mb-4 text-lg font-black text-navy md:text-2xl">ほかの月の締切も見る</h2>
          <DeadlineMonthTiles months={otherMonths} />
        </section>
      )}
      <Footer />
    </div>
  );
}
