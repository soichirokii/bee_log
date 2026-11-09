"use client";

import { useState, useMemo, Suspense, useEffect, useRef } from "react";
import { Post } from "@/types/notion";
import Link from "next/link";
import FallbackImage from "@/components/FallbackImage";
import { useRouter } from "next/navigation";
import Footer from "@/app/components/Footer";
import Navbar from "@/app/components/Navbar";
import ActivityCard from "@/app/components/ActivityCard";
import ViewMoreButton from "@/app/components/ViewMoreButton";
import TagChip from "@/app/components/TagChip";
import SearchField from "@/app/components/SearchField";
import { buildSearchUrl } from "@/lib/search-url";
import { CATEGORIES, categoryToEnglishLabel } from "@/constants/categories";
import { isFree } from "@/lib/fee";
import { coverImageSrc } from "@/lib/cloudinary-url";

// 自動送りの間隔と、スマホ版スライドのフェード時間（--dur-base と同じ 280ms）
const AUTO_ADVANCE_MS = 4000;
const SLIDE_FADE_MS = 280;

// 写真の上に置くボタン（すりガラス）
const GLASS_BUTTON_CLASS =
  "flex items-center justify-center rounded-full bg-[#092040]/20 text-[#FFFFF0] border border-[#FFFFF0]/60 backdrop-blur-md backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,240,0.55),inset_0_-1px_0_rgba(255,255,240,0.15),0_4px_16px_rgba(9,32,64,0.18)] hover:bg-[#092040]/30 active:scale-95 motion-reduce:transition-none motion-reduce:transform-none";

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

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
    <button type="button" onClick={onToggle} aria-label={paused ? "自動再生を開始" : "自動再生を停止"} className={className}>
      {paused ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4" height="15" rx="1" /><rect x="14" y="4.5" width="4" height="15" rx="1" /></svg>
      )}
    </button>
  );
}

function ChevronIcon({ direction, size }: { direction: "prev" | "next"; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points={direction === "prev" ? "15 6 9 12 15 18" : "9 6 15 12 9 18"} />
    </svg>
  );
}

