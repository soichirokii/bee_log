// Notion 通信（src/lib/notion-fetch.ts・notion.ts）の回帰テスト。Notion には繋がない（fetch を差し替える）。
//
//   npm run check:notion-fetch
//
// 429 からの復帰（Retry-After を守る）、再試行の上限、再試行しない状態、通信エラー、同時通信数の上限、
// Retry-After のあいだ他の通信も止まること、ログにトークンと ID が出ないこと、
// DB の問い合わせ・ブロックのページング、slug の一覧からの検索、ページが無いときと一時的な失敗の区別を確かめる。
// 1つでも外れたら終了コード 1 で終わる。

import { register } from "node:module";

register(new URL("./tsx-loader.mjs", import.meta.url));
// notion.ts を node で読むための補い。next/cache は package.json の exports が無く拡張子なしで読めない。
// server-only は Next.js のビルドだけが解決する目印なので、ここでは空のモジュールにする
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(specifier, context, next) {
  if (specifier === "server-only") return { url: "data:text/javascript,export{}", shortCircuit: true };
  if (specifier === "next/cache") return { url: "data:text/javascript,export const unstable_cache = fn => fn", shortCircuit: true };
  return next(specifier, context);
}`),
);

// 型は tsc に src の型から読ませ、実行時は .ts のファイルを直接読む（check-deadline.mts と同じ形）
const srcFile = (path: string): string => new URL(`../src/${path}.ts`, import.meta.url).href;

const SECRET = "secret_test_token_do_not_log";
const DB_ID = "0123456789abcdef0123456789abcdef";
process.env.NOTION_TOKEN = SECRET;
process.env.NOTION_DATABASE_ID = DB_ID;
delete process.env.NOTION_MAX_CONCURRENCY;

const fetchModule = (await import(srcFile("lib/notion-fetch"))) as typeof import("../src/lib/notion-fetch");
const { notionRead, notionWrite, NotionApiError, notionFetchInternals, parseRetryAfter } = fetchModule;

let failures = 0;
let checks = 0;
function check(name: string, ok: boolean, detail?: unknown): void {
  checks++;
  if (ok) {
    console.info(`  ok  ${name}`);
  } else {
    failures += 1;
    console.error(`  NG  ${name}`, detail ?? "");
  }
}

// ---- 差し替え ----

type Handler = (url: string, init: RequestInit) => Promise<Response> | Response;
let handler: Handler = () => json(200, {});
const calls: { url: string; init: RequestInit; at: number }[] = [];
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  calls.push({ url, init: init ?? {}, at: Date.now() });
  return handler(url, init ?? {});
}) as typeof fetch;

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}
const rateLimited = (retryAfter?: string) =>
  json(429, { object: "error", status: 429, code: "rate_limited", message: "x", request_id: "req-429" }, retryAfter ? { "retry-after": retryAfter } : {});

const realSleep = notionFetchInternals.sleep;
const realNow = notionFetchInternals.now;
let sleeps: number[] = [];
let warnings: string[] = [];
let fakeNow = 1_000_000;
function setFakeClock(): void {
  notionFetchInternals.reset();
  notionFetchInternals.attemptTimeoutMs = 10_000;
  notionFetchInternals.operationTimeoutMs = 90_000;
  sleeps = [];
  warnings = [];
  calls.length = 0;
  notionFetchInternals.now = () => fakeNow;
  notionFetchInternals.sleep = async (ms) => {
    sleeps.push(ms);
    fakeNow += ms;
  };
  notionFetchInternals.random = () => 0.5;
  notionFetchInternals.warn = (message) => warnings.push(message);
}
function setRealClock(): void {
  notionFetchInternals.reset();
  notionFetchInternals.attemptTimeoutMs = 10_000;
  notionFetchInternals.operationTimeoutMs = 90_000;
  sleeps = [];
  warnings = [];
  calls.length = 0;
  notionFetchInternals.now = realNow;
  notionFetchInternals.sleep = realSleep;
  notionFetchInternals.warn = (message) => warnings.push(message);
}
async function caught(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

const PAGE_PATH = `/v1/pages/${"a".repeat(8)}-bbbb-cccc-dddd-${"e".repeat(12)}`;

// ---- notion-fetch.ts ----

console.info("Retry-After の読み取り");
check("秒数", parseRetryAfter("2", 0) === 2000);
check("小数の秒数", parseRetryAfter("0.5", 0) === 500);
check("HTTP の日付", parseRetryAfter(new Date(10_000).toUTCString(), 4_000) === 6000);
check("読めない値は null", parseRetryAfter("soon", 0) === null && parseRetryAfter(null, 0) === null);

console.info("429 からの復帰");
setFakeClock();
{
  let n = 0;
  handler = () => (++n === 1 ? rateLimited("3") : json(200, { ok: true }));
  const data = await notionRead<{ ok: boolean }>(PAGE_PATH, { next: { revalidate: 60 } });
  check("2回目で成功した値を返す", data.ok === true && calls.length === 2);
  check("Retry-After の3秒を待つ（他の待ちを足さない）", JSON.stringify(sleeps) === "[3000]", sleeps);
  check("ログは1行", warnings.length === 1, warnings);
  check("ログに状態・コード・request_id・場所", /429 rate_limited GET \/v1\/pages\/:id request_id=req-429 retry 1\/4 in 3\.0s \(Retry-After\)/.test(warnings[0] ?? ""), warnings[0]);
  check("ログにトークンとページ ID を出さない", !warnings.join("").includes(SECRET) && !warnings.join("").includes("aaaaaaaa"));
  check("認証ヘッダーと Data Cache の指定は毎回同じ", calls.every((c) => (c.init.headers as Record<string, string>).Authorization === `Bearer ${SECRET}` && JSON.stringify((c.init as { next?: unknown }).next) === '{"revalidate":60}'));
}

console.info("再試行の上限（Retry-After なし → 指数バックオフ）");
setFakeClock();
{
  handler = () => rateLimited();
  const error = await caught(notionRead(`/v1/databases/${DB_ID}/query`, { method: "POST", body: { page_size: 1 }, next: { revalidate: 60 } }));
  check("NotionApiError で止まる", error instanceof NotionApiError);
  const e = error as InstanceType<typeof NotionApiError>;
  check("5回で打ち切る", calls.length === 5 && e.attempts === 5, calls.length);
  check("待ちは 1→2→4→8 秒の倍々（揺らぎ 0.5 で 3/4）", JSON.stringify(sleeps) === "[750,1500,3000,6000]", sleeps);
  check("例外に状態・コード・request_id・理由", e.status === 429 && e.code === "rate_limited" && e.requestId === "req-429" && /retries exhausted/.test(e.message), e.message);
  check("例外に DB の ID とトークンを出さない", !e.message.includes(DB_ID) && !e.message.includes(SECRET) && e.message.includes("POST /v1/databases/:id/query"), e.message);
  check("POST の本文はそのまま送る", calls.every((c) => c.init.body === '{"page_size":1}'));
}

console.info("揺らぎの幅");
{
  notionFetchInternals.random = () => 0;
  const low = fetchModule.backoffDelay(3);
  notionFetchInternals.random = () => 0.999999;
  const high = fetchModule.backoffDelay(3);
  check("3回目は 2〜4 秒", low === 2000 && high === 4000, [low, high]);
  check("上限は16秒", fetchModule.backoffDelay(20) <= 16000);
}

console.info("待ち時間の予算を超える Retry-After");
setFakeClock();
{
  handler = () => rateLimited("120");
  const error = (await caught(notionRead(PAGE_PATH, { next: { revalidate: 60 } }))) as InstanceType<typeof NotionApiError>;
  check("待たずに打ち切る", calls.length === 1 && sleeps.length === 0 && /retry budget exceeded/.test(error.message), error?.message);
}

console.info("再試行しない状態");
for (const status of [400, 401, 403, 404]) {
  setFakeClock();
  handler = () => json(status, { object: "error", status, code: "validation_error", request_id: "req-x" });
  const error = (await caught(notionRead(PAGE_PATH, { next: { revalidate: 60 } }))) as InstanceType<typeof NotionApiError>;
  check(`${status} は1回で例外`, calls.length === 1 && sleeps.length === 0 && error?.status === status);
}

console.info("5xx と通信エラーは再試行する");
for (const status of [500, 502, 503, 504]) {
  setFakeClock();
  let n = 0;
  handler = () => (++n === 1 ? json(status, { object: "error", code: "service_unavailable" }) : json(200, { ok: true }));
  const data = await notionRead<{ ok: boolean }>(PAGE_PATH, { next: { revalidate: 60 } });
  check(`${status} のあと成功`, data.ok && calls.length === 2 && sleeps[0] === 750);
}
setFakeClock();
{
  let n = 0;
  handler = () => {
    if (++n === 1) throw new TypeError(`fetch failed https://api.notion.com${PAGE_PATH}`);
    return json(200, { ok: true });
  };
  const data = await notionRead<{ ok: boolean }>(PAGE_PATH, { next: { revalidate: 60 } });
  check("通信エラーのあと成功", data.ok && calls.length === 2);
  check("通信エラーのログに URL を出さない", /network TypeError GET \/v1\/pages\/:id retry 1\/4/.test(warnings[0] ?? "") && !warnings[0].includes("aaaaaaaa"), warnings[0]);
}
setFakeClock();
{
  handler = () => {
    throw new DOMException("aborted", "AbortError");
  };
  await caught(notionRead(PAGE_PATH, { next: { revalidate: 60 } }));
  check("中断（AbortError）は再試行しない", calls.length === 1);
}

