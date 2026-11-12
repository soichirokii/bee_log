import DeadlineBadge from "@/app/components/DeadlineBadge";
import { formatJstDateWithWeekday } from "@/lib/date";
import type { DeadlineStatus } from "@/lib/deadline";

// 詳細ページの締切ブロック。左に「応募締切」、右にバッジ、下に日付を大きく。
// バッジが出るのは7日前から（DeadlineBadge）。締切日が空なら「随時募集」
export default function DeadlineBlock({ deadline, status }: { deadline: string | null; status: DeadlineStatus }) {
  return (
    <div>
      {/* min-h はバッジの高さ。バッジのない状態（8日以上先・随時募集）でも日付の位置が動かないようにする */}
      <div className="flex items-center justify-between gap-2 mb-2 min-h-6">
        <span className="text-sm text-navy">応募締切</span>
        <DeadlineBadge status={status} />
      </div>
      <p className={`text-2xl font-black ${status.kind === "closed" ? "text-navy-sub" : "text-navy"}`}>
        {deadline ? formatJstDateWithWeekday(deadline) : "随時募集"}
      </p>
    </div>
  );
}
