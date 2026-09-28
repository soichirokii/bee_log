import "server-only";

import { createHmac } from "node:crypto";
import { isIP } from "node:net";

// x-forwarded-for の先頭（Vercel が上書きするので信頼できる）→ x-real-ip → "unknown" の順で使う。
// "unknown" は全員が同じバケットに入るが、開発環境でしか起きない。
export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

// "::" の省略を展開し、8グループの配列にする。
function expandIPv6(ip: string): string[] | null {
  const [head, tail, ...rest] = ip.split("::");
  if (rest.length > 0) return null;
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail ? tail.split(":") : [];
  if (tail === undefined) return headGroups.length === 8 ? headGroups : null;
  const missing = 8 - headGroups.length - tailGroups.length;
  if (missing < 1) return null;
  return [...headGroups, ...Array<string>(missing).fill("0"), ...tailGroups];
}

// IPv4 はそのまま。IPv6 は先頭の /64（最初の4グループ）に丸める。
// 同じ回線でアドレスを変えながら送る手口を防ぐため。
export function normalizeIp(ip: string): string {
  const zoneless = ip.split("%")[0];
  const mapped = zoneless.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  if (isIP(zoneless) !== 6) return zoneless;

  const groups = expandIPv6(zoneless.toLowerCase());
  if (!groups) return zoneless;
  const prefix = groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, ""));
  return `${prefix.join(":")}::/64`;
}

// pepper なしの SHA-256 は IPv4 の総当たりで元に戻せるので、HMAC にする。
export function hashClientIp(ip: string): string {
  const secret = process.env.CONTACT_IP_HASH_SECRET;
  if (!secret) throw new Error("CONTACT_IP_HASH_SECRET is not set");
  return createHmac("sha256", secret).update(normalizeIp(ip)).digest("hex");
}
