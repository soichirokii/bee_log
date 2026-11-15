import DeadlineBadge from "@/app/components/DeadlineBadge";
import { formatJstDateWithWeekday, toJstDateString } from "@/lib/date";
import type { DeadlineStatus } from "@/lib/deadline";

export default function DeadlineBlock({ deadline, status }: { deadline: string | null; status: DeadlineStatus }) {
  const parts = deadline ? toJstDateString(deadline).split("-").map(Number) : null;
  return (
    <div className="flex items-center gap-4">
      {parts && <div aria-hidden="true" className="w-20 shrink-0 overflow-hidden rounded-card border border-line text-center text-navy">
        <div className="bg-yellow py-1 text-sm font-bold">{parts[1]}月</div>
        <div className="bg-surface py-2 text-3xl font-black">{parts[2]}</div>
      </div>}
      <div className="min-w-0">
        <p className="mb-2 text-sm font-bold text-navy-sub">応募締切</p>
        <p className={`mb-2 text-xl font-black ${status.kind === "closed" ? "text-navy-sub" : "text-navy"}`}>
          {deadline ? <time dateTime={deadline}>{formatJstDateWithWeekday(deadline)}</time> : "随時募集"}
        </p>
        <DeadlineBadge status={status} />
      </div>
    </div>
  );
}
