// 探すページのページ番号・月の名前、締切順の並び、開催日の表示、Cron の認証の回帰テスト。
// ビルドも通信も要らない。
//
//   npm run check:site-logic
import { register } from "node:module";

register("./tsx-loader.mjs", import.meta.url);

// 型は tsc に src の型から読ませ、実行時は .ts のファイルを直接読む（check-deadline.mts と同じ）
const srcFile = (path: string): string => new URL(`../src/${path}.ts`, import.meta.url).href;
const { formatJstDateRange, todayJst } = (await import(srcFile("lib/date"))) as typeof import("../src/lib/date");
const { compareByDeadline } = (await import(srcFile("lib/deadline"))) as typeof import("../src/lib/deadline");
const { monthOptionLabel } = (await import(srcFile("lib/deadline-months"))) as typeof import("../src/lib/deadline-months");
const { EMPTY_SEARCH_FILTERS, pageToShow } = (await import(srcFile("lib/search-filters"))) as typeof import("../src/lib/search-filters");
const { verifyCronAuth } = (await import(srcFile("lib/cron-auth"))) as typeof import("../src/lib/cron-auth");

let failures = 0;
function check(name: string, actual: unknown, expected: unknown): void {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `（結果 ${JSON.stringify(actual)}、期待 ${JSON.stringify(expected)}）`}`);
}

const onPage = (page: number, keyword = "") => ({ ...EMPTY_SEARCH_FILTERS, page, keyword });
check("URL のページをそのまま出す", pageToShow(onPage(2), "", 3), 2);
check("2ページ目で検索語を打ち始めたら1ページ目にする", pageToShow(onPage(2), "探究", 3), 1);
check("前後の空白だけの違いではページを変えない", pageToShow(onPage(2, "探究"), "探究 ", 3), 2);
check("最後のページより大きい番号は最後のページにする", pageToShow(onPage(9), "", 3), 3);
check("0件のときは1ページ目", pageToShow(onPage(9), "", 0), 1);

const months = ["2027-01", "2027-02", "2028-01"].map((month) => ({ month, count: 1 }));
check("同じ月が2年ぶんあるときは2つ目に年を付ける", months.map(({ month }) => monthOptionLabel(month, months)), ["1月", "2月", "2028年1月"]);

const deadlines = [null, "2027-02-01", "2027-01-01T23:59:00+09:00", null, "2027-01-01"].map((deadline) => ({ deadline }));
check("締切の早い順で、締切なしは最後", deadlines.sort(compareByDeadline).map(({ deadline }) => deadline), ["2027-01-01", "2027-01-01T23:59:00+09:00", "2027-02-01", null, null]);

const year = Number(todayJst().slice(0, 4)) + 1;
check("1日だけの開催日", formatJstDateRange(`${year}-02-01`).includes("〜"), false);
check("開始と終了が同じ日", formatJstDateRange(`${year}-02-01`, `${year}-02-01`).includes("〜"), false);
check("複数日の開催日は最終日まで出す", formatJstDateRange(`${year}-02-01`, `${year}-02-03`).replace(/（.）/g, ""), `${year}年2月1日〜${year}年2月3日`);

const cronAuth = (authorization?: string) => verifyCronAuth({ headers: new Headers(authorization ? { Authorization: authorization } : {}) });
delete process.env.CRON_SECRET;
check("CRON_SECRET がなければ通さない", cronAuth("Bearer undefined"), false);
process.env.CRON_SECRET = "secretx";
check("正しい値は通す", cronAuth("Bearer secretx"), true);
check("違う値・ヘッダーなしは通さない", [cronAuth("Bearer secrety"), cronAuth()], [false, false]);
check("英数字以外の文字が入っていても例外にならない", cronAuth("Bearer secreté"), false);

console.log(failures === 0 ? "\nすべて通りました" : `\n${failures}件が外れました`);
process.exit(failures === 0 ? 0 : 1);
