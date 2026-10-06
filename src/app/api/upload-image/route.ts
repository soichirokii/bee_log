import { createHash, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { uploadBufferToCloudinary } from "@/lib/cloudinary";

// beelog-activity-import スキル専用の画像取り込み口。
// 外部画像をサーバー側で取得・検証してから Cloudinary に保存する。

const MAX_URL_LENGTH = 2048;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 15_000;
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

function parseImageUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > MAX_URL_LENGTH) return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

// 画像を取得し、種類とサイズを確かめたバッファだけを返す。
// 5MB を超えた時点で読み込みを打ち切る。
async function fetchImage(imageUrl: string): Promise<Buffer> {
  let res: Response;
  try {
    res = await fetch(imageUrl, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new ImageRejected("fetch_failed");
  }
  // リダイレクトで https 以外に飛ばされた場合も拒否する
  if (!res.ok || !res.body || new URL(res.url).protocol !== "https:") {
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
