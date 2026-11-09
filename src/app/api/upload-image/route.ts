import { createHash, timingSafeEqual } from "crypto";
import { isIP } from "net";
import { NextRequest, NextResponse } from "next/server";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";

// beelog-activity-import スキル専用の画像取り込み口。
// 外部画像をサーバー側で取得・検証してから Cloudinary に保存する。

const MAX_URL_LENGTH = 2048;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 3;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

type ErrorCode =
  | "unauthorized"
  | "invalid_url"
  | "not_image"
  | "too_large"
  | "fetch_failed"
  | "upload_failed";

const STATUS: Record<ErrorCode, number> = {
  unauthorized: 401,
  invalid_url: 400,
  not_image: 415,
  too_large: 413,
  fetch_failed: 502,
  upload_failed: 502,
};

function fail(code: ErrorCode) {
  return NextResponse.json({ error: code }, { status: STATUS[code] });
}

class ImageRejected extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

const sha256 = (value: string) => createHash("sha256").update(value).digest();

// IMPORT_API_TOKEN と timing-safe に比較する。CRON_SECRET は受け付けない。
// 両辺をハッシュして長さを揃え、長さの違いからも情報を漏らさない。
function verifyImportToken(req: NextRequest): boolean {
  const token = process.env.IMPORT_API_TOKEN;
  const header = req.headers.get("Authorization");
  if (!token || !header?.startsWith("Bearer ")) return false;
  return timingSafeEqual(sha256(header.slice(7)), sha256(token));
}

// 内部ネットワーク宛て（localhost・IP 直書きのプライベート/予約アドレス）は取りに行かない。
// 名前解決の結果までは見ないが、公開画像の取り込みで IP 直書きを使う理由はないので IP は一律拒否する。
function isPublicHttpsUrl(url: URL): boolean {
  if (url.protocol !== "https:") return false;
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) return false;
  return isIP(host) === 0;
}

function parseImageUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > MAX_URL_LENGTH) return null;
  try {
    return isPublicHttpsUrl(new URL(value)) ? value : null;
  } catch {
    return null;
  }
}

// リダイレクトは自動で追わず、行き先を1回ずつ確かめてから進む。
async function fetchFollowingSafeRedirects(imageUrl: string): Promise<Response> {
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
  let url = new URL(imageUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(url, { signal, cache: "no-store", redirect: "manual" });
    const location = res.headers.get("location");
    if (res.status < 300 || res.status >= 400 || !location) return res;
    await res.body?.cancel().catch(() => {});
    url = new URL(location, url);
    if (!isPublicHttpsUrl(url)) throw new ImageRejected("fetch_failed");
  }
  throw new ImageRejected("fetch_failed");
}

// 画像を取得し、種類とサイズを確かめたバッファだけを返す。
// 5MB を超えた時点で読み込みを打ち切る。
async function fetchImage(imageUrl: string): Promise<Buffer> {
  let res: Response;
  try {
    res = await fetchFollowingSafeRedirects(imageUrl);
  } catch (error) {
    if (error instanceof ImageRejected) throw error;
    throw new ImageRejected("fetch_failed");
  }
  if (!res.ok || !res.body) {
    throw new ImageRejected("fetch_failed");
  }

  const contentType = (res.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!ALLOWED_TYPES.has(contentType)) {
    await res.body.cancel().catch(() => {});
    throw new ImageRejected("not_image");
  }

  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
    await res.body.cancel().catch(() => {});
    throw new ImageRejected("too_large");
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_IMAGE_BYTES) {
        await reader.cancel().catch(() => {});
        throw new ImageRejected("too_large");
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof ImageRejected) throw error;
    throw new ImageRejected("fetch_failed");
  }
  if (total === 0) throw new ImageRejected("fetch_failed");

  return Buffer.concat(chunks, total);
}

export async function POST(request: NextRequest) {
  if (!verifyImportToken(request)) return fail("unauthorized");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("invalid_url");
  }
  const imageUrl = parseImageUrl(
    typeof body === "object" && body !== null
      ? (body as { imageUrl?: unknown }).imageUrl
      : undefined
  );
  if (!imageUrl) return fail("invalid_url");

  let buffer: Buffer;
  try {
    buffer = await fetchImage(imageUrl);
  } catch (error) {
    return fail(error instanceof ImageRejected ? error.code : "fetch_failed");
  }

  // 同じURLは同じ public_id になり、overwrite: false で再保存されない
  const publicId = `import-${sha256(imageUrl).toString("hex")}`;
  try {
    const url = await uploadBufferToCloudinary(buffer, publicId);
    return NextResponse.json({ url });
  } catch (error) {
    console.error("[upload-image] Cloudinary upload failed", error);
    return fail("upload_failed");
  }
}
