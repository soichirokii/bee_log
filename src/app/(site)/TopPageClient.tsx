"use client";

import { useState, useMemo, Suspense, useEffect, useRef } from "react";
import { Post } from "@/types/notion";
import Link from "next/link";
import FallbackImage from "@/components/FallbackImage";
import Footer from "@/app/components/Footer";
import Navbar from "@/app/components/Navbar";
import ActivityCard from "@/app/components/ActivityCard";
import ViewMoreButton from "@/app/components/ViewMoreButton";
import ArrowCapsule from "@/app/components/ArrowCapsule";
import GlassButton from "@/app/components/GlassButton";
import TagChip from "@/app/components/TagChip";
import SegmentedSearch from "@/app/components/SegmentedSearch";
import MobileSearchOverlay from "@/app/components/MobileSearchOverlay";
import PosterMarquee from "@/app/components/PosterMarquee";
import { buildSearchUrl } from "@/lib/search-filters";
import { CATEGORIES, categoryToEnglishLabel } from "@/constants/categories";
import { ALL_OPEN_ACTIVITIES_LABEL, categoryListingHeading, categoryListingPath } from "@/lib/seo";
import { coverImageSrc, IMAGE_WIDTH } from "@/lib/cloudinary-url";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { DeadlineMonthPills } from "@/app/components/DeadlineMonthLinks";
import { DEADLINES_LABEL, openDeadlineMonths } from "@/lib/deadline-months";

// PC版カルーセルの自動送りの間隔
const AUTO_ADVANCE_MS = 4000;

// カルーセルの自動送り（WCAG 2.2.2 対応）。
//   - 一時停止ボタンで止められる
//   - マウスが乗っている間・キーボードのフォーカスが中にある間は止まる
//   - 「視差効果を減らす」設定では最初から動かさない
// index が変わるたびに待ち時間を数え直すので、手で送った直後にすぐ次へ進むことはない。
function useAutoAdvance({ count, index, onAdvance }: { count: number; index: number; onAdvance: () => void }) {
  const reducedMotion = usePrefersReducedMotion();
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const advanceRef = useRef(onAdvance);
  useEffect(() => {
    advanceRef.current = onAdvance;
  });

  const canAutoplay = count > 1 && !reducedMotion;
  const playing = canAutoplay && !userPaused && !hovered && !focused;

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => advanceRef.current(), AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [playing, index]);

  const regionProps = {
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") setHovered(true); },
    onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType === "mouse") setHovered(false); },
    // マウスのクリックで付いたフォーカスでは止めない（離れたあとも止まり続けてしまうため）
    onFocus: (e: React.FocusEvent) => { if (e.target.matches(":focus-visible")) setFocused(true); },
    onBlur: (e: React.FocusEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
    },
  };

  return {
    reducedMotion,
    canAutoplay,
    playing,
    userPaused,
    togglePaused: () => setUserPaused((paused) => !paused),
    regionProps,
  };
}

function AutoplayToggle({ paused, onToggle, className }: { paused: boolean; onToggle: () => void; className: string }) {
  return (
    <GlassButton onClick={onToggle} label={paused ? "自動再生を開始" : "自動再生を停止"} className={className}>
      {paused ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4" height="15" rx="1" /><rect x="14" y="4.5" width="4" height="15" rx="1" /></svg>
      )}
    </GlassButton>
  );
}

function ChevronIcon({ direction, size }: { direction: "prev" | "next"; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points={direction === "prev" ? "15 6 9 12 15 18" : "9 6 15 12 9 18"} />
    </svg>
  );
}

