// 締切の判定（src/lib/deadline.ts・date.ts）の回帰テスト。ビルドもサーバーも要らない。
//
//   npm run check:deadline
//
// 日付だけ・JSTの時刻付き・海外の時間帯の締切について、締切前・締切直後・翌日の判定が
// カード／記事詳細／応募ボタン（クリック時を含む）／一覧／構造化データ／自動非公開で食い違わないかを確かめる。
// それぞれの画面は同じ getDeadlineStatus を使うので、ここではその判定と、一覧・自動非公開の Notion の絞り込み幅、
// ページを開いたまま締切を迎えたときに判定し直す時刻（nextDeadlineStatusChangeAt）を確かめる。
// 1つでも外れたら終了コード 1 で終わる。

import { register } from "node:module";

// src の中の "@/lib/〇〇" を、このスクリプトからも読めるようにする（tsconfig の paths と同じ対応）
const srcUrl = new URL("../src/", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(specifier, context, next) {
  if (specifier.startsWith("@/")) return next(${JSON.stringify(srcUrl)} + specifier.slice(2) + ".ts", context);
  return next(specifier, context);
}`),
);

// 型は tsc に src の型から読ませ、実行時は .ts のファイルを直接読む（node の型の取り除きで動かす）
const srcFile = (path: string): string => new URL(`../src/${path}.ts`, import.meta.url).href;
const { getDeadlineStatus, nextDeadlineStatusChangeAt, toStableDeadlineStatus } = (await import(srcFile("lib/deadline"))) as typeof import("../src/lib/deadline");
const { formatDeadline, shiftJstDate, todayJst, toJstDateString } = (await import(srcFile("lib/date"))) as typeof import("../src/lib/date");

let failures = 0;
function check(name: string, actual: unknown, expected: unknown): void {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `  期待: ${JSON.stringify(expected)}  実際: ${JSON.stringify(actual)}`}`);
}

const at = (iso: string): number => Date.parse(iso);

type Case = {
  label: string;
  // Notion の API が返しうる書き方（入力したオフセットのまま・UTC）
  values: string[];
  // 締切前（最後の受付時刻）・締切直後・翌日
  before: string;
  justAfter: string;
  nextDay: string;
  display: string;
  // 締切直後の時点で、次に判定し直す時刻（開いたまま締切を迎える直前の状態から）
  changeAt: string;
};

const cases: Case[] = [
  {
    label: "日付だけ（12/24）",
    values: ["2026-12-24"],
    before: "2026-12-24T23:59:59+09:00",
    justAfter: "2026-12-25T00:00:00+09:00",
    nextDay: "2026-12-25T12:00:00+09:00",
    display: "12月24日（木）",
    changeAt: "2026-12-25T00:00:00+09:00",
  },
  {
    label: "JSTの時刻付き（11/27 12:00）",
    values: ["2026-11-27T12:00:00.000+09:00", "2026-11-27T03:00:00.000Z"],
    before: "2026-11-27T12:00:59+09:00",
    justAfter: "2026-11-27T12:01:00+09:00",
    nextDay: "2026-11-28T09:00:00+09:00",
    display: "11月27日（金）12:00",
    changeAt: "2026-11-27T12:01:00+09:00",
  },
  {
    label: "JSTの時刻付き（1/19 23:59）",
    values: ["2027-01-19T23:59:00.000+09:00", "2027-01-19T14:59:00.000Z"],
    before: "2027-01-19T23:59:59+09:00",
    justAfter: "2027-01-20T00:00:00+09:00",
    nextDay: "2027-01-20T12:00:00+09:00",
    display: "2027年1月19日（火）23:59",
    changeAt: "2027-01-20T00:00:00+09:00",
  },
  {
    label: "米国太平洋標準時（12/31 23:59 PST = JST 1/1 16:59）",
    values: ["2026-12-31T23:59:00-08:00", "2026-12-31T23:59:00.000-08:00", "2027-01-01T07:59:00.000Z"],
    before: "2027-01-01T16:59:59+09:00",
    justAfter: "2027-01-01T17:00:00+09:00",
    nextDay: "2027-01-02T09:00:00+09:00",
    display: "2027年1月1日（金）16:59",
    changeAt: "2027-01-01T17:00:00+09:00",
  },
];

// Notion の日付の絞り込みが、時刻付きの締切をどの時間帯の日付で比べても取りこぼさないか。
// 入力したオフセット・UTC・JST の3通りの日付で比べる
function candidateDates(value: string): string[] {
  if (!value.includes("T")) return [value];
  return [value.slice(0, 10), new Date(Date.parse(value)).toISOString().slice(0, 10), toJstDateString(value)];
}

