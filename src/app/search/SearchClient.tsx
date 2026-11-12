"use client";

import { useState, useMemo, Suspense, useEffect, useRef, useCallback, type CSSProperties } from "react";
import { prefersReducedMotion, readDurationToken, usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import CloseButton from "@/app/components/CloseButton";
import { LINE_BUTTON_CLASS, NAVY_ACTION_BUTTON_CLASS } from "@/constants/buttons";
import LineIcon from "../components/LineIcon";
import { useSearchParams } from "next/navigation";
import { Post } from "@/types/notion";
import { useRouter } from "next/navigation";
import Footer from "../components/Footer";
import LoadingIndicator from "../components/LoadingIndicator";
import Navbar from "../components/Navbar";
import ActivityCard from "../components/ActivityCard";
import { FAB_BASE_CLASS } from "../components/MobileSearchFab";
import SearchField from "../components/SearchField";
import { LINE_URL } from "@/lib/site-links";
import { CATEGORY_NAMES, CATEGORY_TAG_CLASS, GRADES, FORMATS } from "@/constants/categories";
import { readSearchFilters, buildSearchUrl, filterPosts, type SearchFilters } from "@/lib/search-filters";
import { categoryListingHeading, isListingCategory } from "@/lib/seo";
import { track, trackSearch } from "@/lib/track";

/* ⑥ スクロールfadeInラッパー */
// カード一覧（ul）の直下に置く li。グリッドアイテムを兼ねる。
function FadeInCard({ children, index = 0 }: { children: React.ReactNode; index?: number }) {
  const ref = useRef<HTMLLIElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    // 動きは globals.css の .fade-in-card（--i で少しずつ遅らせる）
    <li ref={ref} className="fade-in-card" data-visible={visible ? "" : undefined} style={{ "--i": index } as CSSProperties}>
      {children}
    </li>
  );
}

// 件数の表示（数字は動かさず、そのまま出す）
function ResultsCount({ count }: { count: number }) {
  return <p className="text-[#092040] font-bold mb-4 text-base">{count} 件の活動が見つかりました</p>;
}


// 選択中の絞り込み条件のチップ。押すと外れる。hover でクリームの地に紺の線と紺の文字になる。
// 枠は普段から付けておき（紺の地と同じ色なので見えない）、hover で大きさが変わらないようにする（py・px は枠の分だけ詰める）
const ACTIVE_FILTER_CHIP_CLASS =
  "flex items-center gap-1 bg-[#092040] text-[#FFFFF0] border-2 border-[#092040] text-xs font-bold px-2.5 py-1 rounded-full transition-colors hover:bg-[#FFFFF0] hover:text-[#092040] animate-fadeInDown";

const PAGE_SIZE = 12;
// 入力がこれだけ止まったら、その語で検索したとみなして記録する
const SEARCH_IDLE_MS = 1500;

const filterMetadata = ({ categories, grades, formats, freeOnly, tag }: SearchFilters) => ({ categories, grades, formats, freeOnly, tag });

