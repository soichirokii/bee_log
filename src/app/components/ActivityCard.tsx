"use client";

import { hasRegionalDeadline, REGIONAL_DEADLINE_SUMMARY } from "@/lib/regional-deadline";

import Link from "next/link";
import FallbackImage from "@/components/FallbackImage";
import { Post } from "@/types/notion";
import { CATEGORY_TAG_CLASS, SEASON_TAGS } from "@/constants/categories";
import { useDeadlineStatus } from "@/lib/use-deadline-status";
import { formatDeadline, formatDeadlineWithYear } from "@/lib/date";
import DeadlineBadge from "./DeadlineBadge";
import { isFree } from "@/lib/fee";
import { coverImageSrc, IMAGE_WIDTH } from "@/lib/cloudinary-url";
import { NOIMAGE_SRC } from "@/lib/noimage";
import { track } from "@/lib/track";
import { CARD_MOTION_CLASS, CARD_PRESS_CLASS } from "@/constants/buttons";

// 面：温かいアイボリー、線は紺8%、角丸16px。hover と キーボードのフォーカスで線が濃くなり、画像が少し寄る。影は hover だけ
// （フォーカスは全体共通のフォーカス枠が影の位置に出るため、重ねない）。押すとカード全体が少し縮む（幅が広いので浅い --press-scale-wide）。
// h-full で親（li など）の高さいっぱいに伸びるので、行の中でいちばん高いカードに合う。
const CARD_CLASS = `group flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface ${CARD_MOTION_CLASS} ${CARD_PRESS_CLASS} focus-visible:border-line-strong`;
// 画像の寄り。拡大は外枠にかける（FallbackImage が画像自体に opacity の transition を持つため）
const IMAGE_ZOOM_CLASS =
  "absolute inset-0 transition-transform duration-slow ease-enter group-hover:scale-[1.04] group-focus-visible:scale-[1.04]";
// ラベル（対象学年・形式・無料・季節）。色で目立たせず、線と補助の文字色だけで並べる
const LABEL_CLASS = "border border-line rounded-full px-2 py-0.5 text-xs text-navy-sub";

/** カードに並べるラベル。対象学年は1つにまとめる。
 *  detailed（締切月のまとめ）では、無料以外の参加費も書く。空欄は無料と誤解されないよう「公式サイトで確認」とする */
function activityLabels(post: Post, detailed: boolean): string[] {
  const season = post.tags.find((tag) => SEASON_TAGS.includes(tag));
  return [
    post.targetGrade.join("・"),
    post.format,
    isFree(post.fee) ? "無料" : detailed ? `参加費 ${post.fee.trim() || "公式サイトで確認"}` : "",
    season ?? "",
  ].filter((label) => label !== "");
}

// カテゴリ・タイトル・主催者。A型とB型で同じ並び。
// 横に並べたときにそろうよう、タイトルは2行分・主催者は1行分の高さを常に取る（titleClass で指定）
function CardHeading({ post, titleClass }: { post: Post; titleClass: string }) {
  return (
    <>
      {post.category && (
        <div className="mb-2 flex">
          <span className={CATEGORY_TAG_CLASS}>{post.category}</span>
        </div>
      )}
      <h3 className={`text-navy font-bold leading-snug line-clamp-2 ${titleClass}`}>{post.title}</h3>
      <p className="mt-1 text-sm text-navy-sub line-clamp-1 min-h-[1lh]">{post.organizer}</p>
    </>
  );
}

function CardLabels({ post, detailed = false }: { post: Post; detailed?: boolean }) {
  const labels = activityLabels(post, detailed);
  return (
    <>
      {labels.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {labels.map((label) => (
            <li key={label} className={`${LABEL_CLASS} ${detailed ? "whitespace-normal" : "whitespace-nowrap"}`}>{label}</li>
          ))}
        </ul>
      )}
    </>
  );
}

