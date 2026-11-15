import { deadlineBadgeLabel, type DeadlineStatus } from "@/lib/deadline";

// 締切バッジ。カード・詳細ページ・スマホの固定バーで同じものを使う。
//   1〜7日前 : 蜜色の地に紺の文字「あと○日」
//   当日     : 柿色の地に白の文字「本日締切」（白で 4.53:1。クリームや細い文字にしない）
//   締切済み : 紺8%の地に紺70%の文字「締切済み」（5.22:1）
//   8日以上先・締切なし : バッジを出さない（日付の文字だけで伝える）
const BADGE_BASE_CLASS = "text-xs font-bold px-2 py-1 rounded-full whitespace-nowrap";
const BADGE_COLOR_CLASS: Record<"soon" | "today" | "closed", string> = {
  soon: "bg-yellow text-navy",
  today: "bg-persimmon text-white",
  // 線のトークン（紺8%）を地の色として使う
  closed: "bg-line text-navy-sub",
};

export default function DeadlineBadge({ status }: { status: DeadlineStatus }) {
  const label = deadlineBadgeLabel(status);
  if (label === null || status.kind === "none" || status.kind === "open") return null;
  return <span className={`${BADGE_BASE_CLASS} ${BADGE_COLOR_CLASS[status.kind]}`}>{label}</span>;
}
