import DeadlineBadge from "@/app/components/DeadlineBadge";
import { formatJstDateWithWeekday } from "@/lib/date";
import type { DeadlineStatus } from "@/lib/deadline";

// 詳細ページの締切ブロック。左に「応募締切」、右にバッジ、下に日付を大きく。締切日が空なら「随時募集」でバッジなし
export default function DeadlineBlock({ deadline, status }: { deadline: string | null; status: DeadlineStatus }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-sm text-[#092040]">応募締切</span>
        <DeadlineBadge status={status} />
      </div>
      <p className={`text-2xl font-black ${status.kind === "closed" ? "text-gray-500" : "text-[#092040]"}`}>
        {deadline ? formatJstDateWithWeekday(deadline) : "随時募集"}
      </p>
    </div>
  );
}
