// 締切の判定を一か所に集約する。日数計算は date.ts の daysUntilJst（JST基準）を使う。
// クライアントコンポーネントからも import されるため、サーバー専用のAPIは使わない。
// ※ LINE通知（api/line-notify）の「14日以内」は別の定義なのでここには含めない。
import { daysUntilJst } from "@/lib/date";

/** 「あと〇日」のバッジを出す残り日数の上限（1〜7日。当日は「本日締切」） */
export const DEADLINE_SOON_DAYS = 7;

export type DeadlineStatus =
  | { kind: "none" }
  | { kind: "open"; daysLeft: number }
  | { kind: "soon"; daysLeft: number }
  | { kind: "today"; daysLeft: 0 }
  | { kind: "closed"; daysLeft: number };

export function getDeadlineStatus(deadline: string | null): DeadlineStatus {
  if (!deadline) return { kind: "none" };
  const daysLeft = daysUntilJst(deadline);
  if (daysLeft < 0) return { kind: "closed", daysLeft };
  if (daysLeft === 0) return { kind: "today", daysLeft: 0 };
  if (daysLeft <= DEADLINE_SOON_DAYS) return { kind: "soon", daysLeft };
  return { kind: "open", daysLeft };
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
