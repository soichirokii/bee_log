"use client";

import { useEffect } from "react";
import { INLINE_APPLY_BUTTON_ID, SIDEBAR_APPLY_BUTTON_ID } from "@/constants/buttons";
import { track, type ApplyPlacement } from "@/lib/track";

// 応募ボタンが画面に入ったら、1回の表示につき1回だけ apply_view を記録する（どのボタンが見えたかも）。
// スマホ下部の固定バーは最初から画面に出ているので対象にしない（入れると閲覧とほぼ同じ数になる）。
// 締切済み・応募URLなしのページはボタンがないので記録しない
const WATCHED: { id: string; placement: ApplyPlacement }[] = [
  { id: INLINE_APPLY_BUTTON_ID, placement: "body" },
  { id: SIDEBAR_APPLY_BUTTON_ID, placement: "sidebar" },
];

export default function TrackApplyView({ activityId, slug }: { activityId: string; slug: string }) {
  useEffect(() => {
    const targets = WATCHED.flatMap(({ id, placement }) => {
      const element = document.getElementById(id);
      return element ? [{ element, placement }] : [];
    });
    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.find((entry) => entry.isIntersecting);
        if (!seen) return;
        observer.disconnect();
        const placement = targets.find((target) => target.element === seen.target)?.placement;
        void track("apply_view", { activity_id: activityId, slug, metadata: { placement } });
      },
      { threshold: 0.5 },
    );
    for (const { element } of targets) observer.observe(element);
    return () => observer.disconnect();
  }, [activityId, slug]);

  return null;
}
