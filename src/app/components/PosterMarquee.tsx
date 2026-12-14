import Link from "next/link";
import FallbackImage from "@/components/FallbackImage";
import type { Post } from "@/types/notion";
import { coverImageSrc } from "@/lib/cloudinary-url";

// スマホのトップのファーストビュー：活動のポスターが2列で斜めにゆっくり流れる。
// 1列ぶんを2回並べて -50% まで動かし、つなぎ目なく回す。
// 飾りとして読み上げ・Tab移動からは外す（同じ活動は下の「おすすめ」「締切が近い」から辿れる）。
// 「視差効果を減らす」設定では止める（globals.css の .poster-marquee-row）。
const POSTER_WIDTH = 168;
const MAX_POSTERS = 12;

function pickPosters(posts: Post[]): Post[] {
  const withImage = posts.filter((post) => post.imageUrl);
  const featured = withImage.filter((post) => post.isFeatured);
  const others = withImage.filter((post) => !post.isFeatured);
  return [...featured, ...others].slice(0, MAX_POSTERS);
}

function PosterRow({ posts, reverse }: { posts: Post[]; reverse?: boolean }) {
  return (
    <div className={`poster-marquee-row flex w-max gap-2.5 ${reverse ? "poster-marquee-row--reverse" : ""}`}>
      {[...posts, ...posts].map((post, index) => (
        <Link
          key={`${post.id}-${index}`}
          href={`/posts/${post.slug}`}
          tabIndex={-1}
          className="relative block aspect-video shrink-0 overflow-hidden rounded-[10px] border-2 border-navy bg-surface"
          style={{ width: POSTER_WIDTH }}
        >
          <FallbackImage
            src={coverImageSrc(post.imageUrl, post.id, "wide", 400)}
            alt=""
            fill
            sizes={`${POSTER_WIDTH}px`}
            className="object-cover"
          />
        </Link>
      ))}
    </div>
  );
}

export default function PosterMarquee({ posts }: { posts: Post[] }) {
  const posters = pickPosters(posts);
  if (posters.length < 2) return null;
  const half = Math.ceil(posters.length / 2);
  const top = posters.slice(0, half);
  const bottom = posters.length > 3 ? posters.slice(half) : posters;

  return (
    <div aria-hidden="true" className="-mx-[5vw] overflow-hidden py-4">
      <div className="-mx-8 flex -rotate-[4deg] flex-col gap-2.5">
        <PosterRow posts={top} />
        <PosterRow posts={bottom} reverse />
      </div>
    </div>
  );
}
