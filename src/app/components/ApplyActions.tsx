"use client";

import ApplyButton from "@/app/components/ApplyButton";
import CalendarButton from "@/app/components/CalendarButton";
import ShareButton from "@/app/components/ShareButton";
import { APPLY_BUTTON_CLASS, APPLY_BUTTON_DISABLED_CLASS } from "@/constants/buttons";
import { hasRegionalDeadline } from "@/lib/regional-deadline";
import type { CalendarPlacement } from "@/lib/admin-constants";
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
  /** 応募とカレンダーの記録に付ける置き場所。/admin の表にない置き場所を渡すと数えられないので、型で止める */
  placement: CalendarPlacement;
};

// 応募ボタン＋カレンダー追加＋シェア。締切済みは押せない表示、応募URLがないときは応募ボタンを枠ごと出さない。
// カレンダー追加は、これから来る締切があるときだけ。地域で締切が違う活動は、早い地域の人に遅い日付を入れてしまうので出さない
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
          <p className="text-xs text-navy text-center mt-2">主催者のサイトに移動します</p>
        </div>
      ) : null}
      {deadline && !isClosed && !hasRegionalDeadline(activityId) && (
        <CalendarButton deadline={deadline} activityId={activityId} activityTitle={activityTitle} slug={slug} placement={placement} />
      )}
      <ShareButton slug={slug} activityId={activityId} />
    </div>
  );
}
