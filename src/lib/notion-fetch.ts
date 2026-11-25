// Notion API への通信を1か所にまとめる。
// - 読み取り（notionRead）は 429・5xx・通信エラーのときだけ、上限つきで待って再試行する。
//   429 に Retry-After があればその秒数を守り、同じプロセスの他の通信もそのあいだ止める。
//   Retry-After がなければ指数バックオフ（揺らぎつき）で待つ。認証・入力の誤り（400/401/403/404 など）は再試行しない。
// - 書き込み（notionWrite）は二重に書かないよう再試行しない。
// - 同じプロセスで同時に Notion へ出す通信の数を絞る（ビルドの静的生成は1プロセスで最大8ページを同時に作るため）。
//   ただしビルドは複数プロセスで動くので、ここで全体の上限までは決められない。全体の通信は、通信の数そのものを減らして抑える。
// - ログと例外には、状態・Notion のエラーコード・request_id・ID を伏せた API の場所だけを出す。トークン・本文・ID は出さない。

const NOTION_API_ORIGIN = "https://api.notion.com";
const NOTION_VERSION = "2022-06-28";

// 既存の再試行待機予算40秒は維持。通信/キューを含む全体期限は別に制御する。
const MAX_ATTEMPTS = 5;
const BACKOFF_BASE_MS = 1_000;
const BACKOFF_MAX_MS = 16_000;
const RETRY_BUDGET_MS = 40_000;
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504, 529]);

// 1プロセスあたりの同時通信数。Vercel で調整できるよう環境変数でも変えられる
const DEFAULT_MAX_CONCURRENCY = 2;
const OPERATION_TIMEOUT_MS = 90_000;
const ATTEMPT_TIMEOUT_MS = 10_000;
const START_INTERVAL_MS = 350;

type NotionCacheInit = { next: { revalidate: number } } | { cache: "no-store" };

export type NotionRequestInit = NotionCacheInit & {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  signal?: AbortSignal;
};

export class NotionApiError extends Error {
  readonly status: number | null;
  readonly code: string | null;
  readonly requestId: string | null;
  readonly endpoint: string;
  readonly attempts: number;

  constructor(params: { status: number | null; code: string | null; requestId: string | null; endpoint: string; attempts: number; reason?: string }) {
    const { status, code, requestId, endpoint, attempts, reason } = params;
    const parts = [
      `Notion API error: ${status ?? "network"}`,
      code,
      endpoint,
      `attempts=${attempts}`,
      requestId ? `request_id=${requestId}` : null,
      reason,
    ];
    super(parts.filter(Boolean).join(" "));
    this.name = "NotionApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.endpoint = endpoint;
    this.attempts = attempts;
  }
}

// テストで待ち時間と揺らぎを差し替えるための入口。本番では触らない
export const notionFetchInternals = {
  sleep: (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms)),
  random: (): number => Math.random(),
  now: (): number => Date.now(),
  warn: (message: string): void => console.warn(message),
  attemptTimeoutMs: ATTEMPT_TIMEOUT_MS,
  operationTimeoutMs: OPERATION_TIMEOUT_MS,
  reset: (): void => {
    if (active || waiting.length) throw new Error("Cannot reset active Notion requests");
    cooldownUntil = 0; nextStart = 0; startTail = Promise.resolve(); inFlight.clear();
  },
};

// ---- 同時通信数の制限と、429 のあとの一時停止（同じプロセスで共有） ----

type Context = { signal: AbortSignal; deadline: number };
let active = 0;
const waiting: { resolve: () => void; reject: (error: unknown) => void; signal: AbortSignal; abort: () => void }[] = [];
let cooldownUntil = 0;
let nextStart = 0;
let startTail: Promise<unknown> = Promise.resolve();
const inFlight = new Map<string, Promise<unknown>>();

function maxConcurrency(): number {
  const fromEnv = Number(process.env.NOTION_MAX_CONCURRENCY);
  return Number.isInteger(fromEnv) && fromEnv > 0 ? fromEnv : DEFAULT_MAX_CONCURRENCY;
}

