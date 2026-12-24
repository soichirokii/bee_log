"use client";

import { useEffect, useState } from "react";
import ActivityCard from "@/app/components/ActivityCard";
import FilterOptions from "@/app/components/FilterOptions";
import FreeOnlySwitch from "@/app/components/FreeOnlySwitch";
import { CATEGORY_NAMES, FORMATS, matchesFormat } from "@/constants/categories";
import { formatDeadlineWithYear } from "@/lib/date";
import { groupByDeadlineDate, shortIntro, TARGET_GRADES } from "@/lib/deadline-months";
import { buildSearchUrl, filterPosts, readSearchFilters, type SearchFilters } from "@/lib/search-filters";
import { track } from "@/lib/track";
import type { Post } from "@/types/notion";

const NO_FILTERS: SearchFilters = { keyword: "", categories: [], grades: [], formats: [], freeOnly: false, month: "", tag: "", page: 1 };
const MOBILE_FILTER_ID = "activities-filter";

type Props = {
  posts: Post[];
  intro: React.ReactNode;
  /** 絞り込んで0件のときの「この条件に合う〇〇はありません。」に入れる言葉 */
  subject: string;
  /** 計測で、どのページの絞り込みかを分ける */
  source: "deadline_month" | "topic";
  hideGradeFilter?: boolean;
};

