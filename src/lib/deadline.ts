// 締切の判定を一か所に集約する。日数計算は date.ts の daysUntilJst（JST基準）を使う。
// クライアントコンポーネントからも import されるため、サーバー専用のAPIは使わない。
// ※ LINE通知（api/line-notify）の「14日以内」は別の定義なのでここには含めない。
import { daysUntilJst } from "@/lib/date";

/** 「締切間近」とみなす残り日数の上限（当日=0 を含む 0〜7日） */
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

/** 締切間近（当日を含む）かどうか */
export function isDeadlineUrgent(status: DeadlineStatus): boolean {
  return status.kind === "soon" || status.kind === "today";
}

/** 「あと〇日 / 本日締切 / 締切済み」の文言。締切なしは null */
export function deadlineCountLabel(status: DeadlineStatus): string | null {
  switch (status.kind) {
    case "open":
    case "soon":
      return `あと${status.daysLeft}日`;
    case "today":
      return "本日締切";
    case "closed":
      return "締切済み";
    case "none":
      return null;
  }
}
