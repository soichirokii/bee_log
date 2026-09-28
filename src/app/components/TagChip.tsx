import Link from "next/link";

// 人気タグのチップ。クリックでそのタグの検索結果へ。
export default function TagChip({ tag }: { tag: string }) {
  return (
    <Link href={`/search?q=${encodeURIComponent(tag)}`}
      className="bg-[#FCBC2A]/30 text-[#092040] font-bold text-sm px-4 py-2 hover:bg-[#FCBC2A] transition-colors">{tag}</Link>
  );
}
