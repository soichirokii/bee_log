"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { Post } from "@/types/notion";
import Link from "next/link";
import Footer from "@/app/components/Footer";
import Navbar from "@/app/components/Navbar";
import ActivityCard from "@/app/components/ActivityCard";
import ViewMoreButton from "@/app/components/ViewMoreButton";
import ArrowCapsule from "@/app/components/ArrowCapsule";
import GlassButton from "@/app/components/GlassButton";
import TagChip from "@/app/components/TagChip";
import SegmentedSearch from "@/app/components/SegmentedSearch";
import MobileSearchOverlay from "@/app/components/MobileSearchOverlay";
import MobileQuickFilters from "@/app/components/MobileQuickFilters";
import MobileSwipeRow from "@/app/components/MobileSwipeRow";
import PosterMarquee from "@/app/components/PosterMarquee";
import { CATEGORIES } from "@/constants/categories";
import { ALL_OPEN_ACTIVITIES_LABEL, categoryListingHeading, categoryListingPath } from "@/lib/seo";
import { compareByDeadline } from "@/lib/deadline";
import { prefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { useRestoreScrollLeft } from "@/lib/use-restore-scroll-left";
import { DeadlineMonthPills } from "@/app/components/DeadlineMonthLinks";
import { DEADLINES_LABEL, openDeadlineMonths } from "@/lib/deadline-months";

// スマホの横スワイプの列（おすすめ・締切が近い）に出す最大の枚数
const MOBILE_ROW_MAX = 6;

// PC のカテゴリごとの列に出す最大の枚数。残りは「View more」の一覧で見てもらう
const CATEGORY_ROW_MAX = 8;

function ChevronIcon({ direction, size }: { direction: "prev" | "next"; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points={direction === "prev" ? "15 6 9 12 15 18" : "9 6 15 12 9 18"} />
    </svg>
  );
}

// 4枚以上で横にはみ出す列：4枚目を少し覗かせ、スクロールできる方向にだけ矢印を出す（自動では動かさない）
const ROW_PEEK_MIN = 4;

function rowItemWidth(count: number): string {
  return count >= ROW_PEEK_MIN ? "calc(30% - 11px)" : "calc(33.333% - 11px)";
}

// id：ページの中で列を見分ける名前。詳細から戻ったときに、この列の横の位置を戻すのに使う
function ScrollRow({ id, children }: { id: string; children: React.ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  useRestoreScrollLeft(ref, id);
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
    el.scrollBy({ left: dir * step, behavior: prefersReducedMotion() ? "auto" : "smooth" });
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
// スマホだけ、見出しの上に募集中の件数を出し、見出しを下から出す（globals.css の .hero-lines）。
// 文字は HTML の時点で入っていて、出る動きは 0 秒待ちで 0.5 秒以内に終わる（LCP を遅らせない）。
// 動きは2行まとめて少し上がるだけにし、透明からは出さない。Chrome は透明から現れる文字を LCP に数えず、
// 行ごとに動かすと1行ずつの小さな要素に分かれる。どちらでも、あとから描かれたポスターが LCP になって遅くなる（Lighthouse で確認）。
// このファーストビューの文字は灰色に見えないよう、紺の単色にする。
function HeroHeading({ openCount }: { openCount: number }) {
  return (
    <div className="text-center px-[5vw] pt-8 md:px-16 md:pt-10 md:pb-2">
      {openCount > 0 && (
        <p className="md:hidden mb-3 text-[12px] font-medium text-[#092040]">
          いま応募できる活動 <span className="text-[15px] font-black">{openCount}</span>件
        </p>
      )}
      <h1 className="text-[#092040]">
        <span className="hero-lines block text-[clamp(26px,8.2vw,32px)] md:text-[clamp(30px,3.5vw,48px)] font-black leading-[1.38] md:leading-[1.35] max-md:[font-feature-settings:'palt']">
          まだ知らない自分に<br className="md:hidden" />会いに行こう
        </span>
        {/* メインコピーとメディアの説明の間に、見出しとして読むための区切りを入れる */}
        {" "}
        <span className="block mt-3 text-[12px] font-medium tracking-[0.08em] md:text-xl md:font-bold md:tracking-normal">10代のための探究メディア</span>
      </h1>
    </div>
  );
}

function TopPageInner({ posts, keyword, setKeyword, popularTags }: {
  posts: Post[];
  keyword: string;
  setKeyword: (v: string) => void;
  popularTags: string[];
}) {
  const featuredPosts = useMemo(() => posts.filter((p) => p.isFeatured), [posts]);
  // 募集中の活動があるカテゴリだけを出す
  const categorySections = useMemo(
    () =>
      CATEGORIES.map((cat) => ({ cat, filtered: posts.filter((p) => p.category === cat.name).slice(0, CATEGORY_ROW_MAX) }))
        .filter((s) => s.filtered.length > 0),
    [posts]
  );
  // postsはサーバーで募集終了を除外済み。描画時刻で再選択してSSRと食い違わせない。
  const deadlineSoonPosts = posts
    .filter((post) => post.deadline)
    .sort(compareByDeadline)
    .slice(0, MOBILE_ROW_MAX);
  const deadlineMonths = useMemo(() => openDeadlineMonths(posts), [posts]);
  const priorityFeaturedCount = Math.min(featuredPosts.length, 3);
  const priorityFirstCategoryCount = Math.max(0, 3 - priorityFeaturedCount);

  return (
    <div className="min-h-screen bg-[#FFFFF0]">
      <HeroHeading openCount={posts.length} />
      <PosterMarquee posts={posts} />

      {/* モバイル */}
      <div className="md:hidden px-[5vw] pb-[10vw]">
        <div className="mb-8">
          <MobileSearchOverlay posts={posts} popularTags={popularTags} />
          <MobileQuickFilters posts={posts} deadlineMonths={deadlineMonths} />
        </div>
        {featuredPosts.length > 0 && (
          <section aria-labelledby="mobile-featured-heading" className="mb-8">
            <h2 id="mobile-featured-heading" className="text-navy text-lg font-black mb-2">おすすめの活動</h2>
            <p className="text-sm text-navy mb-4">BEE logが注目する活動をピックアップ！</p>
            <MobileSwipeRow id="mobile-featured" labelledBy="mobile-featured-heading" posts={featuredPosts.slice(0, MOBILE_ROW_MAX)} priorityFirst />
          </section>
        )}
        {deadlineSoonPosts.length > 0 && (
          <section aria-labelledby="mobile-deadlines-heading" className="mb-6">
            <h2 id="mobile-deadlines-heading" className="scroll-mt-24 text-navy text-lg font-black mb-2">締切が近い活動</h2>
            <p className="text-sm text-navy mb-4">応募に必要な準備も、詳細ページで確認しよう。</p>
            <MobileSwipeRow id="mobile-deadlines" labelledBy="mobile-deadlines-heading" posts={deadlineSoonPosts} />
            <Link href="/search" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-navy text-link">締切順ですべての活動を見る<span aria-hidden="true">→</span></Link>
          </section>
        )}
        {posts.length === 0 && <p className="py-6 text-sm text-navy">いま募集中の活動はありません。新しい募集をお待ちください。</p>}
      </div>

      {/* PC */}
      <div className="hidden md:block">
        <div className="px-16 pt-4 pb-8 bg-[#FFFFF0] border-b border-line">
          <div className="max-w-3xl mx-auto">
            <SegmentedSearch keyword={keyword} onKeywordChange={setKeyword} />
            {popularTags.length > 0 && (
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <span className="text-[#092040] font-bold text-sm">人気のタグ:</span>
                {popularTags.map((tag) => (
                  <TagChip key={tag} tag={tag} />
                ))}
              </div>
            )}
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
              <ScrollRow id="featured">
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
              <ScrollRow id={cat.slug}>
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
      <TopPageInner posts={posts} keyword={keyword} setKeyword={setKeyword} popularTags={popularTags} />
    </>
  );
}
