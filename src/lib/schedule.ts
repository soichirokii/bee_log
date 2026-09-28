// Notion の「活動期間」テキストを日程のステップに分ける。
// 例: "エントリー：2026年9月1日〜9月30日、FINAL PITCH：12月20日（日）＠会場"
//   → [{ label: "エントリー", value: "2026年9月1日〜9月30日" }, { label: "FINAL PITCH", value: "12月20日（日）＠会場" }]
// 「ラベル：内容」の形でない部分は label: null のまま返す（文章はそのまま出す）。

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

// ラベルには数字を含めない。"10:00〜16:30" の ":" をラベルの区切りと誤認しないため
const LABELED_STEP = /^([^：:\d]{1,20})[：:]\s*(.+)$/;

export function parseSchedule(period: string): ScheduleStep[] {
  return splitTopLevel(period.trim()).map((part) => {
    const match = LABELED_STEP.exec(part);
    return match ? { label: match[1].trim(), value: match[2].trim() } : { label: null, value: part };
  });
}
