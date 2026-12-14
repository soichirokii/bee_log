import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumbs from "@/app/components/Breadcrumbs";
import Footer from "@/app/components/Footer";
import Navbar from "@/app/components/Navbar";
import ViewMoreButton from "@/app/components/ViewMoreButton";
import { formatDeadlineWithYear } from "@/lib/date";
import {
  DEADLINES_LABEL,
  DEADLINES_PATH,
  DEADLINES_TITLE,
  deadlineMonthPath,
  fullMonthLabel,
  openDeadlineMonths,
  postsInMonth,
} from "@/lib/deadline-months";
import { getPublishedPosts } from "@/lib/notion";
import { pageSocialMetadata } from "@/lib/seo";

// ISR：データ側の REVALIDATE と同じ30分（lib/notion.ts を参照）
export const revalidate = 1800;

function introText(count: number): string {
  return count > 0
    ? `いま応募できる、中学生・高校生向けのコンテストや課外活動${count}件を、締切の月ごとにまとめています。`
    : "いま募集中の活動はありません。新しい募集をお待ちください。";
}

export async function generateMetadata(): Promise<Metadata> {
  const months = openDeadlineMonths(await getPublishedPosts());
  const description = introText(months.reduce((sum, { count }) => sum + count, 0));
  return {
    title: DEADLINES_TITLE,
    description,
    alternates: { canonical: DEADLINES_PATH },
    ...pageSocialMetadata(DEADLINES_PATH, `${DEADLINES_TITLE} | BEE log`, description),
    ...(months.length === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

// 締切月のまとめの目次。月ごとに、活動名と締切だけを全件並べる
export default async function DeadlinesPage() {
  const posts = await getPublishedPosts();
  const months = openDeadlineMonths(posts);
  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <Navbar currentPath={DEADLINES_PATH} />
      <Breadcrumbs items={[{ label: DEADLINES_LABEL, path: DEADLINES_PATH }]} />
      <main className="px-[5vw] py-6 md:px-16 md:py-8">
        <h1 className="text-2xl font-black leading-snug text-navy md:text-4xl md:leading-snug">{DEADLINES_LABEL}</h1>
        <p className="mb-8 mt-3 max-w-2xl text-sm leading-relaxed text-navy-sub md:text-base md:leading-relaxed">
          {introText(months.reduce((sum, { count }) => sum + count, 0))}
        </p>
        {months.map(({ month, count }) => (
          <section key={month} aria-labelledby={`month-${month}`} className="mb-10">
            <div className="mb-3 flex items-center justify-between gap-4">
              <h2 id={`month-${month}`} className="flex items-baseline gap-3 text-lg font-black text-navy md:text-2xl">
                {fullMonthLabel(month)}
                <span className="text-sm font-normal text-navy-sub">{count}件</span>
              </h2>
              <ViewMoreButton href={deadlineMonthPath(month)} label={`${fullMonthLabel(month)}の活動`} />
            </div>
            <ul className="text-sm">
              {postsInMonth(posts, month).map((post) => (
                <li key={post.id} className="flex flex-col border-t border-line py-3 md:flex-row md:gap-6">
                  <span className="shrink-0 text-navy-sub md:w-56">{post.deadline && formatDeadlineWithYear(post.deadline)}</span>
                  <Link href={`/posts/${post.slug}`} className="text-link self-start font-bold text-navy">{post.title}</Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
}