console.info("書き込みは再試行しない");
setFakeClock();
{
  handler = () => rateLimited("1");
  const error = (await caught(notionWrite(PAGE_PATH, { method: "PATCH", body: { properties: {} }, cache: "no-store" }))) as InstanceType<typeof NotionApiError>;
  check("429 でも1回で例外", calls.length === 1 && sleeps.length === 0 && error?.status === 429);
}

console.info("同時通信数の上限（1プロセス2本）");
setRealClock();
{
  let current = 0;
  let max = 0;
  handler = async () => {
    current += 1;
    max = Math.max(max, current);
    await realSleep(500);
    current -= 1;
    return json(200, { ok: true });
  };
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) => notionRead<{ ok: boolean }>(`${PAGE_PATH}?i=${i}`, { next: { revalidate: 60 } })));
  check("12本を同時に頼んでも、通信は最大2本", max === 2 && results.every((r) => r.ok), max);
}

console.info("Retry-After のあいだは、同じプロセスの他の通信も止まる");
setRealClock();
{
  let n = 0;
  let limitedAt = 0;
  handler = async () => {
    if (++n === 1) {
      limitedAt = Date.now();
      return rateLimited("0.3");
    }
    return json(200, { ok: true });
  };
  const first = notionRead(PAGE_PATH, { next: { revalidate: 60 } });
  await realSleep(30);
  const startedAfter = Date.now();
  const second = notionRead(PAGE_PATH, { next: { revalidate: 60 } });
  await Promise.all([first, second]);
  const secondCall = calls[calls.length - 1].at;
  check("後から来た通信は Retry-After が明けるまで出ない", startedAfter < limitedAt + 300 && secondCall >= limitedAt + 290, { wait: secondCall - limitedAt });
}

