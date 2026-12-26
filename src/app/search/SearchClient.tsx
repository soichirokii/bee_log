"use client";

import { startTransition, useCallback, useEffect, useMemo, useOptimistic, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { prefersReducedMotion, readDurationToken } from "@/lib/use-prefers-reduced-motion";
import { LINE_BUTTON_CLASS, NAVY_ACTION_BUTTON_CLASS } from "@/constants/buttons";
import type { Post } from "@/types/notion";
import FadeInCard from "./FadeInCard";
import FilterPanel from "./FilterPanel";
import Pagination from "./Pagination";
import PullToRefresh from "./PullToRefresh";
import ActivityCard from "../components/ActivityCard";
import Footer from "../components/Footer";
import LineIcon from "../components/LineIcon";
import LineLink from "../components/LineLink";
import MobileSearchOverlay from "../components/MobileSearchOverlay";
import Navbar from "../components/Navbar";
import SearchCapsule from "../components/SearchCapsule";
import TagChip from "../components/TagChip";
import { CATEGORY_NAMES, CATEGORY_TAG_CLASS } from "@/constants/categories";
import { buildSearchUrl, EMPTY_SEARCH_FILTERS, filterPosts, pageToShow, readSearchFilters, SEARCH_PAGE_SIZE, type SearchFilters } from "@/lib/search-filters";
import { categoryListingHeading, categoryListingIntro, isListingCategory } from "@/lib/seo";
import { fullMonthLabel, monthLabel, openDeadlineMonths } from "@/lib/deadline-months";
import { track, trackSearch } from "@/lib/track";

// 件数の表示（数字は動かさず、そのまま出す）
function ResultsCount({ count }: { count: number }) {
  return <p className="text-[#092040] font-bold mb-4 text-base">{count} 件の活動が見つかりました</p>;
}

// 選択中の絞り込み条件のチップ。押すと外れる。hover でクリームの地に紺の線と紺の文字になる。
// 枠は普段から付けておき（紺の地と同じ色なので見えない）、hover で大きさが変わらないようにする（py・px は枠の分だけ詰める）
const ACTIVE_FILTER_CHIP_CLASS =
  "flex items-center gap-1 bg-[#092040] text-[#FFFFF0] border-2 border-[#092040] text-xs font-bold px-2.5 py-1 rounded-full transition-colors hover:bg-[#FFFFF0] hover:text-[#092040] animate-fadeInDown";

// 入力がこれだけ止まったら、その語で検索したとみなして記録する
const SEARCH_IDLE_MS = 1500;

const filterMetadata = ({ categories, grades, formats, freeOnly, month, tag }: SearchFilters) => ({ categories, grades, formats, freeOnly, month, tag });

function SearchInner({ posts, popularTags, keyword, setKeyword }: {
  posts: Post[];
  popularTags: string[];
  keyword: string;
  setKeyword: (v: string) => void;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const urlFilters = useMemo(() => readSearchFilters(searchParams), [searchParams]);
  // URL が変わるのはサーバーの応答のあとなので、それまでは押した条件を先に反映する（続けて押しても前の選択を失わない）
  const [filters, setOptimisticFilters] = useOptimistic(urlFilters);
  const { categories: selectedCategories, grades: selectedGrades, formats: selectedFormats,
    freeOnly, month: selectedMonth, tag: selectedTag } = filters;
  const pendingRestoredSearchRef = useRef<string | null>(null);
  const composingRef = useRef(false);
  const searchTimerRef = useRef<number | undefined>(undefined);
  const latestSearchRef = useRef({ keyword, resultCount: 0 });
  const updateFilters = (patch: Partial<SearchFilters>) => {
    // 条件を変えたら1ページ目に戻す
    const next = { ...filters, keyword, page: 1, ...patch };
    const metadata = filterMetadata(next);
    if (JSON.stringify(metadata) !== JSON.stringify(filterMetadata(filters))) {
      void track("filter_apply", { metadata: { ...metadata, source: "search_ui" } });
    }
    startTransition(() => {
      setOptimisticFilters(next);
      router.replace(buildSearchUrl(next), { scroll: false });
    });
  };
  // 検索語も含めて条件をすべて外し、patch だけを付ける
  const resetFilters = (patch: Partial<SearchFilters> = {}) => {
    setKeyword("");
    updateFilters({ ...EMPTY_SEARCH_FILTERS, ...patch });
  };
  const [cardsVisible, setCardsVisible] = useState(true);
  const pageTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(pageTimerRef.current), []);
  const goToPage = (page: number) => {
    clearTimeout(pageTimerRef.current);
    if (prefersReducedMotion()) {
      updateFilters({ page });
      setCardsVisible(true);
      return;
    }
    setCardsVisible(false);
    pageTimerRef.current = setTimeout(() => {
      updateFilters({ page });
      setCardsVisible(true);
    }, readDurationToken("--dur-fast"));
  };
  // 共有URL・戻る操作を含め、確定した条件はURLだけから読む。
  useEffect(() => {
    pendingRestoredSearchRef.current = urlFilters.keyword.trim() || null;
    setKeyword(urlFilters.keyword);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [urlFilters, setKeyword]);

  const handleSearch = useCallback(() => {
    window.clearTimeout(searchTimerRef.current);
    trackSearch(latestSearchRef.current.keyword, latestSearchRef.current.resultCount);
    router.push(buildSearchUrl({ ...filters, keyword, page: 1 }));
  }, [keyword, filters, router]);

  const activeFilterCount = selectedCategories.length + selectedGrades.length + selectedFormats.length + (freeOnly ? 1 : 0) + (selectedMonth ? 1 : 0);
  // カテゴリ1つだけで絞っているときは、そのカテゴリの一覧として見出しを出す（page.tsx の metadata と同じ条件）
  const listingCategory =
    selectedCategories.length === 1 && activeFilterCount === 1 && !keyword.trim() && !selectedTag && isListingCategory(selectedCategories[0])
      ? selectedCategories[0]
      : null;
  const listingIntro = categoryListingIntro(listingCategory);

  const filtered = useMemo(() => filterPosts(posts, { ...filters, keyword }), [posts, filters, keyword]);

  // 検索語の記録：Enter・検索ボタン（handleSearch）、入力が止まったとき、URL から開いたとき。
  // 日本語入力の変換中は記録しない（変換が確定してから止まったら記録）
  useEffect(() => {
    latestSearchRef.current = { keyword, resultCount: filtered.length };
  }, [keyword, filtered.length]);

  const scheduleSearchTracking = useCallback(() => {
    window.clearTimeout(searchTimerRef.current);
    if (composingRef.current) return;
    searchTimerRef.current = window.setTimeout(() => {
      if (composingRef.current) return;
      trackSearch(latestSearchRef.current.keyword, latestSearchRef.current.resultCount);
    }, SEARCH_IDLE_MS);
  }, []);

  useEffect(() => {
    if (pendingRestoredSearchRef.current !== null && keyword.trim() === pendingRestoredSearchRef.current) {
      pendingRestoredSearchRef.current = null;
      window.clearTimeout(searchTimerRef.current);
      trackSearch(keyword, filtered.length);
      return;
    }
    if (!keyword.trim()) {
      window.clearTimeout(searchTimerRef.current);
      return;
    }
    scheduleSearchTracking();
  }, [keyword, filtered.length, scheduleSearchTracking]);

  useEffect(() => () => window.clearTimeout(searchTimerRef.current), []);

  const handleComposingChange = useCallback((composing: boolean) => {
    composingRef.current = composing;
    if (composing) window.clearTimeout(searchTimerRef.current);
    else scheduleSearchTracking();
  }, [scheduleSearchTracking]);

  const deadlineMonths = useMemo(() => openDeadlineMonths(posts), [posts]);
  const totalPages = Math.ceil(filtered.length / SEARCH_PAGE_SIZE);
  const page = pageToShow(filters, keyword, totalPages);
  const paginated = filtered.slice((page - 1) * SEARCH_PAGE_SIZE, page * SEARCH_PAGE_SIZE);

  return (
    <div className="bg-[#FFFFF0] flex flex-col min-h-screen">

      <PullToRefresh />

      <div className="flex flex-1 min-w-0 gap-6 px-[5vw] md:px-0 py-[4vw] md:py-0">
        <aside className="w-64 shrink-0 hidden md:block">
          {/* 画面より長くなるので、下の条件まで届くように中だけスクロールさせる */}
          <div className="sticky top-sticky max-h-[calc(100dvh-var(--sticky-top))] overflow-y-auto p-5">
            <FilterPanel filters={filters} months={deadlineMonths} onChange={updateFilters} />
          </div>
        </aside>
        <main className="flex-1 min-w-0 md:px-6 md:py-6">
          <h1 className={`text-[#092040] text-xl md:text-2xl font-black ${listingIntro ? "mb-2" : "mb-3 md:mb-4"}`}>{categoryListingHeading(listingCategory)}</h1>
          {/* カテゴリ一覧の導入文（書き分けたカテゴリだけ）。見出しと検索窓の間隔は、導入文がないときと同じ */}
          {listingIntro && <p className="text-navy text-sm leading-relaxed mb-3 md:mb-4">{listingIntro}</p>}

          {/* PC：検索窓 */}
          <SearchCapsule
            className="hidden md:flex mb-4"
            value={keyword}
            onChange={setKeyword}
            onComposingChange={handleComposingChange}
            onSubmit={handleSearch}
          />

          <MobileSearchOverlay posts={posts} popularTags={popularTags} filters={filters} advanced />

          {/* PC：タグ。スマホでは検索画面（MobileSearchOverlay）の中に出す */}
          {popularTags.length > 0 && (
            <div role="group" className="mb-5 hidden flex-wrap items-center gap-2 md:flex" aria-label="人気のタグ">
              <span className="text-xs font-bold text-navy">人気のタグ</span>
              {popularTags.map((tag) => <TagChip key={tag} tag={tag} />)}
            </div>
          )}

          {/* タグ絞り込み中の表示（絞り込みパネルにない条件なので、モバイルでも出す） */}
          {selectedTag && (
            <div className="flex flex-wrap gap-2 mb-3 items-center">
              <span className="text-xs text-[#092040] font-bold">タグ</span>
              <button onClick={() => updateFilters({ tag: "" })}
                aria-label={`タグ「${selectedTag}」の絞り込みを解除`}
                className={ACTIVE_FILTER_CHIP_CLASS}>
                {selectedTag} <span aria-hidden="true">×</span>
              </button>
            </div>
          )}

          {/* 締切の月で絞り込み中の表示（スマホの検索画面にない条件なので、共有された URL から開いたときに外せるようにする） */}
          {selectedMonth && (
            <div className="flex md:hidden flex-wrap gap-2 mb-3 items-center">
              <button onClick={() => updateFilters({ month: "" })}
                aria-label={`${fullMonthLabel(selectedMonth)}の絞り込みを解除`}
                className={ACTIVE_FILTER_CHIP_CLASS}>
                {monthLabel(selectedMonth)} <span aria-hidden="true">×</span>
              </button>
            </div>
          )}

          {/* ⑤ アクティブフィルターチップ（PC） */}
          {activeFilterCount > 0 && (
            <div className="hidden md:flex flex-wrap gap-2 mb-3 items-center">
              {selectedCategories.map((cat) => (
                <button key={cat} onClick={() => updateFilters({ categories: selectedCategories.filter((item) => item !== cat) })}
                  aria-label={`${cat}フィルターを解除`}
                  className={ACTIVE_FILTER_CHIP_CLASS}>
                  {cat} <span aria-hidden="true">×</span>
                </button>
              ))}
              {selectedGrades.map((g) => (
                <button key={g} onClick={() => updateFilters({ grades: selectedGrades.filter((item) => item !== g) })}
                  aria-label={`${g}フィルターを解除`}
                  className={ACTIVE_FILTER_CHIP_CLASS}>
                  {g} <span aria-hidden="true">×</span>
                </button>
              ))}
              {selectedFormats.map((f) => (
                <button key={f} onClick={() => updateFilters({ formats: [] })}
                  aria-label={`${f}フィルターを解除`}
                  className={ACTIVE_FILTER_CHIP_CLASS}>
                  {f} <span aria-hidden="true">×</span>
                </button>
              ))}
              {selectedMonth && (
                <button onClick={() => updateFilters({ month: "" })}
                  aria-label={`${fullMonthLabel(selectedMonth)}の絞り込みを解除`}
                  className={ACTIVE_FILTER_CHIP_CLASS}>
                  {monthLabel(selectedMonth)} <span aria-hidden="true">×</span>
                </button>
              )}
              {freeOnly && (
                <button onClick={() => updateFilters({ freeOnly: false })}
                  aria-label="無料のみフィルターを解除"
                  className={ACTIVE_FILTER_CHIP_CLASS}>
                  無料のみ <span aria-hidden="true">×</span>
                </button>
              )}
              <button onClick={() => updateFilters({ ...EMPTY_SEARCH_FILTERS, keyword })}
                className="text-xs text-[#092040] font-bold underline ml-1 text-link">すべてクリア</button>
            </div>
          )}

          {/* 件数表示 */}
          <ResultsCount count={filtered.length} />

          {/* ⑦ ページ切替トランジション + ⑥ カードfadeIn */}
          {paginated.length === 0 ? (
            <div className="bg-[#FFFFF0] rounded-2xl p-10 text-center">
              <div className="flex flex-col items-center gap-4">
                <p className="font-bold text-[#092040]">その活動、まだ載ってないかも🐝</p>
                <p className="text-sm text-navy">条件を変えて探してみよう</p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => resetFilters()}
                    className={NAVY_ACTION_BUTTON_CLASS}
                  >
                    絞り込みをリセット
                  </button>
                  <LineLink placement="search_empty" className={`${LINE_BUTTON_CLASS} sm:w-auto sm:px-7`}>
                    <LineIcon />
                    {/* 狭い画面では「受け取る」の前でだけ折り返す（break-keep と組み合わせ） */}
                    <span>LINEで締切・新着通知を<wbr />受け取る</span>
                  </LineLink>
                </div>
                <div className="mt-2 w-full">
                  <p className="text-xs text-navy mb-3">他のカテゴリも見てみよう</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {CATEGORY_NAMES.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => resetFilters({ categories: [cat] })}
                        className={`${CATEGORY_TAG_CLASS} transition-colors hover:bg-[#FCBC2A]`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            // 横長のB型カード。スマホは1列、PC は2列。左の絞り込みがある md〜lg は1枚の幅が足りないので1列のまま
            <ul className={`grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6 transition-opacity ${cardsVisible ? "opacity-100" : "opacity-0"}`}>
              {paginated.map((post, i) => (
                <FadeInCard key={post.id} index={i}>
                  <ActivityCard post={post} layout="wide" />
                </FadeInCard>
              ))}
            </ul>
          )}

          <Pagination
            page={page}
            totalPages={totalPages}
            hrefFor={(target) => buildSearchUrl({ ...filters, keyword, page: target })}
            onNavigate={goToPage}
          />
        </main>
      </div>
      <Footer />
    </div>
  );
}

export default function SearchClient({ posts, popularTags }: { posts: Post[]; popularTags: string[] }) {
  const searchParams = useSearchParams();
  const [keyword, setKeyword] = useState(searchParams.get("q") ?? "");

  return (
    <>
      <Navbar />
      <SearchInner posts={posts} popularTags={popularTags} keyword={keyword} setKeyword={setKeyword} />
    </>
  );
}
