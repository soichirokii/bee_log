// 締切の判定を一か所に集約する。日数計算は date.ts の daysUntilJst（JST基準）を使う。
// 日付だけの締切は、締切当日（JST）の終わりまで応募できる。
// 時刻付きの締切は、その時刻（タイムゾーンは Notion の値に従う）の1分が終わった時点で締切済みにする。
//   例: 2026-12-31T23:59-08:00（米国太平洋標準時）→ JST 2027/1/1 16:59:59 まで募集中
// クライアントコンポーネントからも import されるため、サーバー専用のAPIは使わない。
// ※ LINE通知（api/line-notify）の「14日以内」は別の定義なのでここには含めない。
import { daysUntilJst, hasTimeOfDay, shiftJstDate, todayJst } from "@/lib/date";

/** 「あと〇日」のバッジを出す残り日数の上限（1〜7日。当日は「本日締切」） */
export const DEADLINE_SOON_DAYS = 7;

export type DeadlineStatus =
  | { kind: "none" }
  | { kind: "open"; daysLeft: number }
  | { kind: "soon"; daysLeft: number }
  | { kind: "today"; daysLeft: 0 }
  | { kind: "closed"; daysLeft: number };

// 締切の時刻が「23:59」なら 23:59:59 まで受け付けるとみなす（分の終わりまで）
const DEADLINE_MINUTE_MS = 60 * 1000;

/** 時刻付きの締切で、その時刻を過ぎたか。日付だけの締切は常に false（当日いっぱい募集中） */
export function isPastDeadlineTime(deadline: string, now: number = Date.now()): boolean {
  if (!hasTimeOfDay(deadline)) return false;
  const time = Date.parse(deadline);
  if (Number.isNaN(time)) return false;
  return now >= time + DEADLINE_MINUTE_MS;
}

export function getDeadlineStatus(deadline: string | null, now: number = Date.now()): DeadlineStatus {
  if (!deadline) return { kind: "none" };
  const daysLeft = daysUntilJst(deadline, now);
  if (daysLeft < 0 || isPastDeadlineTime(deadline, now)) return { kind: "closed", daysLeft };
  if (daysLeft === 0) return { kind: "today", daysLeft: 0 };
  if (daysLeft <= DEADLINE_SOON_DAYS) return { kind: "soon", daysLeft };
  return { kind: "open", daysLeft };
}

/**
 * サーバーで作るHTMLに入れる締切の状態。日付が変わるだけでは変わらない形にそろえる。
 * 「あと○日」「本日締切」は毎日変わるので、HTMLに入れると中身が毎日変わり、ISR がページを毎日書き直す
 * （Vercel の ISR Writes を使う）。そこでサーバーでは「8日以上先」と同じ扱いにしてバッジを出さず、
 * ブラウザで表示した直後に useDeadlineStatus が現在時刻で判定し直してバッジを出す。
 * 締切済みは一度なったら変わらないので、そのまま残す（応募ボタンを出さない判定に使う）。
 */
export function toStableDeadlineStatus(status: DeadlineStatus): DeadlineStatus {
  switch (status.kind) {
    case "none":
      return status;
    case "closed":
      return { kind: "closed", daysLeft: -1 };
    case "open":
    case "soon":
    case "today":
      return { kind: "open", daysLeft: DEADLINE_SOON_DAYS + 1 };
  }
}

/** 締切の早い順に並べる比較。締切なしは最後 */
export function compareByDeadline(a: { deadline: string | null }, b: { deadline: string | null }): number {
  if (!a.deadline || !b.deadline) return Number(!a.deadline) - Number(!b.deadline);
  return Date.parse(a.deadline) - Date.parse(b.deadline);
}

/** 2つの状態が表示上同じか（種類と残り日数） */
export function isSameDeadlineStatus(a: DeadlineStatus, b: DeadlineStatus): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "none" || b.kind === "none") return true;
  return a.daysLeft === b.daysLeft;
}

/**
 * 締切の状態が次に変わりうる時刻（ミリ秒）。締切なし・締切済みは null（もう変わらない）。
 * JSTの日付が変わる0:00（残り日数が減る）と、時刻付きの締切の終わり（締切済みになる）のうち早いほう。
 */
export function nextDeadlineStatusChangeAt(deadline: string | null, now: number = Date.now()): number | null {
  if (!deadline) return null;
  if (getDeadlineStatus(deadline, now).kind === "closed") return null;
  const nextJstMidnight = Date.parse(`${shiftJstDate(todayJst(now), 1)}T00:00:00+09:00`);
  const candidates = [nextJstMidnight];
  if (hasTimeOfDay(deadline)) {
    const time = Date.parse(deadline);
    if (!Number.isNaN(time)) candidates.push(time + DEADLINE_MINUTE_MS);
  }
  const future = candidates.filter((t) => t > now);
  return future.length > 0 ? Math.min(...future) : null;
}

/** バッジを出す状態かどうか。8日以上先と締切なしは、日付の文字だけで伝えるので出さない */
export function hasDeadlineBadge(status: DeadlineStatus): boolean {
  return status.kind === "soon" || status.kind === "today" || status.kind === "closed";
}

/** バッジの文言「あと〇日 / 本日締切 / 締切済み」。バッジを出さない状態は null */
export function deadlineBadgeLabel(status: DeadlineStatus): string | null {
  switch (status.kind) {
    case "soon":
      return `あと${status.daysLeft}日`;
    case "today":
      return "本日締切";
    case "closed":
      return "締切済み";
    case "open":
    case "none":
      return null;
  }
}
