"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { buildSearchUrl } from "@/lib/search-filters";
import { useCloseRequest } from "@/lib/use-close-request";
import CloseButton from "./CloseButton";
import SearchIcon from "./SearchIcon";

const QUICK_SEARCH_ID = "nav-quick-search";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; scrolled: boolean };

// PC のナビに出る検索。スクロールすると開くボタンが出て、押すとナビの中に入力欄が出る
export default function NavQuickSearch({ open, onOpenChange, scrolled }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [keyword, setKeyword] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // ページを移ったとき・上まで戻ったときは、入力を消して閉じる
  useEffect(() => {
    onOpenChange(false);
    setKeyword("");
  }, [pathname, scrolled, onOpenChange]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const submit = () => {
    if (!keyword.trim()) return;
    router.push(buildSearchUrl(keyword));
  };

  const close = () => {
    onOpenChange(false);
    setKeyword("");
    // 閉じたパネルは inert になるので、フォーカスを開くボタンへ戻す
    if (open) toggleRef.current?.focus();
  };

  useCloseRequest(open, close);

  return (
    // スクロール前は隠しておき、出入りともにフェード＋縮小で動かす（マウントし直さない）
    <div
      inert={!scrolled}
      className={`relative ml-auto flex items-center shrink-0 transition-[opacity,transform] duration-base motion-reduce:transition-none ${
        scrolled ? "opacity-100 scale-100 ease-enter" : "opacity-0 scale-75 pointer-events-none ease-exit"
      }`}
    >
      <form
        id={QUICK_SEARCH_ID}
        role="search"
        action="/search"
        inert={!open}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className={`absolute top-1/2 right-[3.25rem] w-[220px] flex items-center overflow-hidden -translate-y-1/2 transition-[transform,opacity] duration-slow motion-reduce:transition-none ${
          open
            ? "translate-x-0 opacity-100 pointer-events-auto ease-enter"
            : "translate-x-2 opacity-0 pointer-events-none ease-exit"
        }`}
      >
        <input
          ref={inputRef}
          type="search"
          name="q"
          enterKeyHint="search"
          aria-label="活動を検索"
          placeholder="検索"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229)) e.preventDefault();
          }}
          className="w-[190px] shrink-0 text-sm text-[#092040] font-bold placeholder:font-normal placeholder:text-navy bg-transparent border-0 border-b-2 border-[#092040] py-1"
        />
        <CloseButton onClick={close} label="検索を閉じる" />
      </form>
      <button
        ref={toggleRef}
        type="button"
        aria-label={open ? "検索を閉じる" : "検索を開く"}
        aria-expanded={open}
        aria-controls={QUICK_SEARCH_ID}
        onClick={() => (open ? close() : onOpenChange(true))}
        className="w-11 h-11 flex items-center justify-center rounded-full bg-[#FCBC2A] border-2 border-[#092040] shadow-[0_3px_0_#092040] shrink-0 transition-transform duration-press ease-enter active:scale-press"
      >
        <SearchIcon />
      </button>
    </div>
  );
}
