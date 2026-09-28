"use client";

import { useEffect, useState } from "react";
import ApplyButton from "@/app/components/ApplyButton";
import { DeadlineStatus, isDeadlineUrgent } from "@/lib/deadline";

type Props = {
  applyUrl: string;
  deadlineStatus: DeadlineStatus;
  activityId: string;
  slug: string;
};

export default function MobileApplyButton({ applyUrl, deadlineStatus, activityId, slug }: Props) {
  const [hidden, setHidden] = useState(false);
  // 応募URLがない・締切済み（締切翌日以降）のときは固定バー自体を出さない
  const canApply = Boolean(applyUrl) && deadlineStatus.kind !== "closed";
  const urgent = isDeadlineUrgent(deadlineStatus);

  useEffect(() => {
    if (!canApply) return;
    // サイドバーの応募ボタンを監視
    const target = document.getElementById("apply-button-sidebar");
    if (!target) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setHidden(entry.isIntersecting);
      },
      { threshold: 0.5 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [canApply]);

  if (!canApply) return null;

  return (
    <div className={`md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#FFFFF0]/90 backdrop-blur-sm border-t border-gray-200 px-5 py-4 transition-all duration-300 ${hidden ? "opacity-0 pointer-events-none translate-y-4" : "opacity-100 translate-y-0"}`}>
      <div className="flex gap-3 items-center">
        {deadlineStatus.kind !== "none" && (
          <div className={`shrink-0 rounded-xl px-3 py-2 text-center ${urgent ? "bg-red-50" : "bg-gray-100"}`}>
            {deadlineStatus.kind === "today" ? (
              <div className="text-sm font-black leading-tight text-[#EF4444]">本日<br />締切</div>
            ) : (
              <>
                <div className="text-[10px] text-gray-500">締切まで</div>
                <div className={`text-lg font-black leading-none ${urgent ? "text-[#EF4444]" : "text-[#092040]"}`}>
                  {deadlineStatus.daysLeft}<span className="text-xs font-bold">日</span>
                </div>
              </>
            )}
          </div>
        )}
        <ApplyButton applyUrl={applyUrl} activityId={activityId} slug={slug}
          className="flex-1 bg-[#092040] text-white font-bold text-center py-4 rounded-2xl transition-all duration-200 hover:bg-[#FCBC2A] hover:text-[#092040] active:scale-95" />
      </div>
    </div>
  );
}
