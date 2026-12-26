// 締切月ごとのまとめ（/deadlines と /deadlines/2027-01）の、月の数え方・文言・URL をまとめる。
// 月は JST の "YYYY-MM" で扱う。サーバーとクライアント（トップ・探すページの月のリンク）の両方から使う。
import type { Post } from "@/types/notion";
import { toJstDateString } from "@/lib/date";
import { splitSentences } from "@/lib/seo";

export const DEADLINES_PATH = "/deadlines";
export const DEADLINES_LABEL = "締切の月から探す";
export const DEADLINES_TITLE = "締切の月から探す｜中学生・高校生向けのコンテスト・課外活動";

/** まとめの対象学年。絞り込みの選択肢にも使う */
export const TARGET_GRADES = ["中学生", "高校生"];

/** その月に締切がある活動の数 */
export type DeadlineMonth = { month: string; count: number };

/** "2027-01" の形で、実在する月か */
export function isMonth(value: string): boolean {
  return /^20\d{2}-(0[1-9]|1[0-2])$/.test(value);
}

/** 締切の月（JST）。時刻付き・海外の時間帯の締切も、サイトの表示と同じ日付で数える */
export function deadlineMonthOf(post: Post): string | null {
  return post.deadline ? toJstDateString(post.deadline).slice(0, 7) : null;
}

/** まとめに載せる活動。「中学生・高校生向け」のページなので、大学生だけが対象の活動は載せない */
export function isListedInMonths(post: Post): boolean {
  return post.deadline !== null && post.targetGrade.some((grade) => TARGET_GRADES.includes(grade));
}

export function postsInMonth(posts: Post[], month: string): Post[] {
  return posts.filter((post) => isListedInMonths(post) && deadlineMonthOf(post) === month);
}

/** 募集中の活動がある月を、近い順に件数つきで返す。posts には募集中の活動を渡す */
export function openDeadlineMonths(openPosts: Post[]): DeadlineMonth[] {
  const counts = new Map<string, number>();
  for (const post of openPosts) {
    const month = deadlineMonthOf(post);
    if (month && isListedInMonths(post)) counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  return [...counts].map(([month, count]) => ({ month, count })).sort((a, b) => a.month.localeCompare(b.month));
}

/** 締切日（JST の YYYY-MM-DD）ごとに、元の並び順のまままとめる */
export function groupByDeadlineDate(posts: Post[]): { date: string; posts: Post[] }[] {
  const groups = new Map<string, Post[]>();
  for (const post of posts) {
    if (!post.deadline) continue;
    const date = toJstDateString(post.deadline);
    groups.set(date, [...(groups.get(date) ?? []), post]);
  }
  return [...groups].map(([date, grouped]) => ({ date, posts: grouped }));
}

export function deadlineMonthPath(month: string): string {
  return `${DEADLINES_PATH}/${month}`;
}

/** "2027年" */
export function yearLabel(month: string): string {
  return `${Number(month.slice(0, 4))}年`;
}

/** "1月締切" */
export function monthLabel(month: string): string {
  return `${Number(month.slice(5, 7))}月締切`;
}

/** "2027年1月締切" */
export function fullMonthLabel(month: string): string {
  return `${yearLabel(month)}${monthLabel(month)}`;
}

/** 絞り込みの選択肢に出す月の名前（"1月"）。months の中に同じ月が2年ぶんあるときは、2つ目から "2028年1月" と年を付ける */
export function monthOptionLabel(month: string, months: DeadlineMonth[]): string {
  const sameName = months.find((item) => item.month.slice(5) === month.slice(5));
  const name = `${Number(month.slice(5, 7))}月`;
  return !sameName || sameName.month === month ? name : `${yearLabel(month)}${name}`;
}

/** h1。スマホでは意味の切れ目（「の」の後ろ）で折り返せるよう、2つに分けて返す */
export function monthHeadingParts(month: string): [string, string] {
  return [`${fullMonthLabel(month)}の`, "課外活動まとめ"];
}

export function monthTitle(month: string): string {
  return `${fullMonthLabel(month)}のコンテスト・課外活動まとめ｜中学生・高校生向け`;
}

/** h1 の下の導入文 */
export function monthIntro(month: string, openPosts: Post[]): string {
  const monthName = `${yearLabel(month)}${Number(month.slice(5, 7))}月`;
  if (openPosts.length === 0) return `${monthName}に応募を締め切る活動の募集は、すべて終わりました。`;
  return [
    `${monthName}に応募を締め切る、中学生・高校生向けのコンテストや課外活動を${openPosts.length}件まとめました。`,
    openPosts.length > 1 ? "締切が近い順に並べています。" : "",
  ].join("");
}

/** 短い紹介。概要は問いかけで始まることが多いので、「〇〇は、…です。」と言い切る最初の文を使う */
export function shortIntro(summary: string): string {
  return splitSentences(summary.replace(/\s+/g, " ").trim()).find((sentence) => sentence.endsWith("。")) ?? "";
}
