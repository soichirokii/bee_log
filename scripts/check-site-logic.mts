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
const { postScheduleSteps } = (await import(srcFile("lib/schedule"))) as typeof import("../src/lib/schedule");
const { pickPopularTags } = (await import(srcFile("lib/popular-tags"))) as typeof import("../src/lib/popular-tags");
const { readAllRows } = (await import(srcFile("lib/admin-stats/read-all-rows"))) as typeof import("../src/lib/admin-stats/read-all-rows");
const { countSearches } = (await import(srcFile("lib/admin-stats/count-searches"))) as typeof import("../src/lib/admin-stats/count-searches");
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

const table = Array.from({ length: 2500 }, (_, id) => ({ id }));
const readTable = (from: number, to: number) => Promise.resolve({ data: table.slice(from, Math.min(to + 1, from + 1000)), error: null });
check("1000行を超えても最後まで読む", (await readAllRows<{ id: number }>("test", readTable))?.map(({ id }) => id), table.map(({ id }) => id));
const consoleError = console.error;
const logged: unknown[] = [];
console.error = (...args: unknown[]) => void logged.push(args[0]);
check("読めなければ null", await readAllRows("test", () => Promise.resolve({ data: null, error: { code: "42P01", message: "missing" } })), null);
console.error = consoleError;
check("読めなかったことをログに残す", logged, ["[admin] test select failed"]);

const filterEvent = (session_id: string, grades: string[], source?: string, categories: string[] = []) => ({ session_id, metadata: { grades, categories, source } });
const searchEvent = (session_id: string, keyword: string, result_count: number) => ({ session_id, metadata: { keyword, result_count } });
const searches = countSearches(
  [
    filterEvent("a", ["高校生"], "top_search", ["研究・論文"]),
    filterEvent("a", ["高校生"], "search_ui"),
    filterEvent("b", ["高校生", "大学生"], "search_ui"),
    filterEvent("c", ["中学生"], "top_chip"),
    filterEvent("d", ["中学生"]),
  ],
  [searchEvent("a", "ＡＩ ", 3), searchEvent("a", "ai", 3), searchEvent("c", "AI", 0), searchEvent("b", " ", 0), searchEvent("b", "宇宙", 0)],
);
check("学年は端末の数で数え、トップの中学生チップと古い記録は入れない", searches.grades.map(({ grade, deviceCount, share }) => [grade, deviceCount, share]), [["中学生", 0, 0], ["高校生", 2, 100], ["大学生", 1, 50]]);
check("その学年の人が選んだカテゴリと検索した言葉", [searches.grades[1].categories, searches.grades[1].keywords], [["研究・論文"], ["ai", "宇宙"]]);
check("全角・大文字の違いは同じ言葉にし、結果0件も数える", searches.keywords, [
  { keyword: "ai", deviceCount: 2, searchCount: 3, zeroResultCount: 1 },
  { keyword: "宇宙", deviceCount: 1, searchCount: 1, zeroResultCount: 1 },
]);
check("記録がなくても割合は0", countSearches([], []).grades.map(({ share }) => share), [0, 0, 0]);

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