function MobileSlider({ posts }: { posts: Post[] }) {
  const [index, setIndex] = useState(0);
  const [animating, setAnimating] = useState(false);
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const featured = posts.slice(0, 5);
  const count = featured.length;

  const auto = useAutoAdvance({ count, index, onAdvance: () => goTo((index + 1) % count) });

  const goTo = (next: number) => {
    if (animating || next === index) return;
    if (auto.reducedMotion) {
      setIndex(next);
      return;
    }
    setAnimating(true);
    fadeTimer.current = setTimeout(() => { setIndex(next); setAnimating(false); }, SLIDE_FADE_MS);
  };

  useEffect(() => () => {
    if (fadeTimer.current) clearTimeout(fadeTimer.current);
  }, []);

  if (count === 0) return null;
  const current = featured[index];

  return (
    <div role="region" aria-roledescription="カルーセル" aria-label="おすすめの活動" {...auto.regionProps}>
      <div className="relative w-full aspect-video overflow-hidden">
        <div aria-live={auto.playing ? "off" : "polite"} className={`absolute inset-0 transition-opacity duration-base ${animating ? "opacity-0" : "opacity-100"}`}>
          <Link href={`/posts/${current.slug}`} className="absolute inset-0 block focus-visible:outline-offset-[-4px]">
            {current.imageUrl ? <FallbackImage src={coverImageSrc(current.imageUrl, current.id)} alt={current.title} fill sizes="(max-width: 768px) 100vw, 33vw" priority className="object-cover" /> : <div className="w-full h-full bg-gradient-to-br from-[#FCBC2A] to-[#092040]" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
            <div className="absolute top-[2vw] left-[2vw] flex gap-[1.5vw]">
              {current.isFeatured && <span className="bg-white text-[#092040] text-[2.5vw] font-bold px-[2.5vw] py-[1vw] rounded-full">おすすめ</span>}
              {isFree(current.fee) && <span className="bg-[#4ADE80] text-white text-[2.5vw] font-bold px-[2.5vw] py-[1vw] rounded-full">無料</span>}
            </div>
            <div className="absolute bottom-[3vw] left-[3vw] right-[3vw]">
              <p className="text-white text-[4vw] font-black leading-tight drop-shadow line-clamp-2">{current.title}</p>
              {current.organizer && <p className="text-white/70 text-[3vw] mt-[1vw]">{current.organizer}</p>}
            </div>
          </Link>
        </div>
        {count > 1 && (
          <>
            <button type="button" onClick={() => goTo((index - 1 + count) % count)} aria-label="前のスライド" className={`absolute left-[2vw] top-[calc(50%-18px)] h-9 w-9 transition-[transform,background-color] duration-base ${GLASS_BUTTON_CLASS}`}>
              <ChevronIcon direction="prev" size={16} />
            </button>
            <button type="button" onClick={() => goTo((index + 1) % count)} aria-label="次のスライド" className={`absolute right-[2vw] top-[calc(50%-18px)] h-9 w-9 transition-[transform,background-color] duration-base ${GLASS_BUTTON_CLASS}`}>
              <ChevronIcon direction="next" size={16} />
            </button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="flex justify-center items-center mt-[1.5vw]">
          {/* 見た目の点は小さいまま、押せる範囲を 24px 角にする（WCAG 2.5.8） */}
          {featured.map((post, i) => (
            <button key={post.id} type="button" onClick={() => goTo(i)} aria-label={`${i + 1}枚目を表示`} aria-current={i === index ? "true" : undefined} className="h-6 min-w-6 flex items-center justify-center">
              <span className={`block rounded-full transition-all duration-base ${i === index ? "bg-[#092040] w-[4vw] h-[2vw]" : "bg-[#092040]/30 w-[2vw] h-[2vw]"}`} />
            </button>
          ))}
          {auto.canAutoplay && (
            <AutoplayToggle paused={auto.userPaused} onToggle={auto.togglePaused} className="ml-1 h-6 w-6 flex items-center justify-center rounded-full text-[#092040]" />
          )}
        </div>
      )}
    </div>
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
          {current.imageUrl ? <FallbackImage src={coverImageSrc(current.imageUrl, current.id)} alt={current.title} fill sizes="(max-width: 768px) 100vw, 33vw" priority className="object-cover" /> : <div className="w-full h-full bg-gray-100" />}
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
          className={`absolute top-3 right-3 z-20 h-11 w-11 transition-[transform,background-color] duration-base ${GLASS_BUTTON_CLASS}`} />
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
          <button type="button" onClick={() => setIndex((i) => (i - 1 + count) % count)}
            aria-label="前のスライド"
            className={`absolute left-3 top-[calc(50%-22px)] z-20 h-11 w-11 opacity-0 transition-[opacity,transform,background-color] duration-base group-hover:opacity-100 focus-visible:opacity-100 ${GLASS_BUTTON_CLASS}`}>
            <ChevronIcon direction="prev" size={18} />
          </button>
          <button type="button" onClick={() => setIndex((i) => (i + 1) % count)}
            aria-label="次のスライド"
            className={`absolute right-3 top-[calc(50%-22px)] z-20 h-11 w-11 opacity-0 transition-[opacity,transform,background-color] duration-base group-hover:opacity-100 focus-visible:opacity-100 ${GLASS_BUTTON_CLASS}`}>
            <ChevronIcon direction="next" size={18} />
          </button>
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

// トップのスライダーと同じすりガラス矢印（背景ぼかし＋薄い紺＋アイボリー細枠）。写真の上で映えるよう、カード画像の上に重ねる
const rowArrowClass =
  "absolute z-10 h-11 w-11 flex items-center justify-center rounded-full bg-[#092040]/20 text-[#FFFFF0] border border-[#FFFFF0]/60 backdrop-blur-md backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,240,0.55),inset_0_-1px_0_rgba(255,255,240,0.15),0_4px_16px_rgba(9,32,64,0.18)] hover:bg-[#092040]/30 active:scale-95 transition-[opacity,transform,background-color] duration-200 motion-reduce:transition-none motion-reduce:transform-none";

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
      const first = el.firstElementChild as HTMLElement | null;
      // カード画像は aspect-video（16:9）なので、その縦中央に矢印（44px）を合わせる
      if (first) setArrowTop(first.offsetTop + (first.offsetWidth * 9) / 32 - 22);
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
      <ul ref={ref} className="flex gap-4 overflow-x-auto pt-1 pb-4 px-1 -mx-1 scrollbar-hide">
        {children}
      </ul>
      {canLeft && (
        <button type="button" onClick={() => scrollByCard(-1)} aria-label="前の活動を表示" className={`${rowArrowClass} left-3`} style={arrowTop === null ? undefined : { top: arrowTop }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 6 9 12 15 18" /></svg>
        </button>
      )}
      {canRight && (
        <button type="button" onClick={() => scrollByCard(1)} aria-label="次の活動を表示" className={`${rowArrowClass} right-3`} style={arrowTop === null ? undefined : { top: arrowTop }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 6 15 12 9 18" /></svg>
        </button>
      )}
    </div>
  );
}

// トップの h1。英語のキャッチコピーを主役に、何のサイトかを日本語で添えて1つの見出しにする。
// モバイルと PC で別々に置くと h1 が2つになるので、1つを両方で使う（スマホは英語を2行に折る）
function HeroHeading() {
  return (
    <h1 className="text-[#092040] text-center px-[5vw] pt-[6vw] pb-[4vw] md:px-16 md:pt-12 md:pb-8">
      <span className="block text-[8vw] md:text-5xl font-black leading-tight">
        Unlock Your <br className="md:hidden" />Potential
      </span>
      {/* 見出しの文字列として読んだときに英語と日本語がつながらないよう、区切りの空白を入れる */}
      {" "}
      <span className="block text-[4vw] md:text-xl font-bold mt-[2vw] md:mt-3">10代のための探究メディア</span>
    </h1>
  );
}

function TopPageInner({ posts, keyword, setKeyword, popularTags }: {
  posts: Post[];
  keyword: string;
  setKeyword: (v: string) => void;
  popularTags: string[];
}) {
  const router = useRouter();
  const featuredPosts = useMemo(() => posts.filter((p) => p.isFeatured), [posts]);
  // 記事ありカテゴリのみ抽出（ステッカーの回転を可視セクション順で互い違いにするため）
  const categorySections = useMemo(
    () =>
      CATEGORIES.map((cat) => ({ cat, filtered: posts.filter((p) => p.category === cat.name) }))
        .filter((s) => s.filtered.length > 0),
    [posts]
  );
  const priorityFeaturedCount = Math.min(featuredPosts.length, 3);
  const priorityFirstCategoryCount = Math.max(0, 3 - priorityFeaturedCount);

  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <HeroHeading />

      {/* モバイル */}
      <div className="md:hidden px-[5vw] pb-[10vw]">
        <SearchField
          id="search-box"
          className="mb-[5vw]"
          value={keyword}
          onChange={setKeyword}
          onSubmit={() => router.push(buildSearchUrl(keyword))}
        />
        <div className="mb-[6vw]">
          <div className="flex items-center justify-between mb-[3vw]">
            <h2 className="text-[#092040] text-[5vw] font-black">おすすめの活動</h2>
            <ViewMoreButton href="/search" mobile />
          </div>
          <MobileSlider posts={featuredPosts} />
          <ul className="flex flex-col gap-[4vw] mt-[4vw]">
            {posts.slice(0, 4).map((post) => (
              <li key={post.id}>
                <ActivityCard post={post} imagePriority={post === posts[0]} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* PC */}
      <div className="hidden md:block">
        <div className="bg-[#FFFFF0] px-16 pb-10 border-b border-gray-100">
          <div className="max-w-3xl mx-auto">
            <HeroSlider posts={posts} />
          </div>
        </div>

        <div className="px-16 py-8 bg-[#FFFFF0] border-b border-gray-100">
          <div className="max-w-3xl mx-auto">
            <SearchField
              className="mb-4"
              value={keyword}
              onChange={setKeyword}
              onSubmit={() => router.push(buildSearchUrl(keyword))}
            />
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <span className="text-[#092040] font-bold text-sm">人気のタグ:</span>
              {popularTags.map((tag) => (
                <TagChip key={tag} tag={tag} />
              ))}
            </div>
          </div>
        </div>

        <div className="px-16 pb-16 pt-8">
          {featuredPosts.length > 0 && (
            <section className="mb-10">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-[#092040] text-2xl font-black">おすすめ</h2>
                <ViewMoreButton href="/search" />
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
                  <Link href={`/search?category=${encodeURIComponent(cat.name)}`} className="text-[#092040] text-2xl font-black hover:opacity-70 transition-opacity">{cat.name}</Link>
                </h2>
                <ViewMoreButton href={`/search?category=${encodeURIComponent(cat.name)}`} />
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
        <Link
          href="/search"
          className="group inline-flex items-center gap-2 bg-[#FCBC2A] text-[#092040] font-bold text-base md:text-lg px-8 py-3.5 rounded-full shadow-[0_4px_0_#092040] transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:-translate-y-0.5 hover:scale-[1.04] hover:shadow-[0_6px_0_#092040] active:translate-y-px active:scale-[0.97] active:shadow-[0_2px_0_#092040] motion-reduce:transition-none"
        >
          すべての活動を見る
          <span className="inline-block transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:translate-x-1 motion-reduce:transition-none">→</span>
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