// 締切の行。カードの下端に固定する。8日以上先は日付だけ、7日前からバッジが付く（DeadlineBadge）
function CardDeadline({ post, withYear = false }: { post: Post; withYear?: boolean }) {
  // 一覧のHTMLが少し古くても、表示したあと現在時刻で判定し直す（締切後に「本日締切」のまま残らないように）
  const { status } = useDeadlineStatus(post.deadline);
  return (
    <div className="mt-auto pt-4">
      {/* min-h はバッジの高さ。バッジのあるなしでカードの高さが変わらないようにする */}
      <div className="flex min-h-[calc(theme(spacing.6)+theme(spacing.3)+1px)] items-center justify-between gap-2 border-t border-line pt-3">
        <p className={`text-sm font-bold ${status.kind === "closed" ? "text-navy-sub" : "text-navy"}`}>
          <span className="mr-2 text-xs font-normal text-navy-sub">{hasRegionalDeadline(post.id) ? "最終締切" : "締切"}</span>
          {post.deadline ? (withYear ? formatDeadlineWithYear : formatDeadline)(post.deadline) : "随時募集"}
        </p>
        <DeadlineBadge status={status} />
      </div>
      {hasRegionalDeadline(post.id) && <p className="mt-2 text-xs text-navy-sub">{REGIONAL_DEADLINE_SUMMARY}</p>}
    </div>
  );
}

// 活動カード。同じ情報から2つの形を作る。
//   - tall（A型）：16:9の画像が上、情報が下。トップの各列、詳細ページの「関連する活動」など
//   - wide（B型）：文字が左、正方形のサムネが右。探すページの一覧
export default function ActivityCard({
  post,
  layout = "tall",
  imagePriority = false,
  intro,
}: {
  post: Post;
  layout?: "tall" | "wide";
  imagePriority?: boolean;
  /** 短い紹介文（wide だけ）。渡すとカードに載せ、参加費は無料以外も、締切は年も書く（締切月のまとめ） */
  intro?: string;
}) {
  const linkProps = {
    href: `/posts/${post.slug}`,
    onClick: () => track("card_click", {
      activity_id: post.id,
      slug: post.slug,
      metadata: { category: post.category, tags: post.tags },
    }),
  };
  // 画像のないカードは alt を空にする（タイトルは見出しで読まれる）
  const alt = post.imageUrl ? post.title : "";

  if (layout === "wide") {
    return (
      <Link {...linkProps} className={`${CARD_CLASS} p-4`}>
        {/* 紹介文があるときは、スマホでは画像の下まで幅いっぱいに使い、md 以上では画像の左に収める */}
        <div className={intro === undefined ? "flex items-start gap-4" : "grid grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_1fr] items-start gap-x-4"}>
          <div className="flex min-w-0 flex-1 flex-col">
            {/* タイトルは常に2行分の高さを取る。2列で並ぶ幅（lg 以上）で高さがそろうほか、
                読み込み中の代わりのフォントと本来のフォントで行数が変わっても、カードの高さが変わらない（CLS） */}
            <CardHeading post={post} titleClass={intro === undefined ? "text-base min-h-[2lh]" : "text-base"} />
            {intro === undefined && <CardLabels post={post} />}
          </div>
          {/* shrink-0 と固定の幅で、長いタイトルや主催者名に押されてもつぶれない */}
          <div data-card-image className={`relative aspect-square w-24 shrink-0 overflow-hidden rounded-lg bg-[#FFFFF0] xl:w-32 ${intro === undefined ? "" : "md:row-span-2"}`}>
            <div className={IMAGE_ZOOM_CLASS}>
              <FallbackImage
                src={post.imageUrl ? coverImageSrc(post.imageUrl, post.id, "square", IMAGE_WIDTH.thumb) : NOIMAGE_SRC}
                alt={alt}
                fill
                sizes="128px"
                priority={imagePriority}
                className="object-cover"
              />
            </div>
          </div>
          {intro !== undefined && (
            <div className="col-span-2 min-w-0 md:col-span-1">
              {intro && <p className="mt-2 text-sm leading-relaxed text-navy">{intro}</p>}
              <CardLabels post={post} detailed />
            </div>
          )}
        </div>
        <CardDeadline post={post} withYear={intro !== undefined} />
      </Link>
    );
  }

  return (
    <Link {...linkProps} className={CARD_CLASS}>
      <div data-card-image className="relative w-full aspect-video shrink-0 overflow-hidden bg-[#FFFFF0]">
        <div className={IMAGE_ZOOM_CLASS}>
          <FallbackImage
            src={post.imageUrl ? coverImageSrc(post.imageUrl, post.id) : NOIMAGE_SRC}
            alt={alt}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            priority={imagePriority}
            className="object-cover"
          />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <CardHeading post={post} titleClass="text-lg min-h-[2lh]" />
        <CardLabels post={post} />
        <CardDeadline post={post} />
      </div>
    </Link>
  );
}
