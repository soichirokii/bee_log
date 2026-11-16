"use client";

import { useEffect, useState } from "react";
import ApplyButton from "@/app/components/ApplyButton";
import DeadlineBadge from "@/app/components/DeadlineBadge";
import { APPLY_BUTTON_CLASS, INLINE_APPLY_BUTTON_ID } from "@/constants/buttons";
import { hasDeadlineBadge, type DeadlineStatus } from "@/lib/deadline";

type Props = {
  applyUrl: string;
  deadlineStatus: DeadlineStatus;
  activityId: string;
  activityTitle: string;
  slug: string;
};

export default function MobileApplyButton({ applyUrl, deadlineStatus, activityId, activityTitle, slug }: Props) {
  const [hidden, setHidden] = useState(false);
  // 応募URLがない・締切済み（締切翌日以降）のときは固定バー自体を出さない
  const canApply = Boolean(applyUrl) && deadlineStatus.kind !== "closed";

  useEffect(() => {
    if (!canApply) return;
    // PC用のサイドバーはモバイルでは display:none なので、本文中のモバイル用ボタンを監視する
    const target = document.getElementById(INLINE_APPLY_BUTTON_ID);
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
    <div inert={hidden} className={`md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#FFFFF0]/90 backdrop-blur-sm border-t border-[#092040] px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] transition-[opacity,transform] duration-base ${hidden ? "opacity-0 pointer-events-none translate-y-4" : "opacity-100 translate-y-0"}`}>
      <div className="flex gap-3 items-center">
        {/* バッジのない状態（8日以上先・締切なし）では、空の箱とすき間を残さずボタンを幅いっぱいにする */}
        {hasDeadlineBadge(deadlineStatus) && (
          <div className="shrink-0">
            <DeadlineBadge status={deadlineStatus} />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <ApplyButton applyUrl={applyUrl} activityId={activityId} activityTitle={activityTitle} slug={slug} placement="mobile"
            className={APPLY_BUTTON_CLASS} />
        </div>
      </div>
    </div>
  );
}
