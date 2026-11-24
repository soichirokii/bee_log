"use client";

import ApplyButton from "@/app/components/ApplyButton";
import ShareButton from "@/app/components/ShareButton";
import { APPLY_BUTTON_CLASS, APPLY_BUTTON_DISABLED_CLASS } from "@/constants/buttons";
import type { ApplyPlacement } from "@/lib/track";
import type { DeadlineStatus } from "@/lib/deadline";
import { useDeadlineStatus } from "@/lib/use-deadline-status";

type Props = {
  id: string;
  applyUrl: string;
  deadline: string | null;
  /** サーバーで判定した締切の状態。表示したあとはブラウザの現在時刻で判定し直す */
  initialStatus: DeadlineStatus;
  activityId: string;
  activityTitle: string;
  slug: string;
  placement: ApplyPlacement;
};

// 応募ボタン＋シェア。締切済みはグレーの無効表示、応募URLがないときはボタン枠ごと出さずシェアのみ
// 古いHTML（ISR）が返っても、締切時刻を過ぎていれば表示の直後に無効表示へ切り替える
export default function ApplyActions({ id, applyUrl, deadline, initialStatus, activityId, activityTitle, slug, placement }: Props) {
  const { status, refresh } = useDeadlineStatus(deadline, initialStatus);
  const isClosed = status.kind === "closed";
  return (
    <div className="flex flex-col items-center gap-3">
      {isClosed ? (
        <div aria-disabled="true" className={APPLY_BUTTON_DISABLED_CLASS}>募集は終了しました</div>
      ) : applyUrl ? (
        <div className="w-full">
          <ApplyButton id={id} applyUrl={applyUrl} activityId={activityId} activityTitle={activityTitle} slug={slug} placement={placement}
            className={APPLY_BUTTON_CLASS} deadline={deadline} onDeadlinePassed={refresh} />
          <p className="text-xs text-navy-sub text-center mt-2">主催者のサイトに移動します</p>
        </div>
      ) : null}
      <ShareButton slug={slug} activityId={activityId} />
    </div>
  );
}