function HeroSlider({ posts }: { posts: Post[] }) {
  const [index, setIndex] = useState(0);
  const featured = posts.filter((p) => p.isFeatured);
  const count = featured.length;
  const auto = useAutoAdvance({ count, index, onAdvance: () => setIndex((i) => (i + 1) % count) });

  if (count === 0) return <div className="w-full aspect-video bg-gray-100" />;
  const current = featured[index];
  const categoryLabel = categoryToEnglishLabel(current.category);

  return (
    <div role="region" aria-roledescription="カルーセル" aria-label="おすすめの活動" className="group relative w-full aspect-video overflow-hidden" {...auto.regionProps}>
      <div aria-live={auto.playing ? "off" : "polite"}>
        <Link href={`/posts/${current.slug}`} className="absolute inset-0 block focus-visible:outline-offset-[-4px]">
          {current.imageUrl ? <FallbackImage src={coverImageSrc(current.imageUrl, current.id, "wide", IMAGE_WIDTH.large)} alt={current.title} fill sizes="(max-width: 768px) 100vw, 33vw" priority className="object-cover" /> : <div className="w-full h-full bg-gray-100" />}
          {/* テキスト可読性のためのボトムグラデ（写真は極力そのまま、下だけ軽く暗く。紺のかぶせは廃止） */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

          {/* テキスト情報（左下）：カテゴリ英字 / タイトル / CTA */}
          <div className="absolute left-4 bottom-4 right-16 flex flex-col items-start gap-2">
            {categoryLabel && (
              <span className="text-[#FCBC2A] text-xs font-bold uppercase tracking-[0.2em]">{categoryLabel}</span>
            )}
            <p className="text-[#FFFFF0] text-2xl font-medium leading-tight line-clamp-2">{current.title}</p>
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#FCBC2A] text-[#092040] font-bold text-sm px-4 py-2">
              詳細を見る
              <span aria-hidden="true">→</span>
            </span>
          </div>
        </Link>
      </div>

      {/* スライドインジケーター（左上）：honey=アクティブ / cream35%=非アクティブ。
          見た目は 3px の線のまま、押せる範囲を縦 24px にする（WCAG 2.5.8） */}
      {count > 1 && (
        <div className="absolute top-3 left-4 z-20 flex gap-1.5">
          {featured.map((post, i) => (
            <button key={post.id} type="button" onClick={() => setIndex(i)}
              aria-label={`${i + 1}枚目を表示`}
              aria-current={i === index ? "true" : undefined}
              className="h-6 w-5 flex items-center">
              <span className={`block h-[3px] w-full rounded-full transition-colors duration-fast ${i === index ? "bg-[#FCBC2A]" : "bg-[#FFFFF0]/35"}`} />
            </button>
          ))}
        </div>
      )}

      {auto.canAutoplay && (
        <AutoplayToggle paused={auto.userPaused} onToggle={auto.togglePaused}
          className="absolute top-3 right-3 z-20 h-11 w-11" />
      )}

      {/* スクロール誘導：縦書きSCROLL＋縦ライン、honeyの線分が上から下へ流れ落ちる（右下・重なりなし） */}
      <div className="pointer-events-none absolute right-4 bottom-4 z-20 flex flex-col items-center gap-1.5">
        <span className="text-[#FFFFF0]/80 text-[10px] font-bold tracking-[0.2em] [writing-mode:vertical-rl]">SCROLL</span>
        <span className="relative h-9 w-px overflow-hidden bg-[#FFFFF0]/25">
          <span className="animate-scroll-line absolute left-0 top-[-36px] h-3 w-px bg-[#FCBC2A]" />
        </span>
      </div>

      {/* 矢印（右/左・ホバー時表示）：すりガラス（背景ぼかし＋薄い紺）＋アイボリーの細枠と上端のハイライト */}
      {count > 1 && (
        <>
          <GlassButton onClick={() => setIndex((i) => (i - 1 + count) % count)}
            label="前のスライド"
            className="absolute left-3 top-[calc(50%-22px)] z-20 h-11 w-11 opacity-0 group-hover:opacity-100 focus-visible:opacity-100">
            <ChevronIcon direction="prev" size={18} />
          </GlassButton>
          <GlassButton onClick={() => setIndex((i) => (i + 1) % count)}
            label="次のスライド"
            className="absolute right-3 top-[calc(50%-22px)] z-20 h-11 w-11 opacity-0 group-hover:opacity-100 focus-visible:opacity-100">
            <ChevronIcon direction="next" size={18} />
          </GlassButton>
        </>
      )}
    </div>
  );
}

// 4枚以上で横にはみ出す列：4枚目を少し覗かせ、スクロールできる方向にだけ矢印を出す（自動では動かさない）
const ROW_PEEK_MIN = 4;

function rowItemWidth(count: number): string {
  return count >= ROW_PEEK_MIN ? "calc(30% - 11px)" : "calc(33.333% - 11px)";
}

function ScrollRow({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const [arrowTop, setArrowTop] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setCanLeft(el.scrollLeft > 1);
      setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
      // 矢印（44px）をカード画像の縦中央に合わせる。画像の位置と高さを実測する（カードの線や余白が変わってもずれない）
      const image = el.querySelector<HTMLElement>("[data-card-image]");
      const wrap = el.parentElement;
      if (image && wrap) {
        const imageRect = image.getBoundingClientRect();
        setArrowTop(imageRect.top - wrap.getBoundingClientRect().top + imageRect.height / 2 - 22);
      }
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);

  const scrollByCard = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    const step = first ? first.offsetWidth + 16 : el.clientWidth * 0.3;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * step, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="relative">
      {/* 横スクロールの箱は上下もはみ出しを切るので、カードの影（上16px・左右24px・下32px）とフォーカス枠の分だけ
          内側に余白を取り、同じだけ外側へ負の余白で広げる。上は見出しとのすき間（16px）に収めて、見出しのリンクに重ねない */}
      <ul ref={ref} className="flex gap-4 overflow-x-auto pt-4 -mt-3 pb-8 -mb-4 px-6 -mx-6 scrollbar-hide">
        {children}
      </ul>
      {canLeft && (
        <GlassButton onClick={() => scrollByCard(-1)} label="前の活動を表示" className="absolute z-10 h-11 w-11 left-3" style={arrowTop === null ? undefined : { top: arrowTop }}>
          <ChevronIcon direction="prev" size={18} />
        </GlassButton>
      )}
      {canRight && (
        <GlassButton onClick={() => scrollByCard(1)} label="次の活動を表示" className="absolute z-10 h-11 w-11 right-3" style={arrowTop === null ? undefined : { top: arrowTop }}>
          <ChevronIcon direction="next" size={18} />
        </GlassButton>
      )}
    </div>
  );
}

