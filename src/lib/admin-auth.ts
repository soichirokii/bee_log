// /admin の Basic 認証。middleware（Edge）と Server Action（Node）の両方から使う。
// Edge でも動くよう Web Crypto だけを使い、server-only は import しない（middleware では読み込めないため）。

// 長さや一致した文字数で処理時間が変わらないよう、両辺を SHA-256 にしてから全バイトを比べる。
async function digest(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

async function safeEqual(a: string, b: string): Promise<boolean> {
  const [da, db] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < da.length; i++) diff |= da[i] ^ db[i];
  return diff === 0;
}

// Authorization ヘッダーが ADMIN_USER / ADMIN_PASSWORD と一致するか。
// 環境変数が欠けているときは常に false（管理画面を公開状態にしない）。
export async function isAuthorizedAdmin(authorization: string | null): Promise<boolean> {
  const expectedUser = process.env.ADMIN_USER;
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (!expectedUser || !expectedPassword) return false;
  if (!authorization?.startsWith("Basic ")) return false;

  try {
    const decoded = atob(authorization.slice(6));
    const separator = decoded.indexOf(":");
    if (separator === -1) return false;

    const [userOk, passwordOk] = await Promise.all([
      safeEqual(decoded.slice(0, separator), expectedUser),
      safeEqual(decoded.slice(separator + 1), expectedPassword),
    ]);
    return userOk && passwordOk;
  } catch {
    return false;
  }
}