for (const c of cases) {
  console.log(`\n■ ${c.label}`);
  for (const value of c.values) {
    const kind = (now: string) => getDeadlineStatus(value, at(now)).kind;
    // カード・記事詳細の締切ブロック・応募ボタン（表示とクリック時）・モバイル固定バー・構造化データの availability は同じ判定
    check(`${value} 締切前は受付中`, kind(c.before) === "closed", false);
    check(`${value} 締切直後は締切済み`, kind(c.justAfter), "closed");
    check(`${value} 翌日は締切済み`, kind(c.nextDay), "closed");
    check(`${value} 表示（JST）`, formatDeadline(value).endsWith(c.display.replace(/^\d{4}年/, "")), true);

    // 一覧（getPublishedPosts）：締切前の時点で Notion の絞り込み（前日以降）に入る → JS の判定で受付中として残る
    const listFrom = shiftJstDate(todayJst(at(c.before)), -1);
    check(`${value} 締切前、一覧の取得範囲に入る`, candidateDates(value).every((d) => d >= listFrom), true);
    // 自動非公開（毎日0:05）：締切済みになった後の最初の実行で、Notion の絞り込み（翌日まで）に入り、締切済みと判定される
    const firstRunAfter = (() => {
      const closedAt = at(c.justAfter);
      const jstDate = todayJst(closedAt);
      const runToday = at(`${jstDate}T00:05:00+09:00`);
      return runToday >= closedAt ? runToday : at(`${shiftJstDate(jstDate, 1)}T00:05:00+09:00`);
    })();
    const cronTo = shiftJstDate(todayJst(firstRunAfter), 1);
    check(`${value} 締切後の最初の自動非公開で取得範囲に入る`, candidateDates(value).every((d) => d <= cronTo), true);
    check(`${value} 締切後の最初の自動非公開で締切済み`, getDeadlineStatus(value, firstRunAfter).kind, "closed");

    // ページを開いたまま締切を迎えた場合：締切前の時点から見た次の判定時刻が、締切済みになる時刻ちょうど
    const lastMinute = at(c.before) - 30 * 1000;
    check(`${value} 開いたまま締切を迎えたら判定し直す時刻`, nextDeadlineStatusChangeAt(value, lastMinute), at(c.changeAt));
    check(`${value} 締切済みになったら、それ以上判定し直さない`, nextDeadlineStatusChangeAt(value, at(c.justAfter)), null);
  }
}

console.log("\n■ その他");
check("締切なしは none", getDeadlineStatus(null).kind, "none");
check("日付だけ：7日前は「あと7日」", getDeadlineStatus("2026-12-24", at("2026-12-17T10:00:00+09:00")), { kind: "soon", daysLeft: 7 });
check("日付だけ：8日前はバッジなし", getDeadlineStatus("2026-12-24", at("2026-12-16T10:00:00+09:00")), { kind: "open", daysLeft: 8 });
check("時刻付き：当日の締切前は「本日締切」", getDeadlineStatus("2026-11-27T03:00:00.000Z", at("2026-11-27T09:00:00+09:00")).kind, "today");
check("時刻付き：前日のうちは「あと1日」", getDeadlineStatus("2026-11-27T03:00:00.000Z", at("2026-11-26T23:00:00+09:00")), { kind: "soon", daysLeft: 1 });
check(
  "8日以上先でも、JSTの日付が変わる0:00に判定し直す",
  nextDeadlineStatusChangeAt("2027-03-01", at("2026-11-24T13:00:00+09:00")),
  at("2026-11-25T00:00:00+09:00"),
);
check("時刻の読めない値は日付だけと同じ扱い", getDeadlineStatus("2026-12-24T", at("2026-12-24T23:00:00+09:00")).kind, "today");

console.log("\n■ サーバーのHTMLに入れる状態（日付が変わるだけでは変わらない）");
{
  const deadline = "2026-12-24";
  const days = ["2026-12-10", "2026-12-17", "2026-12-23", "2026-12-24"].map((d) =>
    JSON.stringify(toStableDeadlineStatus(getDeadlineStatus(deadline, at(`${d}T10:00:00+09:00`))))
  );
  check("8日以上先・あと7日・あと1日・本日締切で、サーバーの状態が同じ", new Set(days).size, 1);
  check("サーバーの状態ではバッジを出さない（open）", JSON.parse(days[0]).kind, "open");
  check(
    "締切済みは締切済みのまま、何日たっても同じ",
    JSON.stringify(toStableDeadlineStatus(getDeadlineStatus(deadline, at("2026-12-25T10:00:00+09:00")))) ===
      JSON.stringify(toStableDeadlineStatus(getDeadlineStatus(deadline, at("2027-01-30T10:00:00+09:00")))),
    true,
  );
  check("締切なしは none のまま", toStableDeadlineStatus(getDeadlineStatus(null)).kind, "none");
}

console.log(failures === 0 ? "\nすべて通りました" : `\n${failures}件が外れました`);
process.exit(failures === 0 ? 0 : 1);
