import ActivityCard from "@/app/components/ActivityCard";
import ViewMoreButton from "@/app/components/ViewMoreButton";
import type { Post } from "@/types/notion";

// 見出しと活動カードの欄（記事の下の関連する活動・締切が近い活動、404 の募集中の活動で共通）
export default function PostCardSection({ title, href, linkLabel, posts }: { title: string; href: string; linkLabel: string; posts: Post[] }) {
  if (posts.length === 0) return null;
  return (
    <section className="px-[5vw] md:px-16 py-8">
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-black text-xl text-[#092040]">{title}</h2>
        <div className="shrink-0">
          <ViewMoreButton href={href} label={linkLabel} />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {posts.map((p) => (
          <ActivityCard key={p.id} post={p} />
        ))}
      </div>
    </section>
  );
}
