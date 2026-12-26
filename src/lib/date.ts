// 締切判定はすべてJST基準で行う。
// サーバー（Vercel = UTC）とブラウザで結果が一致するよう、実行環境のタイムゾーンに依存しない。
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** JSTでの今日の日付文字列（YYYY-MM-DD）。now は判定の基準時刻（テスト用、省略時は現在） */
export function todayJst(now: number = Date.now()): string {
  return new Date(now + JST_OFFSET_MS).toISOString().split("T")[0];
}

/** JSTの日付文字列（YYYY-MM-DD）を days 日ずらす */
export function shiftJstDate(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().split("T")[0];
}

/** Notionのdateに時刻が入っているか（"YYYY-MM-DD" だけなら false） */
export function hasTimeOfDay(dateStr: string): boolean {
  return /T\d{2}:\d{2}/.test(dateStr);
}

/**
 * Notionのdate（"YYYY-MM-DD" または時刻付きISO形式）をJSTの日付文字列（YYYY-MM-DD）に揃える。
 * 時刻付きの場合は "T" の手前で切るとUTC表記（例: ...T15:00:00Z）で1日ずれるため、JSTに変換してから切る。
 */
export function toJstDateString(dateStr: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const time = Date.parse(dateStr);
  if (Number.isNaN(time)) return dateStr.split("T")[0];
  return new Date(time + JST_OFFSET_MS).toISOString().split("T")[0];
}

/** JSTの日付を "2026/9/30" 形式で表示用に整形する */
export function formatJstDate(dateStr: string): string {
  const [year, month, day] = toJstDateString(dateStr).split("-").map(Number);
  return `${year}/${month}/${day}`;
}

/**
 * JST基準で締切日まであと何日か（締切当日=0、経過後は負の値）。
 * 締切当日までは応募可能、負の値（翌日以降）で締切済みとして扱う。
 * Notionのdate（"YYYY-MM-DD" または ISO形式）を受け取る。
 */
export function daysUntilJst(dateStr: string, now: number = Date.now()): number {
  const deadline = new Date(toJstDateString(dateStr));
  const today = new Date(todayJst(now));
  return Math.round((deadline.getTime() - today.getTime()) / 86400000);
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/**
 * JSTの日付を "10月15日（木）" 形式で表示用に整形する。
 * 年をまたぐ締切の誤読を防ぐため、今年（JST）以外のときだけ "2027年1月19日（火）" と年を付ける。
 */
export function formatJstDateWithWeekday(dateStr: string): string {
  const [year, month, day] = toJstDateString(dateStr).split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  const currentYear = Number(todayJst().split("-")[0]);
  const yearPrefix = year === currentYear ? "" : `${year}年`;
  return `${yearPrefix}${month}月${day}日（${weekday}）`;
}

/** 開催日の表示。複数日にわたるときは "2月1日（月）〜2月3日（水）" と最終日まで出す */
export function formatJstDateRange(start: string, end?: string): string {
  const first = formatJstDateWithWeekday(start);
  if (!end || toJstDateString(end) === toJstDateString(start)) return first;
  return `${first}〜${formatJstDateWithWeekday(end)}`;
}

/** 時刻付きのdateを、JSTの "16:59" 形式にする。時刻がない・読めないときは null */
export function formatJstTime(dateStr: string): string | null {
  if (!hasTimeOfDay(dateStr)) return null;
  const time = Date.parse(dateStr);
  if (Number.isNaN(time)) return null;
  return new Date(time + JST_OFFSET_MS).toISOString().slice(11, 16);
}

/**
 * 締切の表示。時刻があれば JST の時刻も付ける（"1月1日（金）16:59"）。
 * 海外の時間帯で登録した締切も、日付・時刻ともに JST に直して出す。
 */
export function formatDeadline(dateStr: string): string {
  const time = formatJstTime(dateStr);
  const date = formatJstDateWithWeekday(dateStr);
  return time ? `${date}${time}` : date;
}

/** 締切の表示で、今年でも必ず年を付ける（"2027年1月15日（金）"）。月ごとのまとめのように、あとから読まれるページ用 */
export function formatDeadlineWithYear(dateStr: string): string {
  const deadline = formatDeadline(dateStr);
  return /^\d{4}年/.test(deadline) ? deadline : `${toJstDateString(dateStr).slice(0, 4)}年${deadline}`;
}
