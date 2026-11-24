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

// 再試行の決まり。合計の待ち時間は Next.js の静的生成の1ページあたりの上限（60秒）に収める
const MAX_ATTEMPTS = 5;
const BACKOFF_BASE_MS = 1_000;
const BACKOFF_MAX_MS = 16_000;
const RETRY_BUDGET_MS = 40_000;
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504, 529]);

// 1プロセスあたりの同時通信数。Vercel で調整できるよう環境変数でも変えられる
const DEFAULT_MAX_CONCURRENCY = 2;

type NotionCacheInit = { next: { revalidate: number } } | { cache: "no-store" };

export type NotionRequestInit = NotionCacheInit & {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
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
};

// ---- 同時通信数の制限と、429 のあとの一時停止（同じプロセスで共有） ----

let active = 0;
const waiting: (() => void)[] = [];
let cooldownUntil = 0;

function maxConcurrency(): number {
  const fromEnv = Number(process.env.NOTION_MAX_CONCURRENCY);
  return Number.isInteger(fromEnv) && fromEnv > 0 ? fromEnv : DEFAULT_MAX_CONCURRENCY;
}

async function acquireSlot(): Promise<void> {
  if (active < maxConcurrency()) {
    active += 1;
    return;
  }
  await new Promise<void>((resolve) => waiting.push(resolve));
}

function releaseSlot(): void {
  const next = waiting.shift();
  if (next) next(); // 枠をそのまま次へ渡す（active は変えない）
  else active -= 1;
}

async function waitForCooldown(): Promise<void> {
  for (;;) {
    const rest = cooldownUntil - notionFetchInternals.now();
    if (rest <= 0) return;
    await notionFetchInternals.sleep(rest);
  }
}

async function withSlot<T>(run: () => Promise<T>): Promise<T> {
  await waitForCooldown();
  await acquireSlot();
  try {
    await waitForCooldown();
    return await run();
  } finally {
    releaseSlot();
  }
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

async function readErrorInfo(res: Response): Promise<{ code: string | null; requestId: string | null }> {
  const headerId = res.headers.get("x-request-id") ?? res.headers.get("x-notion-request-id");
  let code: string | null = null;
  let requestId: string | null = null;
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object") {
      const record = body as Record<string, unknown>;
      if (typeof record.code === "string" && /^[a-z_]{1,64}$/.test(record.code)) code = record.code;
      if (typeof record.request_id === "string") requestId = record.request_id;
    }
  } catch {
    // 本文が JSON でなければコードなしで扱う
  }
  const id = requestId ?? headerId;
  return { code, requestId: id && /^[0-9a-zA-Z-]{1,64}$/.test(id) ? id : null };
}

// Retry-After は秒数か HTTP の日付。読めなければ null
export function parseRetryAfter(value: string | null, now: number): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Math.round(Number(trimmed) * 1000);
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
  const method = init.method ?? "GET";
  const endpoint = describeEndpoint(method, path);
  const requestInit = buildInit(init);
  const maxAttempts = retry ? MAX_ATTEMPTS : 1;
  let waited = 0;

  for (let attempt = 1; ; attempt += 1) {
    let failure: { status: number | null; code: string | null; requestId: string | null; retryAfterMs: number | null };
    try {
      const res = await withSlot(() => fetch(`${NOTION_API_ORIGIN}${path}`, requestInit));
      if (res.ok) return (await res.json()) as T;
      const info = await readErrorInfo(res);
      failure = {
        status: res.status,
        ...info,
        retryAfterMs: parseRetryAfter(res.headers.get("retry-after"), notionFetchInternals.now()),
      };
      if (!RETRYABLE_STATUSES.has(res.status)) {
        throw new NotionApiError({ ...failure, endpoint, attempts: attempt });
      }
    } catch (error) {
      if (error instanceof NotionApiError || isAbortError(error)) throw error;
      // fetch そのものの失敗（接続の切断など）。理由の文字列には URL が入りうるので、種類だけを残す
      failure = { status: null, code: error instanceof Error ? error.name : "unknown", requestId: null, retryAfterMs: null };
    }

    const delay = failure.retryAfterMs ?? backoffDelay(attempt);
    const giveUpReason =
      attempt >= maxAttempts ? (retry ? "retries exhausted" : null)
      : waited + delay > RETRY_BUDGET_MS ? `retry budget exceeded (next wait ${(delay / 1000).toFixed(1)}s)`
      : null;
    if (attempt >= maxAttempts || giveUpReason) {
      throw new NotionApiError({ ...failure, endpoint, attempts: attempt, reason: giveUpReason ?? undefined });
    }

    // Retry-After が来たら、同じプロセスの他の通信もそのあいだ止める
    if (failure.retryAfterMs !== null) {
      cooldownUntil = Math.max(cooldownUntil, notionFetchInternals.now() + delay);
    }
    notionFetchInternals.warn(
      `[notion] ${failure.status ?? "network"}${failure.code ? ` ${failure.code}` : ""} ${endpoint}` +
        `${failure.requestId ? ` request_id=${failure.requestId}` : ""}` +
        ` retry ${attempt}/${maxAttempts - 1} in ${(delay / 1000).toFixed(1)}s` +
        `${failure.retryAfterMs !== null ? " (Retry-After)" : ""}`,
    );
    await notionFetchInternals.sleep(delay);
    waited += delay;
  }
}

// 読み取り（GET と、データベースの問い合わせの POST）。429・5xx・通信エラーは上限つきで再試行する
export function notionRead<T>(path: string, init: NotionRequestInit): Promise<T> {
  return request<T>(path, init, true);
}

// 書き込み。同じ更新を二重に送らないよう再試行しない
export function notionWrite<T>(path: string, init: NotionRequestInit): Promise<T> {
  return request<T>(path, init, false);
}
