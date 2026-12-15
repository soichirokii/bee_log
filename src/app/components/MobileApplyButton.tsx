"use client";

import { useEffect, useState } from "react";
import ApplyButton from "@/app/components/ApplyButton";
import DeadlineBadge from "@/app/components/DeadlineBadge";
import { APPLY_BUTTON_CLASS, INLINE_APPLY_BUTTON_ID } from "@/constants/buttons";
import { hasDeadlineBadge, type DeadlineStatus } from "@/lib/deadline";
import { useDeadlineStatus } from "@/lib/use-deadline-status";

type Props = {
  applyUrl: string;
  deadline: string | null;
  /** サーバーで判定した締切の状態。表示したあとはブラウザの現在時刻で判定し直す */
  deadlineStatus: DeadlineStatus;
  activityId: string;
  activityTitle: string;
  slug: string;
};

export default function MobileApplyButton({ applyUrl, deadline, deadlineStatus: initialStatus, activityId, activityTitle, slug }: Props) {
  const [hidden, setHidden] = useState(false);
  // 本文・サイドバーの応募ボタンと同じ判定（ブラウザの現在時刻で判定し直し、締切を迎えたら消す）
  const { status: deadlineStatus, refresh } = useDeadlineStatus(deadline, initialStatus);
  // バッジ（あと○日・本日締切）は表示したあとに現在時刻で判定して出す。サーバーの HTML に固定バーを含めると、
  // バッジが出た瞬間に応募ボタンの幅が縮んで横に動く（CLS）。判定し終えてから、バッジ込みの形で初めて出す。
  // 上の useDeadlineStatus の判定と同じ描画でまとめて反映される。JS なしでは本文中の応募ボタンだけになる
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  // 応募URLがない・締切済みのときは固定バー自体を出さない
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

  if (!canApply || !mounted) return null;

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
            className={APPLY_BUTTON_CLASS} deadline={deadline} onDeadlinePassed={refresh} />
        </div>
      </div>
    </div>
  );
}

// 固定バーの下に本文が隠れないようにする余白（フッターの下に置く）。固定バーと同じ判定で、締切を迎えたら消す
export function MobileApplyBarSpacer({ applyUrl, deadline, deadlineStatus: initialStatus }: Pick<Props, "applyUrl" | "deadline" | "deadlineStatus">) {
  const { status } = useDeadlineStatus(deadline, initialStatus);
  if (!applyUrl || status.kind === "closed") return null;
  return <div aria-hidden="true" className="md:hidden h-[calc(6rem+env(safe-area-inset-bottom,0px))]" />;
}
