import "server-only";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const PRODUCTION_HOSTNAME = "www.beelog-jp.com";

type SiteverifyResponse = {
  success?: boolean;
  hostname?: string;
  "error-codes"?: string[];
};

// Turnstile のトークンを検証する。本番では発行元のホスト名も確認する。
export async function verifyTurnstile(token: string, remoteIp: string | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) throw new Error("TURNSTILE_SECRET_KEY is not set");

  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp && remoteIp !== "unknown") body.set("remoteip", remoteIp);

  // 失敗の理由はログに残す（Cloudflare 側の障害か、いたずらを弾いただけかを後から区別するため）。
  // error-codes とホスト名だけで、トークンや入力値は出さない。
  const res = await fetch(SITEVERIFY_URL, { method: "POST", body });
  if (!res.ok) {
    console.error("[turnstile] siteverify HTTP error", { status: res.status });
    return false;
  }

  const result = (await res.json()) as SiteverifyResponse;
  if (result.success !== true) {
    console.warn("[turnstile] verification rejected", { errorCodes: result["error-codes"] ?? [] });
    return false;
  }
  if (process.env.VERCEL_ENV === "production" && result.hostname !== PRODUCTION_HOSTNAME) {
    console.warn("[turnstile] hostname mismatch", { hostname: result.hostname });
    return false;
  }
  return true;
}