// 締切月のまとめと条件別のまとめで使う、締切日ごとに並べた一覧と絞り込み。
// サーバーの HTML には必ず全件を入れる（検索エンジンや AI が JS なしで読めるように）。
// そのため useSearchParams は使わず、URL の絞り込み条件は表示したあとに読み取って反映する。
export default function ActivitiesByDeadline({ posts, intro, subject, source, hideGradeFilter = false }: Props) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [panelOpen, setPanelOpen] = useState(false);

  // 共有 URL・記事から戻ったときに、絞り込みを元に戻す
  useEffect(() => {
    const { categories, grades, formats, freeOnly } = readSearchFilters(new URLSearchParams(window.location.search));
    if (categories.length || grades.length || formats.length || freeOnly) {
      setFilters({ ...NO_FILTERS, categories, grades, formats, freeOnly });
    }
  }, []);

  const applyFilters = (next: SearchFilters) => {
    setFilters(next);
    // 条件の書き方は探すページの URL と同じにして、パスだけ今のページにする。utm などほかのパラメータは残さない
    const query = buildSearchUrl(next).split("?")[1];
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
    const { categories, grades, formats, freeOnly } = next;
    void track("filter_apply", { metadata: { categories, grades, formats, freeOnly, source } });
  };
  const update = (patch: Partial<SearchFilters>) => applyFilters({ ...filters, ...patch });

  const shown = filterPosts(posts, filters);
  const withoutDeadline = shown.filter((post) => !post.deadline);
  const activeCount = filters.categories.length + filters.grades.length + filters.formats.length + Number(filters.freeOnly);

  // 1件もない選択肢は、押しても0件になるだけなので出さない
  const categories = CATEGORY_NAMES.filter((name) => posts.some((post) => post.category === name));
  const grades = hideGradeFilter ? [] : TARGET_GRADES.filter((name) => posts.some((post) => post.targetGrade.includes(name)));
  const formats = FORMATS.filter((name) => posts.some((post) => matchesFormat(name, post.format)));

  const filterPanel = (
    <div className="space-y-5">
      <FilterOptions label="カテゴリ" options={categories} selected={filters.categories} onChange={(value) => update({ categories: value })} />
      {grades.length > 0 && <FilterOptions label="対象学年" options={grades} selected={filters.grades} onChange={(value) => update({ grades: value })} />}
      <FilterOptions label="形式" options={formats} selected={filters.formats} multiple={false} onChange={(value) => update({ formats: value })} />
      <FreeOnlySwitch checked={filters.freeOnly} onChange={(value) => update({ freeOnly: value })} />
    </div>
  );
  // 1件だけのときは絞り込む意味がないので出さない。JS が無効なときも押せないので隠す
  const showFilters = posts.length > 1;

  return (
    <div className="flex">
      {showFilters && (
        <aside aria-label="絞り込み" className="hidden w-72 shrink-0 md:block [@media(scripting:none)]:!hidden">
          <div className="sticky top-sticky py-8 pl-16">
            <h2 className="mb-4 text-lg font-bold text-navy">絞り込み</h2>
            {filterPanel}
          </div>
        </aside>
      )}

      <main className={`min-w-0 flex-1 px-[5vw] py-6 md:py-8 md:pr-16 ${showFilters ? "md:pl-10" : "md:pl-16"}`}>
        {intro}

        {showFilters && (
          <div className="mt-5 rounded-card border border-line bg-surface md:hidden [@media(scripting:none)]:hidden">
            <button type="button" aria-expanded={panelOpen} aria-controls={MOBILE_FILTER_ID} onClick={() => setPanelOpen(!panelOpen)}
              className="flex min-h-14 w-full items-center justify-between gap-3 rounded-card px-4 text-left font-bold text-navy">
              絞り込む
              <span className="text-xs font-normal text-navy-sub">{activeCount > 0 ? `${activeCount}件選択中` : hideGradeFilter ? "カテゴリ・形式・無料" : "カテゴリ・学年・形式・無料"}</span>
            </button>
            <div id={MOBILE_FILTER_ID} inert={!panelOpen} className={`search-accordion ${panelOpen ? "search-accordion--open" : ""}`}>
              <div className="overflow-hidden"><div className="px-4 pb-5 pt-1">{filterPanel}</div></div>
            </div>
          </div>
        )}

        <div className="mt-4 flex min-h-11 items-center justify-between gap-4">
          <p aria-live="polite" className="text-sm font-bold text-navy">{shown.length} 件の活動</p>
          {activeCount > 0 && (
            <button type="button" onClick={() => applyFilters(NO_FILTERS)} className="text-link min-h-11 text-sm font-bold text-navy underline">
              すべてクリア
            </button>
          )}
        </div>

        {shown.length === 0 && (
          <p className="border-t border-line py-12 text-center font-bold text-navy">この条件に合う{subject}はありません。</p>
        )}
        {groupByDeadlineDate(shown).map(({ date, posts: dayPosts }) => {
          const [year, month, day] = date.split("-").map(Number);
          return (
            <section key={date} aria-labelledby={`day-${date}`} className="flex flex-col gap-3 border-t border-line py-6 md:flex-row md:gap-6">
              <div className="flex items-center gap-3 self-start md:sticky md:top-sticky md:w-24 md:flex-col md:items-start">
                {/* 記事ページの締切と同じ日めくり */}
                <div aria-hidden="true" className="w-16 shrink-0 overflow-hidden rounded-card border border-line text-center text-navy md:w-20">
                  <div className="bg-yellow py-1 text-xs font-bold md:text-sm">{month}月</div>
                  <div className="bg-surface py-1.5 text-2xl font-black md:py-2 md:text-3xl">{day}</div>
                </div>
                <h2 id={`day-${date}`} className="whitespace-nowrap text-base font-black text-navy md:text-sm">
                  <span className="sr-only">{year}年</span>
                  {formatDeadlineWithYear(date).replace(/^\d+年/, "")}
                  <span className="sr-only">締切</span>
                </h2>
              </div>
              <ul className="grid min-w-0 flex-1 gap-4">
                {dayPosts.map((post) => (
                  <li key={post.id}><ActivityCard post={post} layout="wide" intro={shortIntro(post.summary)} /></li>
                ))}
              </ul>
            </section>
          );
        })}
        {withoutDeadline.length > 0 && (
          <section aria-labelledby="no-deadline" className="flex flex-col gap-3 border-t border-line py-6 md:flex-row md:gap-6">
            <h2 id="no-deadline" className="text-base font-black text-navy md:w-24 md:shrink-0 md:text-sm">締切の記載なし</h2>
            <ul className="grid min-w-0 flex-1 gap-4">
              {withoutDeadline.map((post) => (
                <li key={post.id}><ActivityCard post={post} layout="wide" intro={shortIntro(post.summary)} /></li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
