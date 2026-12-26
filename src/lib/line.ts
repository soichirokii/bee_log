import "server-only";

// LINE Messaging API への送信。どちらも LINE_CHANNEL_ACCESS_TOKEN を使い、失敗したら例外を投げる。
// push も broadcast も、LINE公式アカウントの同じ月間無料メッセージ枠を消費する。

const LINE_API_BASE = "https://api.line.me/v2/bot/message";
const TIMEOUT_MS = 10_000;

export class LineApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
  ) {
    super(`LINE API error: ${status}`);
    this.name = "LineApiError";
  }
}

async function postLine(path: "push" | "broadcast", payload: Record<string, unknown>): Promise<void> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) throw new Error("LINE_CHANNEL_ACCESS_TOKEN is not set");

  const res = await fetch(`${LINE_API_BASE}/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new LineApiError(res.status, await res.text());
  }
}

// 1人（運営者など）にだけ送る。
export async function pushLineText(to: string, text: string): Promise<void> {
  await postLine("push", { to, messages: [{ type: "text", text }] });
}

// 友だち全員に送る。週次のお知らせ専用。
export async function broadcastLineText(text: string): Promise<void> {
  await postLine("broadcast", { messages: [{ type: "text", text }] });
}
