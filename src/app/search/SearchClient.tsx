"use client";

import { useState, useMemo, useEffect, useRef, useCallback, useSyncExternalStore, type CSSProperties } from "react";
import { prefersReducedMotion, readDurationToken, usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { LINE_BUTTON_CLASS, NAVY_ACTION_BUTTON_CLASS } from "@/constants/buttons";
import LineIcon from "../components/LineIcon";
import { useSearchParams } from "next/navigation";
import { Post } from "@/types/notion";
import { useRouter } from "next/navigation";
import Pagination from "./Pagination";
import Footer from "../components/Footer";
import Navbar from "../components/Navbar";
import ActivityCard from "../components/ActivityCard";
import MobileSearchOverlay from "../components/MobileSearchOverlay";
import SearchCapsule from "../components/SearchCapsule";
import FilterOptions from "../components/FilterOptions";
import FreeOnlySwitch from "../components/FreeOnlySwitch";
import TagChip from "../components/TagChip";
import LineLink from "@/app/components/LineLink";
import { CATEGORY_NAMES, CATEGORY_TAG_CLASS, GRADES, FORMATS } from "@/constants/categories";
import { readSearchFilters, buildSearchUrl, filterPosts, SEARCH_PAGE_SIZE, type SearchFilters } from "@/lib/search-filters";
import { categoryListingHeading, categoryListingIntro, isListingCategory } from "@/lib/seo";
import { fullMonthLabel, monthLabel, openDeadlineMonths, type DeadlineMonth } from "@/lib/deadline-months";
import { track, trackSearch } from "@/lib/track";

/* ⑥ スクロールfadeInラッパー */
const subscribeNothing = () => () => {};
// サーバーの HTML を引き継ぐ描画（hydration）では false、そのあと新しく作られたときは true
const useIsClientMount = () => useSyncExternalStore(subscribeNothing, () => true, () => false);

// カード一覧（ul）の直下に置く li。グリッドアイテムを兼ねる。
// HTML に入っているカードは見える状態で出す（JS が動く前の最初の描画で一覧を空にしない）。JS が動いたら、
// 画面外のカードだけを動かさずに隠し、画面に入ったら出す。絞り込みやページ送りで作り直したカードは透明から出す
function FadeInCard({ children, index = 0 }: { children: React.ReactNode; index?: number }) {
  const ref = useRef<HTMLLIElement>(null);
  const isClientMount = useIsClientMount();
  // 最初の値だけ使う（hydration のあとで isClientMount が true に変わっても、見えているカードは隠さない）
  const [visible, setVisible] = useState(() => !isClientMount);
  const [instant, setInstant] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInstant(false);
          setVisible(true);
          obs.disconnect();
        } else {
          // 画面外なので見た目は変わらない。消える動きを出さないよう、遷移なしで隠す
          setInstant(true);
          setVisible(false);
        }
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    // 動きは globals.css の .fade-in-card（--i で少しずつ遅らせる）
    <li
      ref={ref}
      className="fade-in-card"
      data-visible={visible ? "" : undefined}
      data-instant={instant ? "" : undefined}
      style={{ "--i": index } as CSSProperties}
    >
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

// 入力がこれだけ止まったら、その語で検索したとみなして記録する
const SEARCH_IDLE_MS = 1500;

const filterMetadata = ({ categories, grades, formats, freeOnly, month, tag }: SearchFilters) => ({ categories, grades, formats, freeOnly, month, tag });

// 絞り込みの選択肢に出す月の名前（"1月"）。見出しが「締切の月」なので「締切」は付けない
const monthName = (month: string) => `${Number(month.slice(5, 7))}月`;

type FilterPanelProps = {
  selectedCategories: string[]; selectedGrades: string[]; selectedFormats: string[]; freeOnly: boolean;
  months: DeadlineMonth[]; selectedMonth: string; setSelectedMonth: (value: string) => void;
  setSelectedCategories: (value: string[]) => void; setSelectedGrades: (value: string[]) => void;
  setSelectedFormats: (value: string[]) => void; setFreeOnly: (value: boolean) => void; setPage: (value: number) => void;
};
function FilterPanel({ selectedCategories, selectedGrades, selectedFormats, freeOnly, months, selectedMonth, setSelectedMonth, setSelectedCategories, setSelectedGrades, setSelectedFormats, setFreeOnly, setPage }: FilterPanelProps) {
  return (
    <div className="bg-[#FFFFF0] p-5">
      <h2 className="font-bold text-navy text-lg mb-4">絞り込み検索</h2>
      {months.length > 0 && (
        <div className="mb-5">
          <FilterOptions label="締切の月" options={months.map(({ month }) => monthName(month))} multiple={false}
            selected={selectedMonth ? [monthName(selectedMonth)] : []}
            onChange={([name]) => setSelectedMonth(months.find(({ month }) => monthName(month) === name)?.month ?? "")} />
        </div>
      )}
      <div className="mb-5"><FilterOptions label="カテゴリ" options={CATEGORY_NAMES} selected={selectedCategories} onChange={setSelectedCategories} /></div>
      <div className="mb-5"><FilterOptions label="対象学年" options={GRADES} selected={selectedGrades} onChange={setSelectedGrades} /></div>
      <div className="mb-5"><FilterOptions label="形式" options={FORMATS} selected={selectedFormats} onChange={setSelectedFormats} multiple={false} /></div>
      <FreeOnlySwitch checked={freeOnly} onChange={(value) => { setFreeOnly(value); setPage(1); }} />
    </div>
  );

}

function SearchInner({ posts, popularTags, keyword, setKeyword }: {
  posts: Post[];
  popularTags: string[];
  keyword: string;
  setKeyword: (v: string) => void;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const filters = useMemo(() => readSearchFilters(searchParams), [searchParams]);
  const { categories: selectedCategories, grades: selectedGrades, formats: selectedFormats,
    freeOnly, month: selectedMonth, tag: selectedTag, page } = filters;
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
  const setSelectedMonth = (month: string) => updateFilters({ month });
  const setSelectedTag = (tag: string) => updateFilters({ tag });
  const setPage = (page: number) => updateFilters({ page });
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
  const paginated = filtered.slice((page - 1) * SEARCH_PAGE_SIZE, page * SEARCH_PAGE_SIZE);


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

      <div className="flex flex-1 min-w-0 gap-6 px-[5vw] md:px-0 py-[4vw] md:py-0">
        <aside className="w-64 shrink-0 hidden md:block">
          {/* 画面より長くなるので、下の条件まで届くように中だけスクロールさせる */}
          <div className="sticky top-sticky max-h-[calc(100dvh-var(--sticky-top))] overflow-y-auto p-5">
            <FilterPanel months={deadlineMonths} {...{ selectedCategories, selectedGrades, selectedFormats, freeOnly, selectedMonth, setSelectedMonth, setSelectedCategories, setSelectedGrades, setSelectedFormats, setFreeOnly, setPage }} />
          </div>
        </aside>
        <main className="flex-1 min-w-0 md:px-6 md:py-6">
          <h1 className={`text-[#092040] text-xl md:text-2xl font-black ${listingIntro ? "mb-2" : "mb-3 md:mb-4"}`}>{categoryListingHeading(listingCategory)}</h1>
          {/* カテゴリ一覧の導入文（書き分けたカテゴリだけ）。見出しと検索窓の間隔は、導入文がないときと同じ */}
          {listingIntro && <p className="text-navy-sub text-sm leading-relaxed mb-3 md:mb-4">{listingIntro}</p>}

          {/* PC：検索窓 */}
          <SearchCapsule
            className="hidden md:flex mb-4"
            value={keyword}
            onChange={(value) => { setKeyword(value); if (page !== 1) setPage(1); }}
            onComposingChange={handleComposingChange}
            onSubmit={handleSearch}
          />

          <MobileSearchOverlay posts={posts} popularTags={popularTags} filters={filters} advanced />

          {/* PC：タグ。スマホでは検索画面（MobileSearchOverlay）の中に出す */}
          {popularTags.length > 0 && (
            <div role="group" className="mb-5 hidden flex-wrap items-center gap-2 md:flex" aria-label="人気のタグ">
              <span className="text-xs font-bold text-navy-sub">人気のタグ</span>
              {popularTags.map((tag) => <TagChip key={tag} tag={tag} />)}
            </div>
          )}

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

          {/* 締切の月で絞り込み中の表示（スマホの検索画面にない条件なので、共有された URL から開いたときに外せるようにする） */}
          {selectedMonth && (
            <div className="flex md:hidden flex-wrap gap-2 mb-3 items-center">
              <button onClick={() => setSelectedMonth("")}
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
              {selectedMonth && (
                <button onClick={() => setSelectedMonth("")}
                  aria-label={`${fullMonthLabel(selectedMonth)}の絞り込みを解除`}
                  className={ACTIVE_FILTER_CHIP_CLASS}>
                  {monthLabel(selectedMonth)} <span aria-hidden="true">×</span>
                </button>
              )}
              {freeOnly && (
                <button onClick={() => setFreeOnly(false)}
                  aria-label="無料のみフィルターを解除"
                  className={ACTIVE_FILTER_CHIP_CLASS}>
                  無料のみ <span aria-hidden="true">×</span>
                </button>
              )}
              <button onClick={() => { setSelectedCategories([]); setSelectedGrades([]); setSelectedFormats([]); setFreeOnly(false); setSelectedMonth(""); setSelectedTag(""); setPage(1); }}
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
                <p className="text-sm text-navy-sub">条件を変えて探してみよう</p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => { setSelectedCategories([]); setSelectedGrades([]); setSelectedFormats([]); setFreeOnly(false); setSelectedMonth(""); setSelectedTag(""); setKeyword(""); updateFilters({ keyword: "", page: 1 }); }}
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
                  <p className="text-xs text-navy-sub mb-3">他のカテゴリも見てみよう</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {CATEGORY_NAMES.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => { setSelectedCategories([cat]); setSelectedGrades([]); setSelectedFormats([]); setFreeOnly(false); setSelectedMonth(""); setSelectedTag(""); setKeyword(""); updateFilters({ keyword: "", page: 1 }); }}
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