// ---- notion.ts（ページング・slug・ページが無いとき） ----

setFakeClock();
const notion = (await import(srcFile("lib/notion"))) as typeof import("../src/lib/notion");

function rawPage(i: number, slug: string) {
  return {
    id: `0000000${i}-0000-0000-0000-000000000000`.slice(-36),
    created_time: "2026-01-01T00:00:00.000Z",
    last_edited_time: "2026-01-01T00:00:00.000Z",
    properties: {
      slug: { rich_text: slug ? [{ plain_text: slug }] : [] },
      タイトル: { title: [{ plain_text: `活動${i}` }] },
      公開: { checkbox: true },
    },
  };
}

console.info("DB の問い合わせのページング");
{
  const pages = [
    { results: [rawPage(1, "a"), rawPage(2, "b")], has_more: true, next_cursor: "cursor-1" },
    { results: [rawPage(3, "c")], has_more: true, next_cursor: "cursor-2" },
    { results: [rawPage(4, "")], has_more: false, next_cursor: null },
  ];
  const cursors: (string | undefined)[] = [];
  let n = 0;
  handler = (_url, init) => {
    const body = JSON.parse(String(init.body)) as { start_cursor?: string };
    cursors.push(body.start_cursor);
    n += 1;
    // 2ページ目は一度 429 を返す（ページの途中での再試行）
    if (n === 2) return rateLimited("1");
    return json(200, pages[body.start_cursor === undefined ? 0 : body.start_cursor === "cursor-1" ? 1 : 2]);
  };
  const posts = await notion.getAllPublishedPosts();
  check("3ページ分の4件をすべて取る", posts.length === 4 && posts.map((p) => p.slug).join(",") === `a,b,c,${posts[3].id}`, posts.map((p) => p.slug));
  check("カーソルを順に渡し、429 の後は同じカーソルで送り直す", JSON.stringify(cursors) === JSON.stringify([undefined, "cursor-1", "cursor-1", "cursor-2"]), cursors);
}

