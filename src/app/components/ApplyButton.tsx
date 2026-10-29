"use client";

import { trackBeacon, type ApplyPlacement } from "@/lib/track";

type Props = {
  applyUrl: string;
  activityId: string;
  slug: string;
  placement: ApplyPlacement;
  id?: string;
  className: string;
  label?: string;
};

export default function ApplyButton({ applyUrl, activityId, slug, placement, id, className, label = "応募する →" }: Props) {
  const record = () => trackBeacon("apply_click", { activity_id: activityId, slug, metadata: { placement } });
  return (
    <a id={id} href={applyUrl} target="_blank" rel="noopener noreferrer" className={className}
      onClick={record}
      // 中クリックで新しいタブに開いたときは click が来ないので auxclick で拾う（右クリックは除く）
      onAuxClick={(e) => { if (e.button === 1) record(); }}>
      {label}
    </a>
  );
}
