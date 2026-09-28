// 締切判定はすべてJST基準で行う。
// サーバー（Vercel = UTC）とブラウザで結果が一致するよう、実行環境のタイムゾーンに依存しない。
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** JSTでの今日の日付文字列（YYYY-MM-DD） */
export function todayJst(): string {
  return new Date(Date.now() + JST_OFFSET_MS).toISOString().split("T")[0];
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
export function daysUntilJst(dateStr: string): number {
  const deadline = new Date(toJstDateString(dateStr));
  const today = new Date(todayJst());
  return Math.round((deadline.getTime() - today.getTime()) / 86400000);
}
