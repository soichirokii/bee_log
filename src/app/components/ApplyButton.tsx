"use client";

import { hasRegionalDeadline } from "@/lib/regional-deadline";
import type { MouseEvent } from "react";
import { sendGAEvent } from "@next/third-parties/google";
import { GA_ID } from "@/constants/analytics";
import { trackBeacon, type ApplyPlacement } from "@/lib/track";
import { getDeadlineStatus } from "@/lib/deadline";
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
  /** 応募締切。渡すと、クリックした時点でも締切を判定し、過ぎていれば主催者のサイトへ移らない */
  deadline?: string | null;
  /** クリック時に締切を過ぎていたときに呼ぶ（ボタンを「募集は終了しました」に切り替える） */
  onDeadlinePassed?: () => void;
};

export default function ApplyButton({ applyUrl, activityId, activityTitle, slug, placement, id, className, label = "応募する", deadline, onDeadlinePassed }: Props) {
  // 表示の切り替えはタイマーで行うが、切り替わる前の一瞬やタイマーの遅れに備えて、押した時点でも確かめる
  const blockIfClosed = (e: MouseEvent<HTMLAnchorElement>): boolean => {
    if (deadline === undefined || getDeadlineStatus(deadline).kind !== "closed") return false;
    e.preventDefault();
    onDeadlinePassed?.();
    return true;
  };
  const record = () => {
    trackBeacon("apply_click", { activity_id: activityId, slug, metadata: { placement } });
    // GA を読み込んでいない環境で呼ぶと警告が出るので、測定IDがあるときだけ送る
    if (GA_ID) sendGAEvent("event", "apply_click", { activity: activityTitle, slug, position: placement });
  };
  return (
    <a id={id} href={applyUrl} target="_blank" rel="noopener noreferrer" className={className}
      onClick={(e) => { if (!blockIfClosed(e)) record(); }}
      // 中クリックで新しいタブに開いたときは click が来ないので auxclick で拾う（右クリックは除く）
      onAuxClick={(e) => { if (e.button === 1 && !blockIfClosed(e)) record(); }}>
      <span className={BUTTON_LABEL_FULL_CLASS}>{hasRegionalDeadline(activityId) ? "地域の締切を確認" : label}</span>
      {/* 主催者のサイト（別の場所）へ移るので ↗ */}
      <ArrowCapsule />
    </a>
  );
}
