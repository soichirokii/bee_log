"use client";

import { useRef } from "react";
import type { Post } from "@/types/notion";
import { useRestoreScrollLeft } from "@/lib/use-restore-scroll-left";
import ActivityCard from "./ActivityCard";

// スマホのトップで、活動カードを横にスワイプして見る列。次のカードを少し見せて、続きがあることを伝える。自動では動かさない。
// id：ページの中で列を見分ける名前。詳細から戻ったときに、横の位置を戻すのに使う
export default function MobileSwipeRow({ id, labelledBy, posts, priorityFirst = false }: { id: string; labelledBy: string; posts: Post[]; priorityFirst?: boolean }) {
  const ref = useRef<HTMLUListElement>(null);
  useRestoreScrollLeft(ref, id);

  return (
    // 画面の端まで使って流す。上下の余白は、カードのフォーカスの枠が切れないようにするため
    <ul
      ref={ref}
      aria-labelledby={labelledBy}
      className="scrollbar-hide -mx-[5vw] flex snap-x snap-proximity scroll-px-[5vw] gap-3 overflow-x-auto px-[5vw] py-1.5"
    >
      {posts.map((post, index) => (
        <li key={post.id} className={`shrink-0 snap-start ${posts.length > 1 ? "w-[76vw]" : "w-full"}`}>
          <ActivityCard post={post} imagePriority={priorityFirst && index === 0} />
        </li>
      ))}
    </ul>
  );
}
