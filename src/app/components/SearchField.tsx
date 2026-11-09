"use client";

import SearchIcon from "./SearchIcon";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  // 日本語入力の変換が始まった・確定したとき（検索語の記録を変換中に走らせないため）
  onComposingChange?: (composing: boolean) => void;
  id?: string;
  className?: string;
};

// トップ・検索ページ共通の検索窓。
// form の送信に任せることで、日本語入力の変換確定の Enter では検索が走らない。
// action と name は、JS の読み込み前に送信されても /search?q= に進むためのもの
export default function SearchField({ value, onChange, onSubmit, onComposingChange, id, className = "" }: Props) {
  return (
    <form
      id={id}
      role="search"
      action="/search"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className={`flex items-center bg-[#FFFFF0] border-[3px] border-[#092040] rounded-2xl pl-5 pr-2 py-2 gap-3 ${className}`}
    >
      <SearchIcon size={18} strokeWidth={2} className="opacity-40 shrink-0" />
      <input
        type="search"
        name="q"
        enterKeyHint="search"
        aria-label="活動を検索"
        placeholder="活動名、スキル、主催者などで検索..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onCompositionStart={() => onComposingChange?.(true)}
        onCompositionEnd={() => onComposingChange?.(false)}
        className="flex-1 min-w-0 border-none text-base md:text-sm text-[#092040] placeholder-[#092040]/50 bg-transparent"
      />
      <button
        type="submit"
        className="bg-[#FCBC2A] text-[#092040] font-bold text-sm px-5 py-2 rounded-[10px] border-2 border-[#092040] shrink-0 transition-transform duration-fast ease-enter active:scale-[0.96] motion-reduce:transform-none"
      >
        検索
      </button>
    </form>
  );
}