console.info("slug は一覧から探し、記事ごとの問い合わせをしない");
{
  calls.length = 0;
  handler = () => json(200, { results: [rawPage(1, "alpha"), rawPage(2, "")], has_more: false, next_cursor: null });
  const post = await notion.getPostBySlug("alpha");
  check("一覧の1回の問い合わせで見つかる", post?.title === "活動1" && calls.length === 1 && calls[0].url.endsWith(`/databases/${DB_ID}/query`));
  calls.length = 0;
  const byId = await notion.getPostBySlug("00000002-0000-0000-0000-000000000000");
  check("slug 未設定の記事はページ ID で見つかる（追加の通信なし）", byId?.title === "活動2" && calls.length === 1);
  calls.length = 0;
  handler = (url) => (url.includes("/pages/") ? json(404, { object: "error", code: "object_not_found" }) : json(200, { results: [], has_more: false, next_cursor: null }));
  const missing = await notion.getPostBySlug("ffffffffffffffffffffffffffffffff");
  check("一覧に無い ID 形式は pages で確かめ、404 なら null", missing === null && calls.some((c) => c.url.includes("/pages/")));
  check("一覧に無い slug は null", (await notion.getPostBySlug("no-such-slug")) === null);

  // 一覧のキャッシュが古く、公開したばかりの記事がまだ入っていないとき
  const isSlugQuery = (init: { body?: unknown }) => String(init.body).includes('"rich_text"');
  handler = (_url, init) => json(200, { results: isSlugQuery(init) ? [rawPage(5, "just-published")] : [], has_more: false, next_cursor: null });
  check("一覧に無くても、公開したばかりの記事は slug で直接見つける", (await notion.getPostBySlug("just-published"))?.title === "活動5");
  calls.length = 0;
  check("slug に使わない文字の URL では直接の問い合わせをしない", (await notion.getPostBySlug("a.php")) === null && calls.length === 2, calls.length);
  handler = (_url, init) => (isSlugQuery(init) ? json(400, { object: "error", code: "validation_error" }) : json(200, { results: [], has_more: false, next_cursor: null }));
  check("直接の問い合わせの失敗は 404 にせず例外", (await caught(notion.getPostBySlug("just-published"))) instanceof NotionApiError);
}