// トップの h1。コピーとメディアの説明を、PC・スマホ共通の1つの見出しにする。
// スマホでは意味の切れ目で2行に分け、PCでは1行で表示する。
// スマホだけ、見出しの上に募集中の件数を出し、「行こう」に蜜色のマーカーを引く。
function HeroHeading({ openCount }: { openCount: number }) {
  return (
    <div className="text-center px-[5vw] pt-[6vw] pb-[4vw] md:px-16 md:pt-12 md:pb-8">
      {openCount > 0 && (
        <p className="md:hidden mb-[2.5vw] inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-[13px] font-bold text-[#FFFFF0]">
          <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-yellow" />
          いま応募できる活動 <span className="text-[15px] text-yellow">{openCount}</span>件
        </p>
      )}
      <h1 className="text-[#092040]">
        <span className="block text-[clamp(26px,7.8vw,32px)] md:text-[clamp(30px,3.5vw,48px)] font-black leading-[1.4] md:leading-[1.35]">
          まだ知らない自分に<br className="md:hidden" />会いに<span className="bg-[linear-gradient(transparent_58%,#FCBC2A_58%)] md:bg-none">行こう</span>
        </span>
        {/* メインコピーとメディアの説明の間に、見出しとして読むための区切りを入れる */}
        {" "}
        <span className="block text-[3.4vw] text-navy-sub md:text-xl md:text-[#092040] font-bold mt-[2vw] md:mt-3">10代のための探究メディア</span>
      </h1>
    </div>
  );
}

