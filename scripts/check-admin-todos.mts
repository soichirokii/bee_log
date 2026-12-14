// /admin の「今日見ておきたいこと」の選び方（src/lib/admin-todos.ts）の回帰テスト。ビルドもサーバーも要らない。
//
//   npm run check:admin-todos
//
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

const { pickAdminTodos } = (await import(
  new URL("../src/lib/admin-todos.ts", import.meta.url).href
)) as typeof import("../src/lib/admin-todos");
type Post = import("../src/types/notion").Post;

let failures = 0;
function check(name: string, actual: unknown, expected: unknown): void {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `  期待: ${JSON.stringify(expected)}  実際: ${JSON.stringify(actual)}`}`);
}

const now = Date.parse("2026-12-14T09:00:00+09:00");
const post = (id: string, deadline: string | null, category = "イベント") => ({ id, slug: id, title: id, deadline, category }) as Post;
const stat = (activityId: string, viewCount: number, applyClickCount: number) => ({ activityId, viewCount, applyClickCount });
type Input = Parameters<typeof pickAdminTodos>[0];
const pick = (input: Partial<Input>) =>
  pickAdminTodos({ posts: [], activities: [], categories: [], unhandledCount: 0, now, ...input }).map((todo) =>
    "post" in todo ? `${todo.kind}:${todo.post.id}` : todo.kind === "contact" ? `contact:${todo.count}` : `empty:${todo.categories.join("/")}`,
  );

check("何もなければ空", pick({}), []);
check("未対応のお問い合わせは先頭", pick({ unhandledCount: 2, categories: ["奨学金"] }), ["contact:2", "empty:奨学金"]);
check("お問い合わせの件数が読めないときは出さない", pick({ unhandledCount: null }), []);
check(
  "締切3日以内で、応募率10%未満か閲覧10回未満だけ。締切の早い順",
  pick({
    posts: [post("3日後", "2026-12-17"), post("4日後", "2026-12-18"), post("今日", "2026-12-14"), post("好調", "2026-12-15"), post("未閲覧", "2026-12-16")],
    activities: [stat("3日後", 20, 1), stat("4日後", 20, 1), stat("今日", 20, 1), stat("好調", 20, 2)],
  }),
  ["closing:今日", "closing:未閲覧", "closing:3日後"],
);
check(
  "締切済み（時刻を過ぎたもの・昨日まで）は出さない",
  pick({ posts: [post("昨日", "2026-12-13"), post("今朝", "2026-12-14T08:00:00+09:00")], activities: [stat("昨日", 50, 0), stat("今朝", 50, 0)] }),
  [],
);
check(
  "応募率の低い記事は閲覧30回以上から、低い順に2件まで",
  pick({
    posts: [post("a", null), post("b", "2027-02-01"), post("c", "2027-02-01"), post("少", "2027-02-01")],
    activities: [stat("a", 100, 9), stat("b", 100, 2), stat("c", 100, 5), stat("少", 29, 0)],
  }),
  ["low_rate:b", "low_rate:c"],
);
check("数字が読めないときは記事を出さない", pick({ posts: [post("今日", "2026-12-14")], activities: null }), []);
check(
  "締切済みの記事しかないカテゴリは0件として出す",
  pick({ posts: [post("済", "2026-12-01", "奨学金"), post("中", "2027-02-01", "イベント")], categories: ["イベント", "奨学金"] }),
  ["empty:奨学金"],
);

console.log(failures === 0 ? "\nすべて通りました" : `\n${failures} 件外れました`);
process.exit(failures === 0 ? 0 : 1);
