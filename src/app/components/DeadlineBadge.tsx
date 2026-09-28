import { CATEGORY_TAG_CLASS } from "@/constants/categories";
import type { DeadlineStatus } from "@/lib/deadline";

// 締切ピルの共通デザイン。「あと〇日」は CATEGORY_TAG_CLASS（Navy枠）を使う。
export const DEADLINE_BADGE_URGENT_CLASS =
  "bg-[#EF4444] text-white text-xs font-bold px-2 py-1 rounded-full whitespace-nowrap";
export const DEADLINE_BADGE_CLOSED_CLASS =
  "bg-gray-200 text-gray-600 text-xs font-bold px-2 py-1 rounded-full whitespace-nowrap";

export default function DeadlineBadge({ status }: { status: DeadlineStatus }) {
  switch (status.kind) {
    case "none":
      return null;
    case "open":
      return <span className={CATEGORY_TAG_CLASS}>あと{status.daysLeft}日</span>;
    case "soon":
      return <span className={DEADLINE_BADGE_URGENT_CLASS}>締切間近</span>;
    case "today":
      return <span className={DEADLINE_BADGE_URGENT_CLASS}>本日締切</span>;
    case "closed":
      return <span className={DEADLINE_BADGE_CLOSED_CLASS}>締切済み</span>;
  }
}