// スマホのファーストビューで検索の下に並べる近道
const MOBILE_SHORTCUTS = [
  { label: "コンテスト", href: categoryListingPath("コンテスト・大会") },
  { label: "留学・国際", href: categoryListingPath("留学・国際") },
  { label: "無料", href: buildSearchUrl({ freeOnly: true }) },
];

function TopPageInner({ posts, keyword, setKeyword, popularTags }: {
  posts: Post[];
  keyword: string;
  setKeyword: (v: string) => void;
  popularTags: string[];
}) {
  const featuredPosts = useMemo(() => posts.filter((p) => p.isFeatured), [posts]);
  // 記事ありカテゴリのみ抽出（ステッカーの回転を可視セクション順で互い違いにするため）
  const categorySections = useMemo(
    () =>
      CATEGORIES.map((cat) => ({ cat, filtered: posts.filter((p) => p.category === cat.name) }))
        .filter((s) => s.filtered.length > 0),
    [posts]
  );
  // postsはサーバーで募集終了を除外済み。描画時刻で再選択してSSRと食い違わせない。
  const deadlineSoonPosts = posts
    .filter((post) => post.deadline)
    .sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime())
    .slice(0, 3);
  const deadlineMonths = useMemo(() => openDeadlineMonths(posts), [posts]);
  const priorityFeaturedCount = Math.min(featuredPosts.length, 3);
  const priorityFirstCategoryCount = Math.max(0, 3 - priorityFeaturedCount);

  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <HeroHeading openCount={posts.length} />

      {/* モバイル */}
      <div className="md:hidden px-[5vw] pb-[10vw]">
        <PosterMarquee posts={posts} />
        <div className="mt-[6vw] mb-10">
          <MobileSearchOverlay posts={posts} popularTags={popularTags} variant="hero" />
          <nav aria-label="よく見られる条件" className="mt-4 flex flex-wrap justify-center gap-2">
            {MOBILE_SHORTCUTS.map((item) => (
              <Link key={item.label} href={item.href} className="inline-flex min-h-9 items-center rounded-full border-[1.5px] border-navy px-3.5 text-[13px] font-bold text-navy">{item.label}</Link>
            ))}
            {deadlineSoonPosts.length > 0 && (
              <a href="#mobile-deadlines-heading" className="inline-flex min-h-9 items-center rounded-full border-[1.5px] border-navy bg-yellow px-3.5 text-[13px] font-bold text-navy">締切が近い</a>
            )}
          </nav>
        </div>
        {featuredPosts.length > 0 && (
          <section aria-labelledby="mobile-featured-heading" className="mb-8">
            <h2 id="mobile-featured-heading" className="text-navy text-lg font-black mb-2">おすすめの活動</h2>
            <p className="text-sm text-navy-sub mb-4">BEE logが注目する活動をピックアップ。</p>
            <ul className="flex flex-col gap-4">
              {featuredPosts.slice(0, 3).map((post, index) => (
                <li key={post.id}><ActivityCard post={post} layout="wide" imagePriority={index === 0} /></li>
              ))}
            </ul>
          </section>
        )}
        {deadlineSoonPosts.length > 0 && (
          <section aria-labelledby="mobile-deadlines-heading" className="mb-6">
            <h2 id="mobile-deadlines-heading" className="scroll-mt-24 text-navy text-lg font-black mb-2">締切が近い活動</h2>
            <p className="text-sm text-navy-sub mb-4">応募に必要な準備も、詳細ページで確認しよう。</p>
            <ul className="flex flex-col gap-4">
              {deadlineSoonPosts.map((post) => (
                <li key={post.id}><ActivityCard post={post} layout="wide" /></li>
              ))}
            </ul>
            <Link href="/search" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-navy text-link">締切順ですべての活動を見る<span aria-hidden="true">→</span></Link>
          </section>
        )}
        {posts.length === 0 && <p className="py-6 text-sm text-navy-sub">いま募集中の活動はありません。新しい募集をお待ちください。</p>}
      </div>

      {/* PC */}
      <div className="hidden md:block">
        <div className="bg-[#FFFFF0] px-16 pb-10 border-b border-line">
          <div className="max-w-3xl mx-auto">
            <HeroSlider posts={posts} />
          </div>
        </div>

        <div className="px-16 py-8 bg-[#FFFFF0] border-b border-line">
          <div className="max-w-3xl mx-auto">
            <SegmentedSearch keyword={keyword} onKeywordChange={setKeyword} />
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <span className="text-[#092040] font-bold text-sm">人気のタグ:</span>
              {popularTags.map((tag) => (
                <TagChip key={tag} tag={tag} />
              ))}
            </div>
            {deadlineMonths.length > 0 && (
              <nav aria-labelledby="months-label" className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <span id="months-label" className="text-sm font-bold text-navy">{DEADLINES_LABEL}:</span>
                <DeadlineMonthPills months={deadlineMonths} />
              </nav>
            )}
          </div>
        </div>

        <div className="px-16 pb-16 pt-8">
          {featuredPosts.length > 0 && (
            <section className="mb-10">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-[#092040] text-2xl font-black">おすすめ</h2>
                <ViewMoreButton href="/search" label={ALL_OPEN_ACTIVITIES_LABEL} />
              </div>
              <ScrollRow>
                {featuredPosts.map((post, index) => (
                  <li key={post.id} className="shrink-0" style={{ width: rowItemWidth(featuredPosts.length) }}>
                    <ActivityCard post={post} imagePriority={index < priorityFeaturedCount} />
                  </li>
                ))}
              </ScrollRow>
            </section>
          )}
          {categorySections.map(({ cat, filtered }, categoryIndex) => (
            <section key={cat.slug} className="mb-10">
              <div className="flex items-center justify-between mb-4">
                {/* h2 は flex にして Link をフレックスアイテムのまま保ち、行ボックス由来の高さ変化を防ぐ */}
                <h2 className="flex">
                  <Link href={categoryListingPath(cat.name)} className="text-[#092040] text-2xl font-black text-link">{cat.name}</Link>
                </h2>
                <ViewMoreButton href={categoryListingPath(cat.name)} label={categoryListingHeading(cat.name)} />
              </div>
              <ScrollRow>
                {filtered.map((post, postIndex) => (
                  <li key={post.id} className="shrink-0" style={{ width: rowItemWidth(filtered.length) }}>
                    <ActivityCard
                      post={post}
                      imagePriority={categoryIndex === 0 && postIndex < priorityFirstCategoryCount}
                    />
                  </li>
                ))}
              </ScrollRow>
            </section>
          ))}
        </div>
      </div>

      <section className="flex justify-center py-12 md:py-16 px-[5vw] md:px-0">
        {/* もっと見る系より一回り大きく（文字 lg / 20px、カプセル 60×36）。動くのは横向きのカプセルだけ */}
        <Link
          href="/search"
          className="inline-flex items-center gap-4 rounded-full text-lg md:text-xl font-bold text-[#092040]"
        >
          すべての活動を見る
          <ArrowCapsule direction="right" size="lg" />
        </Link>
      </section>

      <Footer />
    </div>
  );
}

export default function TopPageClient({ posts, popularTags }: { posts: Post[]; popularTags: string[] }) {
  const [keyword, setKeyword] = useState("");

  return (
    <>
      {/* トップは ISR で作り直されるため、現在地をパスで判定させず明示する（Navbar の currentPath を参照） */}
      <Navbar currentPath="/" />
      <Suspense fallback={<div className="min-h-screen bg-[#FFFFF0]" />}>
        <TopPageInner posts={posts} keyword={keyword} setKeyword={setKeyword} popularTags={popularTags} />
      </Suspense>
    </>
  );
}
