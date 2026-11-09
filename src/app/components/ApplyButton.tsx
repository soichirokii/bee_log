"use client";

import { sendGAEvent } from "@next/third-parties/google";
import { GA_ID } from "@/constants/analytics";
import { trackBeacon, type ApplyPlacement } from "@/lib/track";
import { BUTTON_LABEL_FULL_CLASS } from "@/constants/buttons";
import ArrowCapsule from "./ArrowCapsule";

type Props = {
  applyUrl: string;
  activityId: string;
  activityTitle: string;
  slug: string;
  placement: ApplyPlacement;
  id?: string;
  className: string;
  label?: string;
};

export default function ApplyButton({ applyUrl, activityId, activityTitle, slug, placement, id, className, label = "応募する" }: Props) {
  const record = () => {
    trackBeacon("apply_click", { activity_id: activityId, slug, metadata: { placement } });
    // GA を読み込んでいない環境で呼ぶと警告が出るので、測定IDがあるときだけ送る
    if (GA_ID) sendGAEvent("event", "apply_click", { activity: activityTitle, slug, position: placement });
  };
  return (
    <a id={id} href={applyUrl} target="_blank" rel="noopener noreferrer" className={className}
      onClick={record}
      // 中クリックで新しいタブに開いたときは click が来ないので auxclick で拾う（右クリックは除く）
      onAuxClick={(e) => { if (e.button === 1) record(); }}>
      <span className={BUTTON_LABEL_FULL_CLASS}>{label}</span>
      {/* 主催者のサイト（別の場所）へ移るので ↗ */}
      <ArrowCapsule />
    </a>
  );
}
