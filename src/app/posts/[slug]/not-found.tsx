import Link from "next/link";
import ArrowCapsule from "@/app/components/ArrowCapsule";
import { NAVY_BUTTON_CLASS } from "@/constants/buttons";
import Navbar from "@/app/components/Navbar";
import Footer from "@/app/components/Footer";
import { ALL_OPEN_ACTIVITIES_LABEL } from "@/lib/seo";
import { getPublishedPosts } from "@/lib/notion";
import { openCategoryNames } from "@/lib/open-categories";
import PostCardSection from "./PostCardSection";

// 活動が見つからないとき（公開したことのない下書き・URL の打ち間違いなど）の 404。
// 締切後に自動で非公開になった活動は、404 にせず「募集終了」の記事ページで残す。
// ステータスは 404 のまま、募集中の活動へ案内して行き止まりにしない。
export default async function PostNotFound() {
  // 一覧が取れなくても 404 の案内は出す
  const openPosts = await getPublishedPosts().catch(() => []);

  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <Navbar />
      <main className="px-[5vw] md:px-16 py-12 md:py-16">
        <div className="max-w-xl">
          <p className="text-[#092040] font-bold text-sm mb-1">404</p>
          <h1 className="text-[#092040] text-2xl md:text-3xl font-black mb-3">この活動は見つかりませんでした</h1>
          <p className="text-navy leading-relaxed mb-6">
            募集が終わって掲載を終了したか、URL が変わった可能性があります。募集中の活動から探してみてください。
          </p>
          <Link href="/search" className={NAVY_BUTTON_CLASS}>
            活動を探す
            <ArrowCapsule tone="honey" />
          </Link>
        </div>
      </main>

      <PostCardSection title="募集中の活動" href="/search" linkLabel={ALL_OPEN_ACTIVITIES_LABEL} posts={openPosts.slice(0, 3)} />
      <Footer categories={openCategoryNames(openPosts)} />
    </div>
  );
}
