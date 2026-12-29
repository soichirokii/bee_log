"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Post } from "@/types/notion";
import { coverImageSrc } from "@/lib/cloudinary-url";
import { useMarqueeDrag } from "@/lib/use-marquee-drag";

// トップのファーストビュー（スマホ・PC共通）：活動のポスターが2列で斜めに流れる。
// ポスターの大きさは globals.css の .poster-marquee__poster。PCでは画面幅に合わせて大きくし、マウスを乗せている間は止まる。
// 開いたときに1回だけ、上の列は右から・下の列は少し遅れて左から滑り込み、そのまま流れ続ける。
// 1列ぶんを2回並べて -50% まで動かし、つなぎ目なく回す。動きの中身は globals.css の .poster-marquee。
// 列ごとに指・マウスで左右に動かせる。離すと勢いのまま滑って、また流れ出す（useMarqueeDrag）。
// 飾りとして読み上げ・Tab移動からは外す（同じ活動は下の「おすすめ」「締切が近い」から辿れる）。
// 画面の外に出たとき・タブが裏に回ったときは流れを止める（data-paused）。
// 飾りなので FallbackImage（失敗したら noimage を出す）は使わず、読めなかった画像は隠して下地の色を見せる。
const MAX_POSTERS = 12;
// 滑り込みの間に画面に入るポスターだけすぐ読み込み、残りは遅延読み込みにする（390px 幅で測った枚数）。
// ポスターは LCP になりやすい。遅延読み込みの1枚が滑り込みのあとで丸ごと見えた状態で描かれると、
// そこで LCP が更新されて遅くなる（Lighthouse で確認）。
// 上の列は右から入り、先頭の3枚が通る。下の列は左から入るため、止まる位置より右の並びが先に見え、5枚が通る。
const EAGER = { left: 3, right: 5 } as const;

function pickPosters(posts: Post[]): Post[] {
  const withImage = posts.filter((post) => post.imageUrl);
  const featured = withImage.filter((post) => post.isFeatured);
  const others = withImage.filter((post) => !post.isFeatured);
  return [...featured, ...others].slice(0, MAX_POSTERS);
}

function PosterRow({ posts, direction }: { posts: Post[]; direction: "left" | "right" }) {
  const { ref, handlers } = useMarqueeDrag<HTMLDivElement>(direction);
  // 上の列は 0 から、下の列は -50% から流れ始めるので、最初に見えるのは
  // 上の列では1回目の並びの先頭、下の列では2回目の並びの先頭から。
  const firstVisible = direction === "left" ? 0 : posts.length;
  return (
    <div className={`poster-marquee__slide poster-marquee__slide--from-${direction === "left" ? "right" : "left"}`}>
      {/* 右の余白は gap と同じ幅。1列ぶんがちょうど 50% になり、つなぎ目でずれない */}
      <div
        ref={ref}
        {...handlers}
        className={`poster-marquee__row poster-marquee__row--${direction} flex w-max gap-3 pr-3 md:gap-4 md:pr-4`}
      >
        {[...posts, ...posts].map((post, index) => (
          <Link
            key={`${post.id}-${index}`}
            href={`/posts/${post.slug}`}
            tabIndex={-1}
            draggable={false}
            className="poster-marquee__poster relative block aspect-video shrink-0 overflow-hidden rounded-[12px] bg-surface"
          >
            <picture>
              {/* PCはポスターが大きいので、下のカードと同じ幅の画像を使う */}
              <source media="(min-width: 768px)" srcSet={coverImageSrc(post.imageUrl, post.id)} />
              <Image
                src={coverImageSrc(post.imageUrl, post.id, "wide", 400)}
                alt=""
                fill
                draggable={false}
                loading={index >= firstVisible && index < firstVisible + EAGER[direction] ? "eager" : "lazy"}
                className="object-cover"
                onError={(event) => {
                  event.currentTarget.style.visibility = "hidden";
                }}
              />
            </picture>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function PosterMarquee({ posts }: { posts: Post[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const posters = pickPosters(posts);
  const visible = posters.length >= 2;

  useEffect(() => {
    const root = rootRef.current;
    if (!visible || !root) return;
    let onScreen = true;
    const update = () => {
      root.dataset.paused = String(!onScreen || document.hidden);
    };
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    observer.observe(root);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [visible]);

  if (!visible) return null;
  const half = Math.ceil(posters.length / 2);
  const top = posters.slice(0, half);
  const bottom = posters.length > 3 ? posters.slice(half) : posters;

  return (
    <div ref={rootRef} aria-hidden="true" className="poster-marquee">
      <div className="-mx-10 flex -rotate-[3deg] flex-col gap-3 md:gap-4">
        <PosterRow posts={top} direction="left" />
        <PosterRow posts={bottom} direction="right" />
      </div>
    </div>
  );
}
