// 探すページの条件・ページ番号・月の名前、締切順の並び、日程、人気のタグ、管理画面の全件読み取り、
// Cron の認証、About の CSS の漏れの回帰テスト。
// ビルドも通信も要らない。
//
//   npm run check:site-logic
import { readdirSync, readFileSync } from "node:fs";
import { register } from "node:module";

register("./tsx-loader.mjs", import.meta.url);
// Next.js のビルドだけが解決するモジュールの代わり（check-notion-fetch.mts と同じ）
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(specifier, context, next) {
  if (specifier === "server-only") return { url: "data:text/javascript,export{}", shortCircuit: true };
  if (specifier === "next/cache") return { url: "data:text/javascript,export const unstable_cache = fn => fn", shortCircuit: true };
  return next(specifier, context);
}`),
);

// 型は tsc に src の型から読ませ、実行時は .ts のファイルを直接読む（check-deadline.mts と同じ）
const srcFile = (path: string): string => new URL(`../src/${path}.ts`, import.meta.url).href;
const { formatJstDateRange, todayJst } = (await import(srcFile("lib/date"))) as typeof import("../src/lib/date");
const { compareByDeadline } = (await import(srcFile("lib/deadline"))) as typeof import("../src/lib/deadline");
const { monthOptionLabel } = (await import(srcFile("lib/deadline-months"))) as typeof import("../src/lib/deadline-months");
const { countActiveFilters, EMPTY_SEARCH_FILTERS, filterMetadata, pageToShow } = (await import(srcFile("lib/search-filters"))) as typeof import("../src/lib/search-filters");
const { openCategoryNames } = (await import(srcFile("lib/open-categories"))) as typeof import("../src/lib/open-categories");
const { postScheduleSteps } = (await import(srcFile("lib/schedule"))) as typeof import("../src/lib/schedule");
const { pickPopularTags } = (await import(srcFile("lib/popular-tags"))) as typeof import("../src/lib/popular-tags");
const { readAllRows } = (await import(srcFile("lib/admin-stats/read-all-rows"))) as typeof import("../src/lib/admin-stats/read-all-rows");
const { countSearches, listSearchVisits } = (await import(srcFile("lib/admin-stats/count-searches"))) as typeof import("../src/lib/admin-stats/count-searches");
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

const chosen = { ...onPage(2, "探究"), categories: ["イベント"], month: "2027-01", freeOnly: true, tag: "AI" };
check("条件の数に検索語・タグ・ページは入れない", countActiveFilters(chosen), 3);
check("計測に検索語とページを送らない", Object.keys(filterMetadata(chosen)), ["categories", "grades", "formats", "freeOnly", "month", "tag"]);

const months = ["2027-01", "2027-02", "2028-01"].map((month) => ({ month, count: 1 }));
check("同じ月が2年ぶんあるときは2つ目に年を付ける", months.map(({ month }) => monthOptionLabel(month, months)), ["1月", "2月", "2028年1月"]);

const deadlines = [null, "2027-02-01", "2027-01-01T23:59:00+09:00", null, "2027-01-01"].map((deadline) => ({ deadline }));
check("締切の早い順で、締切なしは最後", deadlines.sort(compareByDeadline).map(({ deadline }) => deadline), ["2027-01-01", "2027-01-01T23:59:00+09:00", "2027-02-01", null, null]);

const year = Number(todayJst().slice(0, 4)) + 1;
check("1日だけの開催日", formatJstDateRange(`${year}-02-01`).includes("〜"), false);
check("開始と終了が同じ日", formatJstDateRange(`${year}-02-01`, `${year}-02-01`).includes("〜"), false);
check("複数日の開催日は最終日まで出す", formatJstDateRange(`${year}-02-01`, `${year}-02-03`).replace(/（.）/g, ""), `${year}年2月1日〜${year}年2月3日`);

const schedule = (period: string, eventStartDate?: string) => postScheduleSteps({ period, eventStartDate });
check("ラベルのない1行だけの日程には見出しを付ける", schedule("8月の3日間"), [{ label: "活動期間", value: "8月の3日間" }]);
check("活動期間が空なら開催日を出す", schedule("", `${year}-02-01`).map(({ label }) => label), ["開催日"]);
check("どちらもなければ日程を出さない", schedule(""), []);

const openPosts = [["探究", "AI"], ["AI"], ["環境"]].map((tags) => ({ tags }));
check("募集中の活動にないタグは、よく見られていても出さない", pickPopularTags(openPosts, ["終わった活動", "環境"], 5), ["環境", "AI", "探究"]);
check("人気のタグは決めた数まで", pickPopularTags(openPosts, [], 2), ["AI", "探究"]);

const categorized = [{ category: "奨学金" }, { category: "イベント" }, { category: "イベント" }];
check("募集中の活動がないカテゴリは出さない", openCategoryNames(categorized), ["イベント", "奨学金"]);
check("選択中のカテゴリは0件でも残す", openCategoryNames(categorized, ["インターンシップ"]), ["インターンシップ", "イベント", "奨学金"]);
check("活動がなければカテゴリも出さない", openCategoryNames([]), []);

const table = Array.from({ length: 2500 }, (_, id) => ({ id }));
const readTable = (from: number, to: number) => Promise.resolve({ data: table.slice(from, Math.min(to + 1, from + 1000)), error: null });
check("1000行を超えても最後まで読む", (await readAllRows<{ id: number }>("test", readTable))?.map(({ id }) => id), table.map(({ id }) => id));
const consoleError = console.error;
const logged: unknown[] = [];
console.error = (...args: unknown[]) => void logged.push(args[0]);
check("読めなければ null", await readAllRows("test", () => Promise.resolve({ data: null, error: { code: "42P01", message: "missing" } })), null);
console.error = consoleError;
check("読めなかったことをログに残す", logged, ["[admin] test select failed"]);

const searchLog = ([
  // a：高校生で絞り、「プロ」と打ちかけて「プログラミング」を検索し、記事を開いて応募ボタンを押した
  ["session_start", "a", "10:00:00", { utm_source: "instagram" }],
  ["filter_apply", "a", "10:00:10", { grades: ["高校生"], source: "search_ui", result_count: 9 }],
  ["filter_apply", "a", "10:00:15", { grades: ["高校生"], categories: ["研究・論文"], source: "search_ui", result_count: 4 }],
  ["search", "a", "10:00:20", { keyword: "プロ", result_count: 5 }],
  ["search", "a", "10:00:25", { keyword: "プログラミング", result_count: 3 }],
  ["card_click", "a", "10:01:00", null, "post1"],
  ["card_click", "a", "10:02:00", null, "post2"],
  ["apply_click", "a", "10:03:00", null, "post2"],
  // 30分以上あとは別の訪問
  ["search", "a", "11:00:00", { keyword: "ＡＩ ", result_count: 3 }],
  // b：学年を2つ選び、検索は0件
  ["filter_apply", "b", "12:00:00", { grades: ["高校生", "大学生"], source: "top_search" }],
  ["search", "b", "12:01:00", { keyword: "ai", result_count: 0 }],
  // c はトップの中学生チップだけ、d は古い記録だけ、e は探さずに記事を開いただけ
  ["filter_apply", "c", "12:10:00", { grades: ["中学生"], source: "top_chip" }],
  ["filter_apply", "d", "12:20:00", { grades: ["中学生"] }],
  ["card_click", "e", "12:30:00", null, "post1"],
] as const).map(([type, session_id, time, metadata, activity_id = null]) => ({ type, session_id, metadata, activity_id, created_at: `2026-12-01T${time}+09:00` }));
const searches = countSearches(searchLog);
check("探した人だけを端末の数で数える", searches.deviceCount, 3);
check("学年は端末の数で数え、トップの中学生チップと古い記録は入れない", searches.grades.map(({ grade, deviceCount, share }) => [grade, deviceCount, share]), [["中学生", 0, 0], ["高校生", 2, 100], ["大学生", 1, 50]]);
check("その学年の人が選んだカテゴリ・検索した言葉・記事を開いた割合", [searches.grades[1].categories, searches.grades[1].keywords, searches.grades[1].openRate, searches.grades[1].applyRate], [["研究・論文"], ["AI", "プログラミング"], 50, 50]);
check("全角・大文字の違いは同じ言葉にし、打ちかけは除く。開いたのは検索1回につき1回まで", searches.keywords, [
  { keyword: "AI", deviceCount: 2, searchCount: 2, openCount: 0, zeroResultCount: 1 },
  { keyword: "プログラミング", deviceCount: 1, searchCount: 1, openCount: 1, zeroResultCount: 0 },
]);
const visits = listSearchVisits(searchLog, 10);
check("カテゴリは選んだ人の数", [searches.categoryDeviceCount, searches.categories], [1, [{ category: "研究・論文", deviceCount: 1, share: 100 }]]);
check("探し方のログは新しい順で、30分空いたら分け、探していない人は出さない", visits.map(({ startedAt }) => startedAt.slice(11, 16)), ["12:10", "12:00", "11:00", "10:00"]);
check("探し方のログは、選び終わった条件から応募ボタンまで順に出す", visits[3], {
  startedAt: "2026-12-01T10:00:00+09:00",
  from: "instagram",
  steps: [
    { kind: "filter", conditions: ["高校生", "研究・論文"], resultCount: 4 },
    { kind: "search", keyword: "プログラミング", resultCount: 3 },
    { kind: "open", activityId: "post1" },
    { kind: "open", activityId: "post2" },
    { kind: "apply", activityId: "post2" },
  ],
});
check("記録がなくても割合は0", countSearches([]).grades.map(({ share, openRate }) => [share, openRate]), [[0, 0], [0, 0], [0, 0]]);

// About の CSS は、画面を移ったあとも読み込まれたまま残る。全体に効く書き方があると他のページの見た目が変わる
const aboutStyles = new URL("../src/app/(site)/about/styles/", import.meta.url);
const aboutCss = readdirSync(aboutStyles).map((name) => readFileSync(new URL(name, aboutStyles), "utf8")).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
check("About の CSS に :root や Tailwind と同じ名前のクラスがない", aboutCss.match(/:root|\.(underline|hidden|flex|grid|block|relative|absolute|container)(?![\w-])/g), null);

const cronAuth = (authorization?: string) => verifyCronAuth({ headers: new Headers(authorization ? { Authorization: authorization } : {}) });
delete process.env.CRON_SECRET;
check("CRON_SECRET がなければ通さない", cronAuth("Bearer undefined"), false);
process.env.CRON_SECRET = "secretx";
check("正しい値は通す", cronAuth("Bearer secretx"), true);
check("違う値・ヘッダーなしは通さない", [cronAuth("Bearer secrety"), cronAuth()], [false, false]);
check("英数字以外の文字が入っていても例外にならない", cronAuth("Bearer secreté"), false);

console.log(failures === 0 ? "\nすべて通りました" : `\n${failures}件が外れました`);
process.exit(failures === 0 ? 0 : 1);