console.info("getPostById は 404 だけ null、一時的な失敗は例外");
{
  handler = () => json(404, { object: "error", code: "object_not_found" });
  check("404 は null", (await notion.getPostById("ffffffff-ffff-ffff-ffff-ffffffffffff")) === null);
  handler = () => rateLimited();
  const error = await caught(notion.getPostById("ffffffff-ffff-ffff-ffff-ffffffffffff"));
  check("429 が続けば null にせず例外", error instanceof NotionApiError && (error as InstanceType<typeof NotionApiError>).status === 429);
}

console.info("本文ブロックのページングと子ブロック");
{
  const block = (id: string, type: string, hasChildren = false) => ({ id, type, has_children: hasChildren, [type]: { rich_text: [{ plain_text: id }] } });
  const seen: string[] = [];
  handler = (url) => {
    const u = new URL(url);
    seen.push(`${u.pathname.split("/")[3]}${u.searchParams.get("start_cursor") ? `@${u.searchParams.get("start_cursor")}` : ""}`);
    if (u.pathname.includes("/blocks/page/")) {
      return u.searchParams.get("start_cursor") === "c/1"
        ? json(200, { results: [block("p3", "paragraph")], has_more: false, next_cursor: null })
        : json(200, { results: [block("p1", "paragraph"), block("t1", "toggle", true)], has_more: true, next_cursor: "c/1" });
    }
    return json(200, { results: [block("child", "paragraph")], has_more: false, next_cursor: null });
  };
  const blocks = await notion.getPostBlocks("page");
  check("3ブロックと子ブロックを取る", blocks.map((b) => b.id).join(",") === "p1,t1,p3" && blocks[1].children?.[0]?.id === "child", blocks.map((b) => b.id));
  const nestedTypes = ["bulleted_list_item", "numbered_list_item", "quote", "paragraph", "heading_2"];
  handler = (url) =>
    new URL(url).pathname.includes("/blocks/nested/")
      ? json(200, { results: nestedTypes.map((type) => block(type, type, true)), has_more: false, next_cursor: null })
      : json(200, { results: [block("inner", "paragraph")], has_more: false, next_cursor: null });
  const nested = await notion.getPostBlocks("nested");
  check("箇条書き・引用・段落・見出しの中身も取る", nested.length === nestedTypes.length && nested.every((b) => b.children?.[0]?.id === "inner"), nested);
  check("カーソルは URL エンコードして渡す", seen.join(",") === "page,page@c/1,t1", seen);
}

