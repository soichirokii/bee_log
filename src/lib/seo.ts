import type { Post } from "@/types/notion";
import { CATEGORY_NAMES } from "@/constants/categories";
import { BASE_URL } from "@/constants/site";
import { formatJstDate } from "@/lib/date";

// 検索結果に出す文言（title・description・見出し）と構造化データの組み立てを1か所にまとめる。
// サーバー（metadata・JSON-LD）とクライアント（/search の見出し）の両方から使う。

export const SITE_TITLE = "BEE log｜中学生・高校生向けの課外活動・コンテスト・イベント情報を探せる探究メディア";

/** 検索結果の説明文の目安（日本語で120字前後を超えると切れて表示される） */
const META_DESCRIPTION_MAX = 120;

/** 1段落目をそのまま説明文にする最短の長さ（短すぎる段落は、続きの文も足して120字まで使う） */
const META_FIRST_PARAGRAPH_MIN = 60;

/** 概要文を検索結果用の説明文にする。
 *  概要が段落に分かれていて、1段落目が60〜120字ならその段落だけを使う（段落の途中の文や「」の途中で切らないため）。
 *  それ以外は120字以内の最後の文で切り、文がなければ省略記号を付ける */
export function toMetaDescription(text: string): string {
  const firstParagraph = text.trim().split(/\n\s*\n|\n/)[0]?.replace(/\s+/g, " ").trim() ?? "";
  if (firstParagraph.length >= META_FIRST_PARAGRAPH_MIN && firstParagraph.length <= META_DESCRIPTION_MAX && firstParagraph !== text.trim()) {
    return firstParagraph;
  }
  const oneLine = text.replace(/\s+/g, " ").trim();
  if (oneLine.length <= META_DESCRIPTION_MAX) return oneLine;
  const head = oneLine.slice(0, META_DESCRIPTION_MAX);
  const lastStop = Math.max(head.lastIndexOf("。"), head.lastIndexOf("！"), head.lastIndexOf("？"));
  return lastStop > 0 ? head.slice(0, lastStop + 1) : `${head.slice(0, META_DESCRIPTION_MAX - 1)}…`;
}

/** 記事の title。締切前は締切日を、締切後（毎年開催で残している記事）は次回情報であることを添える。
 *  記事に応募方法の説明はない（概要と条件だけ）ので、「応募方法」とは書かない */
export function postTitle(post: Post, isClosed: boolean): string {
  if (isClosed) return `${post.title}｜受付終了・次回情報`;
  return post.deadline ? `${post.title}｜${formatJstDate(post.deadline)}締切` : post.title;
}

// ── /search（絞り込みなし） ──

export const SEARCH_TITLE = "高校生向けの課外活動を探す｜締切・対象学年で絞り込み｜BEE log";

/** /search の説明文。件数が取れなかった・0件のときは件数を外した文にする */
export function searchDescription(openCount: number | null): string {
  const listed = openCount ? `${openCount}件` : "活動";
  return `中高生が学校の外で挑戦できる課外活動を探せます。いま応募できる${listed}を、締切の近い順に掲載。対象学年や形式で絞り込めます。無料・会員登録なしで使えます。`;
}

// ── /search のカテゴリ一覧 ──
// カテゴリ個別ページは作らない方針なので、/search?category=〇〇 をそのカテゴリの一覧として検索結果に出す。
// カテゴリ1つだけの絞り込みに限り、それ以外（キーワード・複数条件・ページ送り）は無数に組み合わせができるので出さない。

export function isListingCategory(category: string): boolean {
  return CATEGORY_NAMES.includes(category);
}

export function categoryListingHeading(category: string | null): string {
  return category ? `${category}の募集一覧` : "課外活動を探す";
}

export function categoryListingDescription(category: string): string {
  return `10代が今応募できる${category}を、締切が近い順にまとめています。対象学年・オンラインかどうか・参加費もひと目でわかります。`;
}

export function categoryListingPath(category: string): string {
  return `/search?category=${encodeURIComponent(category)}`;
}

/** 活動一覧の ItemList（トップ・/search）。並び順は画面と同じにする */
export function activityItemListJsonLd(posts: Post[], name: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: posts.map((post, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${BASE_URL}/posts/${post.slug}`,
      name: post.title,
    })),
  };
}
