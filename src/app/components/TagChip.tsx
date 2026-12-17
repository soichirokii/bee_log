"use client";

import Link from "next/link";
import { buildSearchUrl } from "@/lib/search-filters";
import { track } from "@/lib/track";
import { CHIP_PRESS_CLASS } from "@/constants/buttons";

// タグのチップ（人気のタグ・詳細ページ共通）。押すと少し縮む。クリックで探すページをそのタグで完全一致に絞り込む。
// 検索画面で手で選んだタグ（source: search_ui）と区別できるよう、押したことを tag_link として記録する
export default function TagChip({ tag }: { tag: string }) {
  return (
    <Link href={buildSearchUrl({ tag })}
      onClick={() => track("filter_apply", { metadata: { tag, source: "tag_link" } })}
      className={`rounded-full bg-[#FCBC2A]/30 text-[#092040] font-bold text-sm px-4 py-2 hover:bg-[#FCBC2A] ${CHIP_PRESS_CLASS}`}>{tag}</Link>
  );
}
