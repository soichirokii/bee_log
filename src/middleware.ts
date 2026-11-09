import { NextRequest, NextResponse } from "next/server";

function unauthorized() {
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="BEE log admin"' },
  });
}

// 長さや一致した文字数で処理時間が変わらないよう、両辺を SHA-256 にしてから全バイトを比べる。
// middleware は Edge で動き node:crypto の timingSafeEqual が使えないので Web Crypto で行う。
async function digest(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

async function safeEqual(a: string, b: string): Promise<boolean> {
  const [da, db] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < da.length; i++) diff |= da[i] ^ db[i];
  return diff === 0;
}

export async function middleware(request: NextRequest) {
  const expectedUser = process.env.ADMIN_USER;
  const expectedPassword = process.env.ADMIN_PASSWORD;

  // Missing credentials must never make the admin route public.
  if (!expectedUser || !expectedPassword) return unauthorized();

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Basic ")) return unauthorized();

  try {
    const decoded = atob(authorization.slice(6));
    const separator = decoded.indexOf(":");
    if (separator === -1) return unauthorized();

    const user = decoded.slice(0, separator);
    const password = decoded.slice(separator + 1);
    const [userOk, passwordOk] = await Promise.all([
      safeEqual(user, expectedUser),
      safeEqual(password, expectedPassword),
    ]);
    if (!userOk || !passwordOk) return unauthorized();
  } catch {
    return unauthorized();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
