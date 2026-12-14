import Link from "next/link";
import ArrowCapsule from "./ArrowCapsule";
import { deadlineMonthPath, fullMonthLabel, monthLabel, yearLabel, type DeadlineMonth } from "@/lib/deadline-months";

// 締切月のまとめ（/deadlines/YYYY-MM）へのリンク。同じ月の一覧から2つの形を作る。
//   - DeadlineMonthPills：1行に並ぶボタン（まとめページの上・PCのトップと探すページ・スマホの検索画面）
//   - DeadlineMonthTiles：カード（まとめページの下）

const PILL_CLASS = "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors";

// scroll：折り返さず、カードの端まで使って横にスクロールさせる（スマホの検索画面。カードの余白 p-4 に合わせる）。
// 上下の余白は、フォーカスの枠がスクロール領域で切れないようにするため
const SCROLL_CLASS = "scrollbar-hide -mx-4 overflow-x-auto px-4 py-1.5";

export function DeadlineMonthPills({ months, current, scroll = false, onNavigate }: { months: DeadlineMonth[]; current?: string; scroll?: boolean; onNavigate?: () => void }) {
  return (
    <ul className={`flex gap-2 ${scroll ? SCROLL_CLASS : "flex-wrap"}`}>
      {months.map(({ month, count }) => {
        const isCurrent = month === current;
        return (
          <li key={month} className="shrink-0">
            <Link
              href={deadlineMonthPath(month)}
              onNavigate={onNavigate}
              aria-label={`${fullMonthLabel(month)} ${count}件`}
              aria-current={isCurrent ? "page" : undefined}
              className={`${PILL_CLASS} ${isCurrent ? "border-navy bg-navy text-white" : "border-line bg-surface text-navy hover:border-line-strong"}`}
            >
              {monthLabel(month)}
              <span className={`text-xs ${isCurrent ? "" : "text-navy-sub"}`}>{count}件</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function DeadlineMonthTiles({ months }: { months: DeadlineMonth[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {months.map(({ month, count }) => (
        <li key={month}>
          <Link
            href={deadlineMonthPath(month)}
            className="flex h-full flex-col rounded-card border border-line bg-surface p-4 text-navy transition-[border-color,box-shadow] duration-slow ease-enter hover:border-line-strong hover:shadow-card"
          >
            <span className="text-xs text-navy-sub">{yearLabel(month)}</span>
            <span className="text-xl font-black md:text-2xl">{monthLabel(month)}</span>
            <span className="mt-auto flex items-center justify-between pt-3 text-sm">
              {count}件
              <ArrowCapsule direction="right" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
