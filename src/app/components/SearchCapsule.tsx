"use client";

import { useRef } from "react";
import SearchIcon from "./SearchIcon";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onComposingChange?: (composing: boolean) => void;
  id?: string;
  className?: string;
};

export default function SearchCapsule({ value, onChange, onSubmit, onComposingChange, id, className = "" }: Props) {
  const composingRef = useRef(false);
  return (
    <form id={id} role="search" action="/search" method="get"
      onSubmit={(event) => {
        event.preventDefault();
        if (!composingRef.current) onSubmit();
      }}
      className={`flex items-center gap-3 rounded-full border border-line bg-surface p-2 pl-5 ${className}`}>
      <input type="search" name="q" enterKeyHint="search" aria-label="活動を検索"
        placeholder="活動名、スキル、主催者などで検索..." value={value}
        onChange={(event) => onChange(event.target.value)}
        onCompositionStart={() => { composingRef.current = true; onComposingChange?.(true); }}
        onCompositionEnd={() => { composingRef.current = false; onComposingChange?.(false); }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)) event.preventDefault();
        }}
        className="min-w-0 flex-1 bg-transparent text-base text-navy font-bold placeholder:font-normal placeholder:text-navy" />
      <button type="submit" aria-label="検索" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy text-yellow">
        <SearchIcon size={22} className="stroke-yellow" />
      </button>
    </form>
  );
}
