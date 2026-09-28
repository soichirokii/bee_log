import Link from "next/link";

// タグのチップ（人気のタグ・詳細ページ共通）。クリックで探すページをそのタグで完全一致に絞り込む。
export default function TagChip({ tag }: { tag: string }) {
  return (
    <Link href={`/search?tag=${encodeURIComponent(tag)}`}
      className="bg-[#FCBC2A]/30 text-[#092040] font-bold text-sm px-4 py-2 hover:bg-[#FCBC2A] transition-colors">{tag}</Link>
  );
}
