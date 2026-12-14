import type { MouseEvent, ReactNode } from "react";

const BASE_CLASS = "w-10 h-10 rounded-full font-bold border-2 border-[#092040] flex items-center justify-center";
const LINK_CLASS = `${BASE_CLASS} transition-colors bg-[#FFFFF0] text-[#092040] hover:bg-[#FCBC2A] hover:border-[#FCBC2A]`;
const CURRENT_CLASS = `${BASE_CLASS} bg-[#092040] text-white`;
const DISABLED_CLASS = `${BASE_CLASS} bg-[#FFFFF0] opacity-20`;

// 現在のページの前後に並べるページ番号の数
const NEIGHBORS = 2;

type PaginationProps = {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
  onNavigate: (page: number) => void;
};

// 新しいタブで開くなどの操作は、ブラウザに任せる
function isPlainClick(e: MouseEvent): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

function ArrowIcon({ points }: { points: string }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#092040" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points={points} />
    </svg>
  );
}

// 探すページのページ送り。検索エンジンや AI は JavaScript のボタンを押せないので、リンク（<a href>）で出す。
// ふつうのクリックは onNavigate でカードの切り替えの動きを付けて移動する
export default function Pagination({ page, totalPages, hrefFor, onNavigate }: PaginationProps) {
  if (totalPages <= 1) return null;

  const left = Math.max(1, page - NEIGHBORS);
  const right = Math.min(totalPages, page + NEIGHBORS);
  const windowPages = Array.from({ length: Math.max(0, right - left + 1) }, (_, i) => left + i);

  const pageLink = (target: number, children: ReactNode, label: string) => (
    <a
      key={label}
      href={hrefFor(target)}
      aria-label={label}
      className={LINK_CLASS}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        onNavigate(target);
      }}
    >
      {children}
    </a>
  );
  const numberLink = (target: number) => pageLink(target, target, `${target}ページ目`);
  const arrow = (target: number, label: string, points: string) =>
    target < 1 || target > totalPages
      ? <span aria-hidden="true" className={DISABLED_CLASS}><ArrowIcon points={points} /></span>
      : pageLink(target, <ArrowIcon points={points} />, label);

  return (
    <nav aria-label="ページ送り" className="flex justify-center items-center gap-2 pb-6">
      {arrow(page - 1, "前のページ", "15 6 9 12 15 18")}
      {left > 1 && (
        <>
          {numberLink(1)}
          {left > 2 && <span className="text-[#092040] font-bold px-1">…</span>}
        </>
      )}
      {windowPages.map((p) =>
        p === page
          ? <span key={p} aria-current="page" aria-label={`${p}ページ目`} role="link" aria-disabled="true" className={CURRENT_CLASS}>{p}</span>
          : numberLink(p)
      )}
      {right < totalPages && (
        <>
          {right < totalPages - 1 && <span className="text-[#092040] font-bold px-1">…</span>}
          {numberLink(totalPages)}
        </>
      )}
      {arrow(page + 1, "次のページ", "9 6 15 12 9 18")}
    </nav>
  );
}
