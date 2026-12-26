"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { focusablesIn } from "@/lib/focusable";
import { createPortal, flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import type { Post } from "@/types/notion";
import { CATEGORY_NAMES, GRADES, FORMATS } from "@/constants/categories";
import { NAVY_BUTTON_CLASS } from "@/constants/buttons";
import { buildSearchUrl, countFilteredPosts, EMPTY_SEARCH_FILTERS, type SearchFilters } from "@/lib/search-filters";
import { DEADLINES_LABEL, monthOptionLabel, openDeadlineMonths } from "@/lib/deadline-months";
import { inertOthers } from "@/lib/inert-others";
import { useCloseRequest } from "@/lib/use-close-request";
import { track } from "@/lib/track";
import ArrowCapsule from "./ArrowCapsule";
import CloseButton from "./CloseButton";
import { DeadlineMonthPills } from "./DeadlineMonthLinks";
import FilterOptions from "./FilterOptions";
import SearchIcon from "./SearchIcon";
import { FAB_BASE_CLASS } from "./MobileSearchFab";

type Section = "keyword" | "categories" | "grades" | "month" | "advanced";

export default function MobileSearchOverlay({ posts, popularTags, filters = EMPTY_SEARCH_FILTERS, advanced = false }: { posts: Post[]; popularTags: string[]; filters?: SearchFilters; advanced?: boolean }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [viewport, setViewport] = useState<{ height: number; top: number } | null>(null);
  const [section, setSection] = useState<Section | null>("keyword");
  const [draft, setDraft] = useState<SearchFilters>(filters);
  const [capsuleVisible, setCapsuleVisible] = useState(true);
  const capsuleRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const composingRef = useRef(false);
  const count = useMemo(() => countFilteredPosts(posts, draft), [posts, draft]);
  const deadlineMonths = useMemo(() => openDeadlineMonths(posts), [posts]);
  // 絞り込みに出す月。共有された URL などで募集中の活動がない月を選んでいても、外せるように選択肢の最後へ足す
  const monthOptions = useMemo(
    () => !draft.month || deadlineMonths.some(({ month }) => month === draft.month)
      ? deadlineMonths
      : [...deadlineMonths, { month: draft.month, count: 0 }],
    [deadlineMonths, draft.month],
  );
  const activeCount = filters.categories.length + filters.grades.length + filters.formats.length + Number(filters.freeOnly) + Number(Boolean(filters.month)) + Number(Boolean(filters.tag));
  const update = (patch: Partial<SearchFilters>) => setDraft((current) => ({ ...current, ...patch, page: 1 }));
  const close = useCallback(() => {
    flushSync(() => setOpen(false));
    returnFocusRef.current?.focus({ preventScroll: true });
  }, []);
  const show = (trigger: HTMLElement) => {
    returnFocusRef.current = trigger;
    flushSync(() => { setDraft(filters); setSection("keyword"); setOpen(true); });
    // iOS でキーボードを出すため、タップと同じ処理内で focus する。
    inputRef.current?.focus({ preventScroll: true });
  };

  // Esc・端末の戻るボタンで閉じ、開いたボタンへフォーカスを戻す（close の中）
  useCloseRequest(open, close);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    const element = capsuleRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setCapsuleVisible(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!open || !dialogRef.current) return;
    const dialog = dialogRef.current;
    const root = document.documentElement;
    root.style.setProperty("--scrollbar-comp", `${window.innerWidth - root.clientWidth}px`);
    document.body.classList.add("menu-open");
    const restore = inertOthers([dialog]);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const items = focusablesIn(dialog);
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    const media = window.matchMedia("(min-width: 768px)");
    const onResize = () => { if (media.matches) close(); };
    document.addEventListener("keydown", onKeyDown);
    media.addEventListener("change", onResize);
    return () => {
      restore();
      document.body.classList.remove("menu-open");
      document.removeEventListener("keydown", onKeyDown);
      media.removeEventListener("change", onResize);
    };
  }, [open, close]);

  // ソフトキーボード表示中も、検索結果ボタンを可視領域の内側に保つ。
  useEffect(() => {
    const visualViewport = window.visualViewport;
    if (!open || !visualViewport) return;
    const updateViewport = () => setViewport({ height: visualViewport.height, top: visualViewport.offsetTop });
    updateViewport();
    visualViewport.addEventListener("resize", updateViewport);
    visualViewport.addEventListener("scroll", updateViewport);
    return () => {
      visualViewport.removeEventListener("resize", updateViewport);
      visualViewport.removeEventListener("scroll", updateViewport);
      setViewport(null);
    };
  }, [open]);

  const sections: { key: Section; title: string; summary: string }[] = [
    { key: "keyword", title: "何を探す？", summary: [draft.keyword, draft.tag].filter(Boolean).join("・") || "キーワード・タグ" },
    { key: "categories", title: "どんな活動？", summary: draft.categories.join("・") || "カテゴリ" },
    { key: "grades", title: "いま何年生？", summary: draft.grades.join("・") || "学年" },
    ...(advanced && monthOptions.length > 0 ? [{ key: "month" as const, title: "締切はいつ？", summary: draft.month ? monthOptionLabel(draft.month, monthOptions) : "締切の月" }] : []),
    ...(advanced ? [{ key: "advanced" as const, title: "形式・無料のみ", summary: [...draft.formats, ...(draft.freeOnly ? ["無料のみ"] : [])].join("・") || "指定なし" }] : []),
  ];

  return <>
    <button id="search-box" ref={capsuleRef} type="button" onClick={(event) => show(event.currentTarget)} aria-haspopup="dialog" aria-expanded={open}
      className="mb-4 flex w-full items-center gap-3 rounded-full border border-line bg-surface p-4 text-left text-navy md:hidden">
      <SearchIcon size={22} />
      <span className="min-w-0 flex-1"><span className="block font-bold">活動を探す</span><span className="block truncate text-xs text-navy">キーワード・カテゴリ・学年・締切の月</span></span>
      {activeCount > 0 && <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-navy px-2 text-xs font-bold text-white" aria-label={`選択中の条件${activeCount}件`}>{activeCount}</span>}
    </button>
    {!capsuleVisible && <button type="button" aria-label="活動を探す" onClick={(event) => show(event.currentTarget)}
      className={`${FAB_BASE_CLASS} mobile-fab fixed bottom-[calc(env(safe-area-inset-bottom,0px)+3.5rem)] right-4 z-50 md:hidden`}><SearchIcon size={22} /></button>}
    {mounted && createPortal(
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="mobile-search-title" aria-hidden={!open} inert={!open}
        style={open && viewport ? { height: viewport.height, top: viewport.top, bottom: "auto" } : undefined}
        className={`mobile-search-overlay fixed inset-0 z-[100] flex flex-col bg-[#FFFFF0] text-navy ${open ? "mobile-search-overlay--open" : ""}`}>
        <div className="flex shrink-0 items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
          <h2 id="mobile-search-title" className="text-xl font-black">活動を探す</h2><CloseButton label="検索を閉じる" onClick={close} />
        </div>
        <form action="/search" role="search" className="flex min-h-0 flex-1 flex-col" onSubmit={(event) => {
          event.preventDefault();
          if (composingRef.current) return;
          void track("filter_apply", { metadata: { ...draft, source: advanced ? "search_ui" : "top_search" } });
          router.push(buildSearchUrl(draft));
          close();
        }}>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-2">
            {sections.map(({ key, title, summary }) => <section key={key} className="rounded-card border border-line bg-surface p-4">
              <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 text-left" aria-expanded={section === key} aria-controls={`mobile-search-${key}`} onClick={() => setSection(section === key ? null : key)}>
                <span className="font-bold">{title}</span><span className="max-w-[50%] truncate text-xs text-navy">{summary}</span>
              </button>
              <div id={`mobile-search-${key}`} inert={section !== key} className={`search-accordion ${section === key ? "search-accordion--open" : ""}`}>
                <div className="-mx-4 overflow-hidden"><div className="px-4 pt-3">
                  {key === "keyword" ? <div className="space-y-4"><input ref={inputRef} type="search" name="q" aria-label="活動を検索" enterKeyHint="search" value={draft.keyword} placeholder="活動名、スキル、主催者など"
                    onChange={(event) => update({ keyword: event.target.value })}
                    onCompositionStart={() => { composingRef.current = true; }} onCompositionEnd={() => { composingRef.current = false; }}
                    onKeyDown={(event) => { if (event.key === "Enter" && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) event.preventDefault(); }}
                    className="w-full rounded-full border border-line bg-[#FFFFF0] px-4 py-3 text-base font-bold placeholder:font-normal placeholder:text-navy" />
                    {/* トップでは月ごとのまとめページへのリンクを出す（探すページでは下の「締切はいつ？」で絞り込む）。キーボードが出ていても見えるよう、入力欄のすぐ下に置く */}
                    {!advanced && deadlineMonths.length > 0 && <nav aria-labelledby="mobile-search-months">
                      <p id="mobile-search-months" className="mb-0.5 text-sm font-bold">{DEADLINES_LABEL}</p>
                      <DeadlineMonthPills months={deadlineMonths} scroll onNavigate={close} />
                    </nav>}
                    {popularTags.length > 0 && <FilterOptions label="人気のタグ" options={popularTags} selected={draft.tag ? [draft.tag] : []} multiple={false} onChange={([tag = ""]) => update({ tag })} />}</div>
                  : key === "categories" ? <FilterOptions label="カテゴリ" options={CATEGORY_NAMES} selected={draft.categories} onChange={(categories) => update({ categories })} />
                  : key === "grades" ? <FilterOptions label="対象学年" options={GRADES} selected={draft.grades} onChange={(grades) => update({ grades })} />
                  : key === "month" ? <FilterOptions label="締切の月" options={monthOptions.map(({ month }) => month)} labelOf={(month) => monthOptionLabel(month, monthOptions)} selected={draft.month ? [draft.month] : []} multiple={false} onChange={([month = ""]) => update({ month })} />
                  : <div className="space-y-4"><FilterOptions label="形式" options={FORMATS} selected={draft.formats} multiple={false} onChange={(formats) => update({ formats })} />
                    <button type="button" role="switch" aria-checked={draft.freeOnly} onClick={() => update({ freeOnly: !draft.freeOnly })} className={`min-h-11 rounded-full border px-4 ${draft.freeOnly ? "border-navy bg-navy text-white" : "border-line text-navy"}`}>無料のみ</button></div>}
                </div></div>
              </div>
            </section>)}
            {/* 人気のタグにないタグ（詳細ページのタグから来たときなど）は、上のボタンで外せないのでここで外す */}
            {draft.tag && !popularTags.includes(draft.tag) && <button type="button" onClick={() => update({ tag: "" })} className="text-link text-sm">タグ「{draft.tag}」を解除</button>}
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button type="button" className="text-link min-h-11 text-sm font-bold" onClick={() => setDraft(EMPTY_SEARCH_FILTERS)}>すべてクリア</button>
            <button type="submit" className={NAVY_BUTTON_CLASS}><span aria-live="polite">{count}件を見る</span><ArrowCapsule direction="right" tone="honey" /></button>
          </div>
        </form>
      </div>, document.body)}
  </>;
}
