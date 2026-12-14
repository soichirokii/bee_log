"use client";

import type { ReactNode } from "react";
import type { LinePlacement } from "@/lib/line-placements";
import { LINE_URL } from "@/lib/site-links";
import { trackBeacon } from "@/lib/track";

type Props = {
  placement: LinePlacement;
  className: string;
  children: ReactNode;
  /** 記事ページに置くときだけ渡す。どの記事から押されたかを /admin で見る */
  activity?: { id: string; slug: string };
};

// LINE 公式アカウントへのリンク。サイト内の LINE ボタンはすべてこれを使い、押された回数を置き場所ごとに記録する
export default function LineLink({ placement, className, children, activity }: Props) {
  const record = () =>
    trackBeacon("line_click", { activity_id: activity?.id, slug: activity?.slug, metadata: { placement } });
  return (
    <a
      href={LINE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={record}
      // 中クリックで新しいタブに開いたときは click が来ないので auxclick で拾う（右クリックは除く）
      onAuxClick={(e) => { if (e.button === 1) record(); }}
    >
      {children}
    </a>
  );
}