function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) { abort(); return; }
    signal.addEventListener("abort", abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

function checkTime(context: Context, wait = 0): void {
  context.signal.throwIfAborted();
  if (notionFetchInternals.now() + wait >= context.deadline) throw new DOMException("Notion operation deadline", "TimeoutError");
}

async function pause(ms: number, context: Context): Promise<void> {
  checkTime(context, ms);
  await abortable(notionFetchInternals.sleep(ms), context.signal);
  checkTime(context);
}

async function acquireSlot(context: Context): Promise<void> {
  checkTime(context);
  if (active < maxConcurrency()) { active++; return; }
  await new Promise<void>((resolve, reject) => {
    const entry = { resolve, reject, signal: context.signal, abort: () => {
      const index = waiting.indexOf(entry);
      if (index >= 0) waiting.splice(index, 1);
      reject(context.signal.reason);
    } };
    waiting.push(entry);
    context.signal.addEventListener("abort", entry.abort, { once: true });
  });
}

function releaseSlot(): void {
  const next = waiting.shift();
  if (next) {
    next.signal.removeEventListener("abort", next.abort);
    next.resolve(); // 枠をそのまま次へ渡す
  } else active--;
}

async function withSlot<T>(run: () => Promise<T>, context: Context): Promise<T> {
  await acquireSlot(context);
  try {
    let running: Promise<T> | undefined;
    // 開始時刻の予約も直列化。cooldown解除直後に待機中の要求が一斉に出ないようにする。
    const turn = startTail.then(async () => {
      for (;;) {
        checkTime(context);
        const rest = Math.max(cooldownUntil, nextStart) - notionFetchInternals.now();
        if (rest <= 0) break;
        await pause(rest, context);
      }
      nextStart = notionFetchInternals.now() + START_INTERVAL_MS;
      // 予約と実際の開始を同じturnにする。次のturnが先に時刻を進めないようにする。
      running = run();
      void running.catch(() => {});
    });
    startTail = turn.catch(() => {});
    await abortable(turn, context.signal);
    checkTime(context);
    return await running!; // 本文の読取まで枠を保持する
  } finally { releaseSlot(); }
}

// ---- 安全に出せる情報だけを取り出す ----

const ID_SEGMENT = /^[0-9a-f]{32}$|^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// "POST /v1/databases/:id/query" の形。ID とクエリ文字列（start_cursor など）は出さない
function describeEndpoint(method: string, path: string): string {
  const pathname = path.split("?")[0];
  const masked = pathname
    .split("/")
    .map((segment) => (ID_SEGMENT.test(segment) ? ":id" : segment))
    .join("/");
  return `${method} ${masked}`;
}

async function readErrorInfo(res: Response): Promise<{ code: string | null; requestId: string | null; blocked: boolean; retryAfter: string | null }> {
  const headerId = res.headers.get("x-request-id") ?? res.headers.get("x-notion-request-id");
  let code: string | null = null;
  let requestId: string | null = null;
  let blocked = false;
  let retryAfter: string | null = null;
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object") {
      const record = body as Record<string, unknown>;
      if (typeof record.code === "string" && /^[a-z_]{1,64}$/.test(record.code)) code = record.code;
      if (typeof record.request_id === "string") requestId = record.request_id;
      if (record.additional_data && typeof record.additional_data === "object") {
        const additional = record.additional_data as Record<string, unknown>;
        blocked = additional.rate_limit_reason === "public_api_request_blocked";
        if (typeof additional.retry_after === "string") retryAfter = additional.retry_after;
      }
    }
  } catch {
    // 本文が JSON でなければコードなしで扱う
  }
  const id = requestId ?? headerId;
  return { code, requestId: id && /^[0-9a-zA-Z-]{1,64}$/.test(id) ? id : null, blocked, retryAfter };
}

// Retry-After は秒数か HTTP の日付。読めなければ null
export function parseRetryAfter(value: string | null, now: number): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const ms = Math.round(Number(trimmed) * 1000);
    return Number.isFinite(ms) ? ms : null;
  }
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

// 指数バックオフ。半分は固定、半分を揺らして、複数のページが同じ時刻に再送しないようにする
export function backoffDelay(attempt: number): number {
  const exp = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** (attempt - 1));
  return Math.round(exp / 2 + notionFetchInternals.random() * (exp / 2));
}

// ---- 通信本体 ----

