import ApplyButton from "@/app/components/ApplyButton";
import ShareButton from "@/app/components/ShareButton";
import { APPLY_BUTTON_CLASS, APPLY_BUTTON_DISABLED_CLASS } from "@/constants/buttons";
import type { ApplyPlacement } from "@/lib/track";

type Props = {
  id: string;
  applyUrl: string;
  isClosed: boolean;
  activityId: string;
  activityTitle: string;
  slug: string;
  placement: ApplyPlacement;
};

// 応募ボタン＋シェア。締切済みはグレーの無効表示、応募URLがないときはボタン枠ごと出さずシェアのみ
export default function ApplyActions({ id, applyUrl, isClosed, activityId, activityTitle, slug, placement }: Props) {
  return (
    <div className="flex flex-col items-center gap-3">
      {isClosed ? (
        <div aria-disabled="true" className={APPLY_BUTTON_DISABLED_CLASS}>募集は終了しました</div>
      ) : applyUrl ? (
        <div className="w-full">
          <ApplyButton id={id} applyUrl={applyUrl} activityId={activityId} activityTitle={activityTitle} slug={slug} placement={placement}
            label="応募ページへ →" className={APPLY_BUTTON_CLASS} />
          <p className="text-xs text-gray-500 text-center mt-2">主催者のサイトに移動します</p>
        </div>
      ) : null}
      <ShareButton slug={slug} activityId={activityId} />
    </div>
  );
}