type FilterPanelProps = {
  selectedCategories: string[]; selectedGrades: string[]; selectedFormats: string[]; freeOnly: boolean;
  setSelectedCategories: (value: string[]) => void; setSelectedGrades: (value: string[]) => void;
  setSelectedFormats: (value: string[]) => void; setFreeOnly: (value: boolean) => void; setPage: (value: number) => void;
};
function FilterPanel({ selectedCategories, selectedGrades, selectedFormats, freeOnly, setSelectedCategories, setSelectedGrades, setSelectedFormats, setFreeOnly, setPage }: FilterPanelProps) {
  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((value) => value !== item) : [...list, item]);
    setPage(1);
  };
  return (
    <div className="bg-[#FFFFF0] p-5">
      <h2 className="font-bold text-[#092040] text-lg mb-4">絞り込み検索</h2>
      <div className="mb-5">
        <h3 className="text-sm font-bold text-[#092040] mb-2">カテゴリ</h3>
        {CATEGORY_NAMES.map((cat) => (
          <label key={cat} className="flex items-center gap-2 mb-2 cursor-pointer">
            <input type="checkbox" checked={selectedCategories.includes(cat)} onChange={() => toggleItem(selectedCategories, setSelectedCategories, cat)} className="relative appearance-none shrink-0 w-4 h-4 border-2 border-[#092040] rounded bg-[#FFFFF0] checked:bg-[#092040] checked:after:content-[''] checked:after:absolute checked:after:left-[4px] checked:after:top-[1px] checked:after:w-[4px] checked:after:h-[8px] checked:after:border-white checked:after:border-b-2 checked:after:border-r-2 checked:after:rotate-45 cursor-pointer" />
            <span className="text-sm text-[#092040] font-medium">{cat}</span>
          </label>
        ))}
      </div>
      <div className="mb-5">
        <h3 className="text-sm font-bold text-[#092040] mb-2">対象学年</h3>
        <div className="flex flex-wrap gap-2">
          {GRADES.map((grade) => (
            <button key={grade} onClick={() => toggleItem(selectedGrades, setSelectedGrades, grade)}
              className={`min-w-11 min-h-11 px-3 rounded-full text-sm font-medium border-2 transition-colors ${selectedGrades.includes(grade) ? "bg-[#092040] border-[#092040] text-white" : "border-[#092040] text-[#092040] hover:bg-[#092040]/10"}`}>
              {grade}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-5">
        <h3 className="text-sm font-bold text-[#092040] mb-2">形式</h3>
        {FORMATS.map((fmt) => (
          <label key={fmt} className="flex items-center gap-2 mb-2 cursor-pointer">
            <input type="radio" name="format" checked={selectedFormats.includes(fmt)}
              onChange={() => setSelectedFormats(selectedFormats.includes(fmt) ? [] : [fmt])}
              onClick={() => { if (selectedFormats.includes(fmt)) setSelectedFormats([]); }}
              className="relative appearance-none shrink-0 w-4 h-4 border-2 border-[#092040] rounded-full bg-[#FFFFF0] checked:bg-[#092040] checked:after:content-[''] checked:after:absolute checked:after:inset-[3px] checked:after:rounded-full checked:after:bg-white cursor-pointer" />
            <span className="text-sm text-[#092040] font-medium">{fmt}</span>
          </label>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-[#092040]">無料のみ</span>
        <button onClick={() => { setFreeOnly(!freeOnly); setPage(1); }} role="switch" aria-checked={freeOnly} aria-label="無料のみ"
          className={`w-12 h-6 rounded-full transition-colors relative ${freeOnly ? "bg-[#092040]" : "bg-[#092040]/30"}`}>
          <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-[left] ${freeOnly ? "left-7" : "left-1"}`} />
        </button>
      </div>
    </div>
  );

}

function SearchInner({ posts, keyword, setKeyword }: {
  posts: Post[];
  keyword: string;
  setKeyword: (v: string) => void;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const filters = useMemo(() => readSearchFilters(searchParams), [searchParams]);
  const { categories: selectedCategories, grades: selectedGrades, formats: selectedFormats,
    freeOnly, tag: selectedTag, page } = filters;
  const pendingRestoredSearchRef = useRef<string | null>(null);
  const composingRef = useRef(false);
  const searchTimerRef = useRef<number | undefined>(undefined);
  const latestSearchRef = useRef({ keyword, resultCount: 0 });
  const urlUpdateQueuedRef = useRef(false);
  const pendingFiltersRef = useRef(filters);
  pendingFiltersRef.current = { ...filters, keyword };
  const updateFilters = (patch: Partial<SearchFilters>) => {
    const next = { ...pendingFiltersRef.current, page: 1, ...patch };
    pendingFiltersRef.current = next;
    if (!urlUpdateQueuedRef.current) {
      urlUpdateQueuedRef.current = true;
      queueMicrotask(() => {
        urlUpdateQueuedRef.current = false;
        const state = filterMetadata(pendingFiltersRef.current);
        if (JSON.stringify(state) !== JSON.stringify(filterMetadata(filters))) {
          void track("filter_apply", { metadata: { ...state, source: "search_ui" } });
        }
        router.replace(buildSearchUrl(pendingFiltersRef.current), { scroll: false });
      });
    }
  };
  const setSelectedCategories = (categories: string[]) => updateFilters({ categories });
  const setSelectedGrades = (grades: string[]) => updateFilters({ grades });
  const setSelectedFormats = (formats: string[]) => updateFilters({ formats });
  const setFreeOnly = (freeOnly: boolean) => updateFilters({ freeOnly });
  const setSelectedTag = (tag: string) => updateFilters({ tag });
  const setPage = (page: number) => updateFilters({ page });
  const [filterOpen, setFilterOpen] = useState(false);
  const [cardsVisible, setCardsVisible] = useState(true);
  const pageTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(pageTimerRef.current), []);
  const goToPage = (page: number) => {
    clearTimeout(pageTimerRef.current);
    if (prefersReducedMotion()) {
      setPage(page);
      setCardsVisible(true);
      return;
    }
    setCardsVisible(false);
    pageTimerRef.current = setTimeout(() => {
      setPage(page);
      setCardsVisible(true);
    }, readDurationToken("--dur-fast"));
  };
  const pullStartY = useRef(0);
  const pullDistRef = useRef(0);
  const [pullDist, setPullDist] = useState(0);
  const reducedMotion = usePrefersReducedMotion();
  const [isRefreshing, setIsRefreshing] = useState(false);
  // 共有URL・戻る操作を含め、確定した条件はURLだけから読む。
  useEffect(() => {
    pendingRestoredSearchRef.current = filters.keyword.trim() || null;
    setKeyword(filters.keyword);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [filters, setKeyword]);

  /* ⑨ Pull-to-refresh イベント */
  useEffect(() => {
    const THRESHOLD = 70;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const onStart = (e: TouchEvent) => {
      if (window.scrollY === 0) pullStartY.current = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (!pullStartY.current) return;
      const d = e.touches[0].clientY - pullStartY.current;
      if (d > 0 && window.scrollY === 0) {
        pullDistRef.current = Math.min(d * 0.4, THRESHOLD + 20);
        setPullDist(pullDistRef.current);
      }
    };
    const onEnd = () => {
      if (pullDistRef.current >= THRESHOLD) {
        setIsRefreshing(true);
        router.refresh();
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          setIsRefreshing(false);
          setPullDist(0);
          pullDistRef.current = 0;
          pullStartY.current = 0;
        }, 1200);
      } else {
        setPullDist(0);
        pullDistRef.current = 0;
        pullStartY.current = 0;
      }
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    return () => {
      clearTimeout(refreshTimer);
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
    };
  }, [router]);

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
    setPage(1);
  };

  const handleSearch = useCallback(() => {
    window.clearTimeout(searchTimerRef.current);
    trackSearch(latestSearchRef.current.keyword, latestSearchRef.current.resultCount);
    router.push(buildSearchUrl({ ...filters, keyword, page: 1 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword, filters, router]);

  const activeFilterCount = selectedCategories.length + selectedGrades.length + selectedFormats.length + (freeOnly ? 1 : 0);
  // カテゴリ1つだけで絞っているときは、そのカテゴリの一覧として見出しを出す（page.tsx の metadata と同じ条件）
  const listingCategory =
    selectedCategories.length === 1 && activeFilterCount === 1 && !keyword.trim() && !selectedTag && isListingCategory(selectedCategories[0])
      ? selectedCategories[0]
      : null;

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

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);


  return (
    <div className="bg-[#FFFFF0] flex flex-col min-h-screen">

      {/* ⑨ Pull-to-refresh インジケーター */}
      {pullDist > 0 && (
        <div className="md:hidden fixed top-0 left-0 right-0 z-50 flex justify-center items-end pointer-events-none"
          style={{ height: `${pullDist}px` }}>
          <span className="text-2xl mb-1" style={{
            // 指の動きにそのまま合わせる（動きを減らす設定では回さない）
            transform: `${reducedMotion ? "" : `rotate(${Math.min(pullDist / 70, 1) * 360}deg) `}scale(${Math.min(pullDist / 70, 1)})`,
          }}>🐝</span>
        </div>
      )}
      {isRefreshing && (
        <div className="md:hidden fixed top-0 left-0 right-0 z-50 flex justify-center items-center h-12 pointer-events-none">
          <span className="text-2xl animate-bounce motion-reduce:animate-none">🐝</span>
        </div>
      )}

      {/* モバイル：絞り込みFAB(検索FABの上) */}
      <button
        type="button"
        aria-label={filterOpen ? "絞り込みを閉じる" : "絞り込み"}
        onClick={() => setFilterOpen((v) => !v)}
        className={`${FAB_BASE_CLASS} mobile-fab fixed right-4 z-50 md:hidden bottom-[calc(env(safe-area-inset-bottom,0px)+7.5rem)]`}
      >
        {filterOpen ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#092040" strokeWidth="2.5" strokeLinecap="round">
            <line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" />
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#092040" strokeWidth="2.5" strokeLinecap="round">
            <line x1="4" y1="6" x2="20" y2="6" /><line x1="8" y1="12" x2="16" y2="12" /><line x1="11" y1="18" x2="13" y2="18" />
          </svg>
        )}
        {!filterOpen && activeFilterCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-[#EF4444] text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold border-2 border-[#FFFFF0]">
            {activeFilterCount}
          </span>
        )}
      </button>

      {/* モバイル：絞り込みボトムシート */}
      {filterOpen && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setFilterOpen(false)}>
          <div className="absolute inset-0 bg-black/30" />
          <div
            className="absolute bottom-0 left-0 right-0 bg-[#FFFFF0] border-t-2 border-[#092040] rounded-t-[24px] max-h-[80vh] overflow-y-auto animate-bottom-sheet-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-[rgba(9,32,64,0.2)]" />
            </div>
            <div className="px-4 pb-4">
              <div className="flex items-center justify-between mb-4">
                <span className="font-black text-[#092040] text-lg">絞り込み</span>
                <CloseButton onClick={() => setFilterOpen(false)} label="フィルターを閉じる" />
              </div>
              <FilterPanel {...{ selectedCategories, selectedGrades, selectedFormats, freeOnly, setSelectedCategories, setSelectedGrades, setSelectedFormats, setFreeOnly, setPage }} />
              <button onClick={() => setFilterOpen(false)} className={`${NAVY_ACTION_BUTTON_CLASS} w-full mt-4`}>{filtered.length}件を表示</button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-1 min-w-0 gap-6 px-[5vw] md:px-0 py-[4vw] md:py-0">
        <aside className="w-64 shrink-0 hidden md:block">
          <div className="sticky top-[calc(var(--navbar-h,73px)+16px)] p-5">
            <FilterPanel {...{ selectedCategories, selectedGrades, selectedFormats, freeOnly, setSelectedCategories, setSelectedGrades, setSelectedFormats, setFreeOnly, setPage }} />
          </div>
        </aside>
        <main className="flex-1 min-w-0 md:px-6 md:py-6">
          <h1 className="text-[#092040] text-xl md:text-2xl font-black mb-3 md:mb-4">{categoryListingHeading(listingCategory)}</h1>

          {/* PC：検索窓 */}
          <SearchField
            className="hidden md:flex mb-4"
            value={keyword}
            onChange={(value) => { setKeyword(value); if (page !== 1) setPage(1); }}
            onComposingChange={handleComposingChange}
            onSubmit={handleSearch}
          />

          {/* モバイル：検索窓（検索FABの表示判定に id を使う） */}
          <SearchField
            id="search-box"
            className="md:hidden mb-[3vw]"
            value={keyword}
            onChange={(value) => { setKeyword(value); if (page !== 1) setPage(1); }}
            onComposingChange={handleComposingChange}
            onSubmit={handleSearch}
          />

          {/* タグ絞り込み中の表示（絞り込みパネルにない条件なので、モバイルでも出す） */}
          {selectedTag && (
            <div className="flex flex-wrap gap-2 mb-3 items-center">
              <span className="text-xs text-[#092040]/60 font-bold">タグ</span>
              <button onClick={() => { setSelectedTag(""); setPage(1); }}
                aria-label={`タグ「${selectedTag}」の絞り込みを解除`}
                className={ACTIVE_FILTER_CHIP_CLASS}>
                {selectedTag} <span aria-hidden="true">×</span>
              </button>
            </div>
          )}

          {/* ⑤ アクティブフィルターチップ（PC） */}
          {activeFilterCount > 0 && (
            <div className="hidden md:flex flex-wrap gap-2 mb-3 items-center">
              {selectedCategories.map((cat) => (
                <button key={cat} onClick={() => toggleItem(selectedCategories, setSelectedCategories, cat)}
                  aria-label={`${cat}フィルターを解除`}
                  className={ACTIVE_FILTER_CHIP_CLASS}>
                  {cat} <span aria-hidden="true">×</span>
                </button>
              ))}
              {selectedGrades.map((g) => (
                <button key={g} onClick={() => toggleItem(selectedGrades, setSelectedGrades, g)}
                  aria-label={`${g}フィルターを解除`}
                  className={ACTIVE_FILTER_CHIP_CLASS}>
                  {g} <span aria-hidden="true">×</span>
                </button>
              ))}
              {selectedFormats.map((f) => (
                <button key={f} onClick={() => setSelectedFormats([])}
                  aria-label={`${f}フィルターを解除`}
                  className={ACTIVE_FILTER_CHIP_CLASS}>
                  {f} <span aria-hidden="true">×</span>
                </button>
              ))}
              {freeOnly && (
                <button onClick={() => setFreeOnly(false)}
                  aria-label="無料のみフィルターを解除"
                  className={ACTIVE_FILTER_CHIP_CLASS}>
                  無料のみ <span aria-hidden="true">×</span>
                </button>
              )}
              <button onClick={() => { setSelectedCategories([]); setSelectedGrades([]); setSelectedFormats([]); setFreeOnly(false); setSelectedTag(""); setPage(1); }}
                className="text-xs text-[#092040]/50 font-bold underline ml-1 text-link">すべてクリア</button>
            </div>
          )}

          {/* 件数表示 */}
          <ResultsCount count={filtered.length} />

          {/* ⑦ ページ切替トランジション + ⑥ カードfadeIn */}
          {paginated.length === 0 ? (
            <div className="bg-[#FFFFF0] rounded-2xl p-10 text-center">
              <div className="flex flex-col items-center gap-4">
                <p className="font-bold text-[#092040]">その活動、まだ載ってないかも🐝</p>
                <p className="text-sm text-gray-500">条件を変えて探してみよう</p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => { setSelectedCategories([]); setSelectedGrades([]); setSelectedFormats([]); setFreeOnly(false); setSelectedTag(""); setKeyword(""); updateFilters({ keyword: "", page: 1 }); }}
                    className={NAVY_ACTION_BUTTON_CLASS}
                  >
                    絞り込みをリセット
                  </button>
                  <a
                    href={LINE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${LINE_BUTTON_CLASS} sm:w-auto sm:px-7`}
                  >
                    <LineIcon />
                    {/* 狭い画面では「受け取る」の前でだけ折り返す（break-keep と組み合わせ） */}
                    <span>LINEで締切・新着通知を<wbr />受け取る</span>
                  </a>
                </div>
                <div className="mt-2 w-full">
                  <p className="text-xs text-gray-500 mb-3">他のカテゴリも見てみよう</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {CATEGORY_NAMES.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => { setSelectedCategories([cat]); setSelectedGrades([]); setSelectedFormats([]); setFreeOnly(false); setSelectedTag(""); setKeyword(""); updateFilters({ keyword: "", page: 1 }); }}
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

          {totalPages > 1 && (() => {
            const btnBase = "w-10 h-10 rounded-full font-bold transition-colors bg-[#FFFFF0] border-2 border-[#092040] text-[#092040] hover:bg-[#FCBC2A] hover:border-[#FCBC2A]";
            const btnActive = "w-10 h-10 rounded-full font-bold border-2 border-[#092040] bg-[#092040] text-white";
            const btnArrow = "w-10 h-10 rounded-full font-bold transition-colors bg-[#FFFFF0] border-2 border-[#092040] text-[#092040] hover:bg-[#FCBC2A] hover:border-[#FCBC2A] disabled:opacity-20 disabled:pointer-events-none flex items-center justify-center";
            const left = Math.max(1, page - 2);
            const right = Math.min(totalPages, page + 2);
            const windowPages = Array.from({ length: right - left + 1 }, (_, i) => left + i);
            return (
              <div className="flex justify-center items-center gap-2 pb-6">
                <button onClick={() => goToPage(Math.max(1, page - 1))} disabled={page === 1}
                  aria-label="前のページ" className={btnArrow}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#092040" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 6 9 12 15 18" />
                  </svg>
                </button>
                {left > 1 && (
                  <>
                    <button onClick={() => goToPage(1)} className={btnBase}>1</button>
                    {left > 2 && <span className="text-[#092040] font-bold px-1">…</span>}
                  </>
                )}
                {windowPages.map((p) => (
                  <button key={p} onClick={() => goToPage(p)} className={page === p ? btnActive : btnBase}>{p}</button>
                ))}
                {right < totalPages && (
                  <>
                    {right < totalPages - 1 && <span className="text-[#092040] font-bold px-1">…</span>}
                    <button onClick={() => goToPage(totalPages)} className={btnBase}>{totalPages}</button>
                  </>
                )}
                <button onClick={() => goToPage(Math.min(totalPages, page + 1))} disabled={page === totalPages}
                  aria-label="次のページ" className={btnArrow}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#092040" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 6 15 12 9 18" />
                  </svg>
                </button>
              </div>
            );
          })()}
        </main>
      </div>
      <Footer />
    </div>
  );
}

export default function SearchClient({ posts }: { posts: Post[] }) {
  const searchParams = useSearchParams();
  const [keyword, setKeyword] = useState(searchParams.get("q") ?? "");

  return (
    <>
      <Navbar />
      {/* useSearchParams の解決中も全画面ローディングを表示する。 */}
      <Suspense fallback={
        <div
          role="status"
          aria-busy="true"
          aria-live="polite"
          className="fixed inset-0 z-[999] flex items-center justify-center bg-[#FFFFF0]"
        >
          <LoadingIndicator />
        </div>
      }>
        <SearchInner posts={posts} keyword={keyword} setKeyword={setKeyword} />
      </Suspense>
    </>
  );
}
