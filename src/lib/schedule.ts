// Notion の「活動期間」テキストを日程のステップに分ける。
// 例: "エントリー：2026年9月1日〜9月30日、FINAL PITCH：12月20日（日）＠会場"
//   → [{ label: "エントリー", value: "2026年9月1日〜9月30日" }, { label: "FINAL PITCH", value: "12月20日（日）＠会場" }]
// 「ラベル：内容」の形でない部分は label: null のまま返す（文章はそのまま出す）。

import { formatJstDateRange } from "@/lib/date";
import type { Post } from "@/types/notion";

export type ScheduleStep = { label: string | null; value: string };

// 括弧の中の「、」では分けない（例: "通年（A、B）"）
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "（" || ch === "(") depth++;
    if ((ch === "）" || ch === ")") && depth > 0) depth--;
    if (ch === "、" && depth === 0) {
      parts.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  parts.push(current);
  return parts.map((p) => p.trim()).filter(Boolean);
}

const LABELED_STEP = /^([^：:]{1,20})([：:])\s*(.+)$/;
// 日付や時刻の途中にあるコロンを、ラベルの区切りと誤認しないための条件。
// "10:00〜16:30"（数字だけ）、"2026年12月10日（木）17:30開場"（日付を含む）、"午後1:30"（半角コロンの前が数字）、
// "締切 12：00"（時刻の全角コロン）はラベルにしない。"一次審査" "第1次審査" "上位100件の発表" "Day2" "2日目" はラベルにする。
const DIGITS_ONLY = /^[\d\s]+$/;
// ラベル側に日付・時刻が入っていたらラベルにしない。"2日目" の「日」は日付ではないので除く
const DATE_LIKE = /\d\s*(?:[年月時分]|日(?!目))|[〜~／/]/;
const ENDS_WITH_DIGIT = /\d$/;
// 「数字で終わるラベル：2桁の数字」は時刻の分（"締切 12：00"）とみなす。ただし "Day2：12月27日" のように
// 2桁の後が年・月・日なら日付なのでラベルにする
const STARTS_LIKE_MINUTES = /^\d{2}(?![\d年月日/])/;

function isLabel(label: string, colon: string, value: string): boolean {
  if (!label || DIGITS_ONLY.test(label) || DATE_LIKE.test(label)) return false;
  if (!ENDS_WITH_DIGIT.test(label)) return true;
  return colon === "：" && !STARTS_LIKE_MINUTES.test(value);
}

export function parseSchedule(period: string): ScheduleStep[] {
  return splitTopLevel(period.trim()).map((part) => {
    const match = LABELED_STEP.exec(part);
    if (!match) return { label: null, value: part };
    const label = match[1].trim();
    const value = match[3].trim();
    return isLabel(label, match[2], value) ? { label, value } : { label: null, value: part };
  });
}

/** 記事ページに出す日程。締切は締切ブロックにあるので重ねない。
 *  「ラベル：」がない1行だけの文章には「活動期間」と見出しを付け、活動期間が空で開催日だけあるときは開催日を1ステップにする */
export function postScheduleSteps({ period, eventStartDate, eventEndDate }: Pick<Post, "period" | "eventStartDate" | "eventEndDate">): ScheduleStep[] {
  const steps = parseSchedule(period);
  if (steps.length === 1 && steps[0].label === null) return [{ label: "活動期間", value: steps[0].value }];
  if (steps.length > 0) return steps;
  return eventStartDate ? [{ label: "開催日", value: formatJstDateRange(eventStartDate, eventEndDate) }] : [];
}

// 「＠会場名」で書かれた会場を取り出す（複数あれば最後＝本選や最終審査の会場）。なければ null。
// 例: "最終審査会：2027年3月13日（土）＠神奈川大学みなとみらいキャンパス" → "神奈川大学みなとみらいキャンパス"
const VENUE = /＠\s*([^、（()）＠]+)/g;

export function extractVenue(period: string): string | null {
  const venues = [...period.matchAll(VENUE)].map((match) => match[1].trim()).filter(Boolean);
  return venues.length > 0 ? venues[venues.length - 1] : null;
}
