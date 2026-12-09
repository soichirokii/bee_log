import Link from "next/link";
import ArrowCapsule from "@/app/components/ArrowCapsule";
import { NAVY_BUTTON_CLASS } from "@/constants/buttons";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import ActivityCard from "@/app/components/ActivityCard";
import ViewMoreButton from "@/app/components/ViewMoreButton";
import { ALL_OPEN_ACTIVITIES_LABEL } from "@/lib/seo";
import { getPublishedPosts } from "@/lib/notion";
import { getDeadlineStatus } from "@/lib/deadline";
import { Post } from "@/types/notion";

// 活動が見つからないとき（公開したことのない下書き・URL の打ち間違いなど）の 404。
// 締切後に自動で非公開になった活動は、404 にせず「募集終了」の記事ページで残す。
// ステータスは 404 のまま、募集中の活動へ案内して行き止まりにしない。
async function getOpenPosts(count: number): Promise<Post[]> {
  try {
    const posts = await getPublishedPosts();
    return posts
      .filter((p) => getDeadlineStatus(p.deadline).kind !== "closed")
      // 締切が近い順（締切なしは末尾）
      .sort((a, b) => {
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      })
      .slice(0, count);
  } catch {
    return [];
  }
}

export default async function PostNotFound() {
  const openPosts = await getOpenPosts(3);

  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <Navbar />
      <main className="px-[5vw] md:px-16 py-12 md:py-16">
        <div className="max-w-xl">
          <p className="text-[#092040]/40 font-bold text-sm mb-1">404</p>
          <h1 className="text-[#092040] text-2xl md:text-3xl font-black mb-3">この活動は見つかりませんでした</h1>
          <p className="text-navy-sub leading-relaxed mb-6">
            募集が終わって掲載を終了したか、URL が変わった可能性があります。募集中の活動から探してみてください。
          </p>
          <Link href="/search" className={NAVY_BUTTON_CLASS}>
            活動を探す
            <ArrowCapsule tone="honey" />
          </Link>
        </div>
      </main>

      {openPosts.length > 0 && (
        <section className="px-[5vw] md:px-16 py-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-black text-xl text-[#092040]">募集中の活動</h2>
            <div className="shrink-0">
              <ViewMoreButton href="/search" label={ALL_OPEN_ACTIVITIES_LABEL} />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {openPosts.map((p) => (
              <ActivityCard key={p.id} post={p} />
            ))}
          </div>
        </section>
      )}
      <Footer />
    </div>
  );
}