console.info("追加検証: 共有・開始間隔・予算・本文timeout");
setFakeClock();
{
  handler = () => json(200, { nested: { value: 1 } });
  const results = await Promise.all(Array.from({ length: 12 }, () => notionRead<{ nested: { value: number } }>(PAGE_PATH, { next: { revalidate: 60 } })));
  results[0].nested.value = 9;
  check("同時の同一読取は1通信、返すJSONは独立", calls.length === 1 && results[1].nested.value === 1);
  await notionRead(PAGE_PATH, { next: { revalidate: 60 } });
  check("in-flightだけ共有し無期限に保存しない", calls.length === 2);
  const before = calls.length;
  const error = await caught(notionRead(PAGE_PATH, { method: "PATCH", cache: "no-store", body: {} }));
  check("notionReadへ更新を渡しても通信しない", error instanceof Error && calls.length === before);
}
setFakeClock();
{
  const starts: number[] = [];
  handler = () => { starts.push(notionFetchInternals.now()); return json(200, {}); };
  await Promise.all(Array.from({ length: 8 }, (_, i) => notionRead(`${PAGE_PATH}?paced=${i}`, { next: { revalidate: 60 } })));
  check("別要求の開始間隔は350ms以上", starts.slice(1).every((n, i) => n - starts[i] >= 350), starts);
}
setFakeClock();
{
  handler = () => json(429, { code: "rate_limited", additional_data: { rate_limit_reason: "public_api_request_blocked" } });
  const error = await caught(notionRead(PAGE_PATH, { next: { revalidate: 60 } }));
  check("アクセス遮断429は再試行しない", error instanceof NotionApiError && calls.length === 1 && warnings.length === 0);
}
setFakeClock();
{
  let n = 0;
  handler = () => ++n === 1 ? json(529, { code: "service_overload", additional_data: { retry_after: "2" } }) : json(200, {});
  await notionRead(PAGE_PATH, { next: { revalidate: 60 } });
  check("529の本文retry_afterを尊重", JSON.stringify(sleeps) === "[2000]" && calls.length === 2, sleeps);
}
setFakeClock();
{
  handler = () => rateLimited("120");
  await caught(notionRead(PAGE_PATH, { next: { revalidate: 60 } }));
  const before = calls.length;
  const error = await caught(notionRead(`${PAGE_PATH}?other=1`, { next: { revalidate: 60 } }));
  check("長いcooldownを別要求も無視せず、90秒予算で止まる", calls.length === before && error instanceof NotionApiError && /deadline/.test((error as Error).message));
}
setFakeClock();
{
  notionFetchInternals.attemptTimeoutMs = 5;
  let n = 0;
  handler = (_url, init) => {
    if (++n > 1) return json(200, { ok: true });
    return new Promise((_resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout missing")), 500);
      init.signal!.addEventListener("abort", () => { clearTimeout(timer); reject(init.signal!.reason); }, { once: true });
    });
  };
  await notionRead(PAGE_PATH, { next: { revalidate: 60 } });
  check("1通信の期限後は再試行して復帰", calls.length === 2);
}
setFakeClock();
{
  notionFetchInternals.attemptTimeoutMs = 5;
  let n = 0;
  handler = (_url, init) => {
    if (++n > 1) return json(200, { ok: true });
    return new Response(new ReadableStream({ start(controller) {
      const timer = setTimeout(() => controller.error(new Error("body timeout missing")), 500);
      init.signal!.addEventListener("abort", () => { clearTimeout(timer); controller.error(new DOMException("aborted", "AbortError")); }, { once: true });
    } }));
  };
  await notionRead(PAGE_PATH, { next: { revalidate: 60 } });
  check("本文読取中のAbortErrorも自分のtimeoutなら復帰", calls.length === 2);
}
setFakeClock();
{
  process.env.NOTION_MAX_CONCURRENCY = "1";
  notionFetchInternals.operationTimeoutMs = 15;
  handler = (_url, init) => new Promise((_resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("operation timeout missing")), 500);
    init.signal!.addEventListener("abort", () => { clearTimeout(timer); reject(init.signal!.reason); }, { once: true });
  });
  const results = await Promise.allSettled([notionRead(PAGE_PATH, { next: { revalidate: 60 } }), notionRead(`${PAGE_PATH}?queued=1`, { next: { revalidate: 60 } })]);
  check("キュー待機を含む全体期限、待機要求は送信されない", results.every(r => r.status === "rejected") && calls.length === 1);
  delete process.env.NOTION_MAX_CONCURRENCY;
}
setFakeClock();
{
  handler = () => json(400, { code: "validation_error" });
  const error = await caught(notion.getPostById("bad-id"));
  check("getPostByIdの入力不備400はnullにせず例外", error instanceof NotionApiError && calls.length === 1);
  check("巨大な不正Retry-Afterは有限値へ誤変換しない", parseRetryAfter("9".repeat(400), 0) === null);
}

notionFetchInternals.sleep = realSleep;
notionFetchInternals.now = realNow;

if (failures > 0) {
  console.error(`\n${failures} 件が期待と違います`);
  process.exit(1);
}
console.info(`\n${checks}項目すべて期待どおりです`);
