"use client";

import { hasRegionalDeadline, REGIONAL_DEADLINE_SUMMARY } from "@/lib/regional-deadline";
import DeadlineBadge from "@/app/components/DeadlineBadge";
import { formatDeadline, toJstDateString } from "@/lib/date";
import type { DeadlineStatus } from "@/lib/deadline";
import { useDeadlineStatus } from "@/lib/use-deadline-status";

// status はサーバーで判定した状態。表示したあとはブラウザの現在時刻で判定し直す（バッジ・文字色）
export default function DeadlineBlock({ deadline, status: initialStatus, activityId = "" }: { deadline: string | null; status: DeadlineStatus; activityId?: string }) {
  const { status } = useDeadlineStatus(deadline, initialStatus);
  const parts = deadline ? toJstDateString(deadline).split("-").map(Number) : null;
  return (
    <div className="flex items-center gap-4">
      {parts && <div aria-hidden="true" className="w-20 shrink-0 overflow-hidden rounded-card border border-line text-center text-navy">
        <div className="bg-yellow py-1 text-sm font-bold">{parts[1]}月</div>
        <div className="bg-surface py-2 text-3xl font-black">{parts[2]}</div>
      </div>}
      <div className="min-w-0">
        <p className="mb-2 text-sm font-bold text-navy-sub">{hasRegionalDeadline(activityId) ? "最終締切（地域別）" : "応募締切"}</p>
        <p className={`mb-2 text-xl font-black ${status.kind === "closed" ? "text-navy-sub" : "text-navy"}`}>
          {deadline ? <time dateTime={deadline}>{formatDeadline(deadline)}</time> : "随時募集"}
        </p>
        <DeadlineBadge status={status} />
        {hasRegionalDeadline(activityId) && <p className="mt-2 text-xs text-navy-sub">{REGIONAL_DEADLINE_SUMMARY}</p>}
      </div>
    </div>
  );
}
