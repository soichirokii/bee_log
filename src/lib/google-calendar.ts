import { BASE_URL } from "@/constants/site";
import { formatDeadlineWithYear, formatJstTime, shiftJstDate, toJstDateString } from "@/lib/date";
import type { Post } from "@/types/notion";

const compactDate = (date: string) => date.replaceAll("-", "");

/**
 * 締切日の終日の予定を、Googleカレンダーの作成画面に入れた状態で開くURL（APIもログイン連携も使わない）。
 * 時刻付きの締切も終日にして、時刻は予定名に出す（時刻の枠に入れると、開始時刻と締切を読み違えやすい）。
 * 通知はこのURLでは指定できず、使う人のカレンダーの設定に従う。
 */
export function deadlineCalendarUrl({ title, slug, deadline }: Pick<Post, "title" | "slug"> & { deadline: string }): string {
  const day = toJstDateString(deadline);
  const time = formatJstTime(deadline);
  const url = new URL("https://calendar.google.com/calendar/render");
  url.search = new URLSearchParams({
    action: "TEMPLATE",
    text: `【締切${time ? ` ${time}` : ""}】${title}`,
    // 終日の予定の終わりは「翌日」を渡す（終わりの日は含まれない）
    dates: `${compactDate(day)}/${compactDate(shiftJstDate(day, 1))}`,
    details: `応募締切：${formatDeadlineWithYear(deadline)}${time ? "（日本時間）" : ""}\n${BASE_URL}/posts/${slug}`,
  }).toString();
  return url.href;
}
