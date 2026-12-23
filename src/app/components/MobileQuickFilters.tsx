"use client";

import Link from "next/link";
import type { Post } from "@/types/notion";
import { CHIP_PRESS_CLASS } from "@/constants/buttons";
import { FORMAT_ONLINE } from "@/constants/categories";
import { deadlineMonthPath, monthLabel, type DeadlineMonth } from "@/lib/deadline-months";
import { buildSearchUrl, countFilteredPosts, readSearchFilters } from "@/lib/search-filters";
import { findTopic, postsInTopic, topicPath } from "@/lib/topics";
import { track } from "@/lib/track";

type QuickFilter = { label: string; count: number; href: string; metadata: Record<string, unknown> };

const NO_FILTERS = readSearchFilters(new URLSearchParams());

// スマホのトップの、押すとすぐ絞り込んだ一覧へ移るチップ（検索窓の下に1列）。
// 「高校生」「無料」はほとんどの活動が当てはまって絞れないので出さない（2026-12時点で48件中47件・40件）。
// 締切は「今月」と書かず、募集中の活動があるいちばん近い月を出す（月末に0件にならず、HTML も日付だけでは変わらない）
export default function MobileQuickFilters({ posts, deadlineMonths }: { posts: Post[]; deadlineMonths: DeadlineMonth[] }) {
  const juniorHigh = findTopic("junior-high");
  const online = { formats: [FORMAT_ONLINE] };
  const nearest = deadlineMonths.at(0);

  const filters: QuickFilter[] = [
    ...(juniorHigh ? [{ label: "中学生", count: postsInTopic(posts, juniorHigh).length, href: topicPath(juniorHigh), metadata: { grades: ["中学生"] } }] : []),
    { label: FORMAT_ONLINE, count: countFilteredPosts(posts, { ...NO_FILTERS, ...online }), href: buildSearchUrl(online), metadata: online },
    ...(nearest ? [{ label: monthLabel(nearest.month), count: nearest.count, href: deadlineMonthPath(nearest.month), metadata: { month: nearest.month } }] : []),
  ].filter(({ count }) => count > 0);

  if (filters.length === 0) return null;

  return (
    <nav aria-label="条件から探す" className="-mt-2">
      {/* 幅が足りない端末では横にスクロールさせる。上下の余白は、フォーカスの枠が切れないようにするため */}
      <ul className="scrollbar-hide -mx-[5vw] flex gap-2 overflow-x-auto px-[5vw] py-1.5">
        {filters.map(({ label, count, href, metadata }) => (
          <li key={label} className="flex-1 shrink-0">
            <Link
              href={href}
              onClick={() => track("filter_apply", { metadata: { ...metadata, source: "top_chip" } })}
              className={`flex min-h-11 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-navy bg-surface px-2.5 text-[13px] font-bold text-navy ${CHIP_PRESS_CLASS}`}
            >
              {label}
              <span className="text-xs font-medium">{count}件</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
