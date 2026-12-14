import { hasRegionalDeadline, REGIONAL_DEADLINE_SUMMARY } from "@/lib/regional-deadline";
import type { Metadata } from "next";
import type { Post } from "@/types/notion";
import { CATEGORY_NAMES } from "@/constants/categories";
import { BASE_URL } from "@/constants/site";
import { formatDeadline, formatJstDate } from "@/lib/date";
import { isFree } from "@/lib/fee";

// 検索結果に出す文言（title・description・見出し）と構造化データの組み立てを1か所にまとめる。
// サーバー（metadata・JSON-LD）とクライアント（/search の見出し）の両方から使う。

export const SITE_TITLE = "BEE log｜中学生・高校生向けの課外活動・コンテスト・イベント情報を探せる探究メディア";

/** サイトの紹介文（トップの説明文・構造化データ・llms.txt で共通） */
export const SITE_DESCRIPTION =
  "BEE logは、10代のための探究・課外活動メディアです。コンテスト、インターン、留学、イベントなどの挑戦の機会を見つけ、自分の興味や可能性を広げるきっかけを届けます。";

/** 構造化データで BEE log という組織を指す ID */
export const ORGANIZATION_ID = `${BASE_URL}/#organization`;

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
  if (hasRegionalDeadline(post.id)) return `${post.title}｜地域別締切12/1・12/10`;
  return post.deadline ? `${post.title}｜${formatJstDate(post.deadline)}締切` : post.title;
}

/** 記事の検索結果の説明文。活動名で検索した人が、開く前に締切・対象・参加費を確かめられるよう事実を先に置き、
 *  残りの字数に概要の文を収まるだけ続ける。
 *  締切後（毎年開催で残している記事）は、前回の募集が終わったことと次回の目安を先に書く。
 *  参加費は無料と判定できるときだけ書く（空欄・有料・条件つきは書かない） */
export function postMetaDescription(post: Post, isClosed: boolean): string {
  const audience = post.targetGrade.length > 0 ? `${post.targetGrade.join("・")}向け` : "";
  const facts = isClosed
    ? [
        post.deadline ? `前回（${formatJstDate(post.deadline)}締切）の募集は終了しました` : "前回の募集は終了しました",
        post.recruitSeason ? `次回の目安：${post.recruitSeason}` : "",
        audience,
      ]
    : [
        hasRegionalDeadline(post.id) ? REGIONAL_DEADLINE_SUMMARY : post.deadline ? `締切${formatDeadline(post.deadline)}` : "",
        audience,
        isFree(post.fee) ? "参加費無料" : "",
        post.format,
      ];
  const lead = `${facts.map((fact) => fact.trim()).filter(Boolean).join("｜")}。`;
  return `${lead}${summarySentencesWithin(post.summary, META_DESCRIPTION_MAX - lead.length)}`;
}

/** 文の途中で切った説明文を出さないため、続きは最低これだけの字数が残るときだけ省略記号つきで足す */
const META_TAIL_MIN = 30;

/** 文の終わり。「！」は「トビタテ！」「中高生！」のように名前の中にも出てくるので、
 *  ひらがなのすぐ後ろ（「見逃せません！」「みてください！」のような文末）のときだけ文の終わりとみなす */
const SENTENCE_END = /[。？?]+|(?<=[ぁ-ゖ])[！!]+/g;

/** 概要を文に分ける（区切りの記号は前の文に含める） */
export function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  let start = 0;
  for (const match of text.matchAll(SENTENCE_END)) {
    const end = (match.index ?? 0) + match[0].length;
    sentences.push(text.slice(start, end));
    start = end;
  }
  if (start < text.length) sentences.push(text.slice(start));
  return sentences.map((sentence) => sentence.trim()).filter(Boolean);
}

/** 概要の文を先頭から、字数の上限に収まるだけつなげる。1文目も入らないときは、余白が十分なら省略記号で切る */
function summarySentencesWithin(summary: string, limit: number): string {
  const oneLine = summary.replace(/\s+/g, " ").trim();
  const sentences = splitSentences(oneLine);
  let result = "";
  for (const sentence of sentences) {
    const next = result + sentence.trim();
    if (next.length > limit) break;
    result = next;
  }
  if (result || limit < META_TAIL_MIN || !oneLine) return result;
  return `${oneLine.slice(0, limit - 1)}…`;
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

/** /search（絞り込みなし）へのリンクの行き先を言葉で伝えるとき（View more の読み上げなど）の文言 */
export const ALL_OPEN_ACTIVITIES_LABEL = "募集中の活動をすべて見る";

export function categoryListingHeading(category: string | null): string {
  return category ? `${category}の募集一覧` : "課外活動を探す";
}

/** カテゴリ一覧の title・説明文・h1 の下の導入文を、カテゴリごとに書き分ける。
 *  載せている活動の種類と合う言い方にする（活動が入れ替わっても古くならないよう、件数や個別の活動名は書かない）。
 *  書き分けていないカテゴリは、共通の言い方（下の関数）を使う */
type CategoryListingCopy = { title: string; description: string; intro: string };

const CATEGORY_LISTING_COPY: Record<string, CategoryListingCopy> = {
  "コンテスト・大会": {
    title: "中学生・高校生向けコンテスト・大会の募集一覧",
    description:
      "探究の発表、地域やSDGsのアイデア、動画・イラストなどの作品づくり。中学生・高校生がいま応募できるコンテスト・大会を、締切が近い順に紹介します。",
    intro: "探究の発表、地域やSDGsのアイデア、動画・イラストなどの作品づくりまで、いま応募できるコンテストを締切が近い順に並べています。",
  },
  "起業・ビジネス": {
    title: "中学生・高校生向けビジネスコンテスト・起業プログラムの募集一覧",
    description:
      "ビジネスプランを競う大会、企業のテーマに挑むコンテスト、起業を体験できるプログラムなど。中学生・高校生がいま応募できるものを、締切が近い順に紹介します。",
    intro: "ビジネスプランを競う大会、企業のテーマに挑むコンテスト、起業を体験できるプログラムなど、いま応募できるものを締切が近い順に並べています。",
  },
};

export function categoryListingTitle(category: string): string {
  return CATEGORY_LISTING_COPY[category]?.title ?? `10代向け${categoryListingHeading(category)}`;
}

export function categoryListingDescription(category: string): string {
  return (
    CATEGORY_LISTING_COPY[category]?.description ??
    `10代が今応募できる${category}を、締切が近い順にまとめています。対象学年・オンラインかどうか・参加費もひと目でわかります。`
  );
}

/** h1 の下に出す導入文。書き分けていないカテゴリと、カテゴリ一覧でないときは出さない */
export function categoryListingIntro(category: string | null): string | null {
  return category ? (CATEGORY_LISTING_COPY[category]?.intro ?? null) : null;
}

export function categoryListingPath(category: string): string {
  return `/search?category=${encodeURIComponent(category)}`;
}

/** 一覧の2ページ目以降の URL。ページごとに中身が違うので、1ページ目とは別の正規 URL にする */
export function listingPagePath(path: string, page: number): string {
  return page > 1 ? `${path}${path.includes("?") ? "&" : "?"}page=${page}` : path;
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

/** 一覧ページを共有したときの情報。openGraph・twitter は layout の設定を丸ごと置き換えるので、画像なども書く */
export function pageSocialMetadata(path: string, title: string, description: string): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      url: path,
      siteName: "BEE log",
      locale: "ja_JP",
      title,
      description,
      images: [{ url: "/ogp.png", width: 1200, height: 630, alt: "BEE log" }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/ogp.png"] },
  };
}
