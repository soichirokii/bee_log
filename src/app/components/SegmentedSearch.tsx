"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CATEGORY_NAMES, GRADES } from "@/constants/categories";
import { buildSearchUrl } from "@/lib/search-filters";
import { track } from "@/lib/track";
import FilterOptions from "./FilterOptions";
import SearchIcon from "./SearchIcon";

type Segment = "categories" | "grades";

export default function SegmentedSearch({ keyword, onKeywordChange }: { keyword: string; onKeywordChange: (value: string) => void }) {
  const router = useRouter();
  const [categories, setCategories] = useState<string[]>([]);
  const [grades, setGrades] = useState<string[]>([]);
  const [open, setOpen] = useState<Segment | null>(null);
  const rootRef = useRef<HTMLFormElement>(null);
  const triggerRefs = useRef<Partial<Record<Segment, HTMLButtonElement | null>>>({});
  const composingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const close = () => { setOpen(null); triggerRefs.current[open]?.focus(); };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close(); }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <form ref={rootRef} role="search" action="/search" className="relative mb-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (composingRef.current) return;
        if (categories.length || grades.length) void track("filter_apply", { metadata: { categories, grades, source: "top_search" } });
        router.push(buildSearchUrl({ keyword, categories, grades }));
      }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null); }}>
      <input type="hidden" name="q" value={keyword} />
      {categories.length > 0 && <input type="hidden" name="category" value={categories.join(",")} />}
      {grades.length > 0 && <input type="hidden" name="grade" value={grades.join(",")} />}
      <div className="flex items-center rounded-full border border-line bg-surface p-2">
        <label className="min-w-0 flex-[2] border-r border-line px-4 py-2 text-navy">
          <span className="block text-xs font-bold">活動を探す</span>
          <input type="search" aria-label="活動を検索" value={keyword}
            onChange={(event) => onKeywordChange(event.target.value)}
            placeholder="活動名・スキル・主催者"
            onCompositionStart={() => { composingRef.current = true; }}
            onCompositionEnd={() => { composingRef.current = false; }}
            onKeyDown={(event) => { if (event.key === "Enter" && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) event.preventDefault(); }}
            className="w-full min-w-0 bg-transparent text-sm text-navy font-bold placeholder:font-normal placeholder:text-navy" />
        </label>
        {(["categories", "grades"] as const).map((segment) => (
          <button key={segment} type="button" ref={(element) => { triggerRefs.current[segment] = element; }}
            aria-expanded={open === segment} aria-controls={`top-search-${segment}`}
            onClick={() => setOpen(open === segment ? null : segment)}
            className={`min-w-0 flex-1 px-4 py-2 text-left text-navy ${segment !== "grades" ? "border-r border-line" : ""}`}>
            <span className="block text-xs font-bold">{segment === "categories" ? "カテゴリ" : "学年"}</span>
            <span className={`block truncate text-sm text-navy ${(segment === "categories" ? categories : grades).length > 0 ? "font-bold" : ""}`}>{segment === "categories" ? categories.join("・") || "どんな活動？" : grades.join("・") || "いま何年生？"}</span>
          </button>
        ))}
        <button type="submit" aria-label="検索" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy text-yellow">
          <SearchIcon size={22} className="stroke-yellow" />
        </button>
      </div>
      {(["categories", "grades"] as const).map((segment) => (
        <div key={segment} id={`top-search-${segment}`} inert={open !== segment}
          className={`search-popover absolute left-0 right-0 top-full z-30 mt-2 rounded-card border border-line bg-surface p-5 shadow-card ${open === segment ? "search-popover--open" : ""}`}>
          {segment === "categories" ? (
            <FilterOptions label="カテゴリ" options={CATEGORY_NAMES} selected={categories} onChange={setCategories} />
          ) : (
            <FilterOptions label="対象学年" options={GRADES} selected={grades} onChange={setGrades} />
          )}
        </div>
      ))}
    </form>
  );
}
