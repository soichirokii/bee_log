"use client";

import Link from "next/link";
import FallbackImage from "@/components/FallbackImage";
import { Post } from "@/types/notion";
import { CATEGORY_TAG_CLASS, SEASON_TAGS } from "@/constants/categories";
import { getDeadlineStatus } from "@/lib/deadline";
import { formatJstDateWithWeekday } from "@/lib/date";
import DeadlineBadge from "./DeadlineBadge";
import { isFree } from "@/lib/fee";
import { coverImageSrc } from "@/lib/cloudinary-url";
import { track } from "@/lib/track";

// ラベル（対象学年・形式・無料・季節）。色で目立たせず、線と補助の文字色だけで並べる
const LABEL_CLASS = "border border-line rounded-full px-2 py-0.5 text-xs text-navy-sub whitespace-nowrap";

/** カードに並べるラベル。対象学年は1つにまとめる */
export function activityLabels(post: Post): string[] {
  const season = post.tags.find((tag) => SEASON_TAGS.includes(tag));
  return [
    post.targetGrade.join("・"),
    post.format,
    isFree(post.fee) ? "無料" : "",
    season ?? "",
  ].filter((label) => label !== "");
}

// 活動カード A型（16:9の画像が上、情報が下）。トップの各列、詳細ページの「関連する活動」などで使う。
//   - 面は白、線は紺8%、角丸16px。hover と キーボードのフォーカスで線が濃くなり、画像が少し寄る。影は hover だけ
//     （フォーカスは全体共通のフォーカス枠が影の位置に出るため、重ねない）。
//   - 並べたときに位置がそろうよう、タイトルは2行分、主催者は1行分の高さを常に取り、締切は下端に固定する。
//     親（li など）の高さいっぱいに伸びるので、行の中でいちばん高いカードに合う。
export default function ActivityCard({
  post,
  imagePriority = false,
}: {
  post: Post;
  imagePriority?: boolean;
}) {
  const status = getDeadlineStatus(post.deadline);
  const labels = activityLabels(post);

  return (
    <Link
      href={`/posts/${post.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-card border border-line bg-white transition-[border-color,box-shadow] duration-slow ease-enter hover:border-line-strong hover:shadow-card focus-visible:border-line-strong"
      onClick={() => track("card_click", {
        activity_id: post.id,
        slug: post.slug,
        metadata: { category: post.category, tags: post.tags },
      })}
    >
      {/* 画像。拡大は外枠にかける（FallbackImage が画像自体に opacity の transition を持つため） */}
      <div data-card-image className="relative w-full aspect-video shrink-0 overflow-hidden bg-[#FFFFF0]">
        <div className="absolute inset-0 transition-transform duration-slow ease-enter group-hover:scale-[1.04] group-focus-visible:scale-[1.04]">
          <FallbackImage
            src={post.imageUrl ? coverImageSrc(post.imageUrl, post.id) : "/noimage.svg"}
            alt={post.imageUrl ? post.title : ""}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            priority={imagePriority}
            className="object-cover"
          />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        {post.category && (
          <div className="mb-2 flex">
            <span className={CATEGORY_TAG_CLASS}>{post.category}</span>
          </div>
        )}
        <h3 className="text-navy text-lg font-bold leading-snug line-clamp-2 min-h-[2lh]">{post.title}</h3>
        <p className="mt-1 text-sm text-navy-sub line-clamp-1 min-h-[1lh]">{post.organizer}</p>
        {labels.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {labels.map((label) => (
              <li key={label} className={LABEL_CLASS}>{label}</li>
            ))}
          </ul>
        )}
        {/* 締切。8日以上先は日付だけ、7日前からバッジが付く（DeadlineBadge） */}
        <div className="mt-auto pt-4">
          {/* min-h はバッジの高さ。バッジのあるなしでカードの高さが変わらないようにする */}
          <div className="flex min-h-[calc(theme(spacing.6)+theme(spacing.3)+1px)] items-center justify-between gap-2 border-t border-line pt-3">
            <p className={`text-sm font-bold ${status.kind === "closed" ? "text-navy-sub" : "text-navy"}`}>
              <span className="mr-2 text-xs font-normal text-navy-sub">締切</span>
              {post.deadline ? formatJstDateWithWeekday(post.deadline) : "随時募集"}
            </p>
            <DeadlineBadge status={status} />
          </div>
        </div>
      </div>
    </Link>
  );
}
