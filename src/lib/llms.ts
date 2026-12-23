import type { Post } from "@/types/notion";
import { BASE_URL } from "@/constants/site";
import { toJstDateString } from "@/lib/date";
import { DEADLINES_LABEL, DEADLINES_PATH } from "@/lib/deadline-months";
import { SITE_DESCRIPTION } from "@/lib/seo";
import { EDITORIAL_POLICY_LABEL, EDITORIAL_POLICY_PATH } from "@/lib/site-links";
import { topicPath, TOPICS } from "@/lib/topics";

// /llms.txt・/llms-full.txt（LLM向けサイト案内, https://llmstxt.org/）の本文を組み立てる。
// 記事データは呼び出し側で getPublishedPosts() から渡す（Notionのブロック本文は使わない）。

const SITE_NAME = "BEE log";

const MAIN_PAGES = [
  { name: "トップ", path: "", description: "おすすめの活動とカテゴリ別の新着活動" },
  { name: "活動を探す", path: "/search", description: "キーワード・カテゴリ・対象学年・形式で活動を検索" },
  { name: DEADLINES_LABEL, path: DEADLINES_PATH, description: "募集中の活動を締切の月ごとにまとめた一覧" },
  ...TOPICS.map((topic) => ({ name: topic.label, path: topicPath(topic), description: topic.description })),
  { name: "About", path: "/about", description: "BEE logについて" },
  { name: EDITORIAL_POLICY_LABEL, path: EDITORIAL_POLICY_PATH, description: "活動の選び方と情報の確かめ方、掲載依頼の受付" },
];

export const LLMS_TXT_HEADERS = { "Content-Type": "text/plain; charset=utf-8" };

// Markdownのリスト1行に収めるため改行・連続空白を1つの空白にまとめる
function toSingleLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function postUrl(post: Post): string {
  return `${BASE_URL}/posts/${post.slug}`;
}

function buildHeader(): string[] {
  return [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "## 主要ページ",
    "",
    ...MAIN_PAGES.map((page) => `- [${page.name}](${BASE_URL}${page.path}): ${page.description}`),
    "",
  ];
}

export function buildLlmsTxt(posts: Post[]): string {
  const lines = [
    ...buildHeader(),
    "## 募集中の活動",
    "",
    ...posts.map((post) => {
      const summary = toSingleLine(post.summary);
      return `- [${post.title}](${postUrl(post)})${summary ? `: ${summary}` : ""}`;
    }),
  ];
  return lines.join("\n") + "\n";
}

export function buildLlmsFullTxt(posts: Post[]): string {
  const lines = [...buildHeader(), "## 募集中の活動", ""];

  for (const post of posts) {
    // 値が空の項目は出力しない
    const fields: [string, string][] = [
      ["URL", postUrl(post)],
      ["主催者", post.organizer],
      ["カテゴリ", post.category],
      // 時刻付きの締切（海外の時間帯など）もサイトの表示と同じJSTの日付にそろえる
      ["締切日", post.deadline ? toJstDateString(post.deadline) : ""],
      ["対象学年", post.targetGrade.join("、")],
      ["参加費", post.fee],
      ["形式", post.format],
      ["地域", post.region],
    ];
    lines.push(`### ${post.title}`, "");
    lines.push(...fields.filter(([, value]) => value.trim()).map(([label, value]) => `- ${label}: ${toSingleLine(value)}`));
    if (post.summary.trim()) lines.push("", post.summary.trim());
    // 編集部のひとこと（だれに向いているか・すすめる理由）。BEE log ならではの情報なので AI 検索にも渡す
    if (post.comment.trim()) lines.push("", `BEE logのひとこと: ${toSingleLine(post.comment)}`);
    lines.push("");
  }

  return lines.join("\n");
}