function buildInit(init: NotionRequestInit): RequestInit {
  const { method = "GET", body, ...cacheInit } = init;
  return {
    method,
    headers: {
      Authorization: `Bearer ${process.env.NOTION_TOKEN ?? ""}`,
      "Notion-Version": NOTION_VERSION,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    ...cacheInit,
  };
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

async function request<T>(path: string, init: NotionRequestInit, retry: boolean): Promise<T> {
  const endpoint = describeEndpoint(init.method ?? "GET", path);
  const requestInit = buildInit(init);
  const overall = AbortSignal.timeout(notionFetchInternals.operationTimeoutMs);
  const signal = init.signal ? AbortSignal.any([init.signal, overall]) : overall;
  const context = { signal, deadline: notionFetchInternals.now() + notionFetchInternals.operationTimeoutMs };
  const maxAttempts = retry ? MAX_ATTEMPTS : 1;
  let waited = 0;

  for (let attempt = 1; ; attempt++) {
    let failure: { status: number | null; code: string | null; requestId: string | null; retryAfterMs: number | null };
    let attemptSignal: AbortSignal | undefined;
    try {
      const result = await withSlot(async () => {
        attemptSignal = AbortSignal.any([signal, AbortSignal.timeout(notionFetchInternals.attemptTimeoutMs)]);
        const res = await fetch(`${NOTION_API_ORIGIN}${path}`, { ...requestInit, signal: attemptSignal });
        if (res.ok) return { ok: true as const, data: await res.json() as T };
        const info = await readErrorInfo(res);
        const failed = { status: res.status, code: info.code, requestId: info.requestId,
          retryAfterMs: parseRetryAfter(res.headers.get("retry-after") ?? info.retryAfter, notionFetchInternals.now()) };
        // 再試行予算を超える応答でも、他の要求がRetry-Afterより早く出ることは許さない。
        if (!info.blocked && failed.retryAfterMs !== null) cooldownUntil = Math.max(cooldownUntil, notionFetchInternals.now() + failed.retryAfterMs);
        if (!RETRYABLE_STATUSES.has(res.status) || info.blocked) {
          throw new NotionApiError({ ...failed, endpoint, attempts: attempt, reason: info.blocked ? "API access blocked" : undefined });
        }
        return { ok: false as const, failure: failed };
      }, context);
      if (result.ok) return result.data;
      failure = result.failure;
    } catch (error) {
      if (error instanceof NotionApiError) throw error;
      if (init.signal?.aborted) throw init.signal.reason;
      if (signal.aborted || !attemptSignal) {
        throw new NotionApiError({ status: null, code: "TimeoutError", requestId: null, endpoint, attempts: attempt, reason: "operation deadline exceeded" });
      }
      if (isAbortError(error) && !attemptSignal.aborted) throw error;
      // URLを含みうるメッセージはログへ渡さない。本文timeoutのAbortErrorも再試行する。
      if (!attemptSignal.aborted && !(error instanceof TypeError) && !(error instanceof DOMException && error.name === "TimeoutError")) {
        throw new NotionApiError({ status: null, code: "invalid_response", requestId: null, endpoint, attempts: attempt });
      }
      failure = { status: null, code: attemptSignal.aborted ? "TimeoutError" : error instanceof Error ? error.name : "unknown", requestId: null, retryAfterMs: null };
    }
    const delay = failure.retryAfterMs ?? backoffDelay(attempt);
    const reason = attempt >= maxAttempts ? (retry ? "retries exhausted" : null)
      : waited + delay > RETRY_BUDGET_MS ? `retry budget exceeded (next wait ${(delay / 1000).toFixed(1)}s)`
      : notionFetchInternals.now() + delay >= context.deadline ? "operation deadline exceeded" : null;
    if (attempt >= maxAttempts || reason) throw new NotionApiError({ ...failure, endpoint, attempts: attempt, reason: reason ?? undefined });
    notionFetchInternals.warn(
      `[notion] ${failure.status ?? "network"}${failure.code ? ` ${failure.code}` : ""} ${endpoint}` +
      `${failure.requestId ? ` request_id=${failure.requestId}` : ""} retry ${attempt}/${maxAttempts - 1} in ${(delay / 1000).toFixed(1)}s` +
      `${failure.retryAfterMs !== null ? " (Retry-After)" : ""}`,
    );
    await pause(delay, context);
    waited += delay;
  }
}

// 読取だけを共有。永続キャッシュはNext.jsに任せ、呼出元ごとにJSONを複製する。
export function notionRead<T>(path: string, init: NotionRequestInit): Promise<T> {
  const method = init.method ?? "GET";
  if (!(method === "GET" || (method === "POST" && /^\/v1\/databases\/[^/]+\/query$/.test(path)))) {
    return Promise.reject(new Error("notionRead only accepts GET and database queries"));
  }
  if (init.signal) return request<T>(path, init, true);
  const key = JSON.stringify([path, buildInit(init)]);
  let pending = inFlight.get(key);
  if (!pending) {
    pending = request<T>(path, init, true);
    inFlight.set(key, pending);
    void pending.finally(() => inFlight.delete(key)).catch(() => {});
  }
  return pending.then(value => structuredClone(value) as T);
}

// 書き込み。同じ更新を二重に送らないよう再試行しない
export function notionWrite<T>(path: string, init: NotionRequestInit): Promise<T> {
  return request<T>(path, init, false);
}
