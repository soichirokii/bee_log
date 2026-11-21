/**
 * 指定した記事のカバー画像（Notion「ファイル&メディア」）を Cloudinary の画像に置き換えるスクリプト。
 * 置き換える記事と画像の取得元は、計画ファイル（JSON）で1件ずつ明示する。DB 全体は走査しない。
 *
 * 実行:
 *   PLAN=<plan.json> OUT=<作業フォルダ> RUN_MODE=dry npm run replace-cover-images   # 取得・検証だけ（アップロード・更新なし）
 *   PLAN=<plan.json> OUT=<作業フォルダ> npm run replace-cover-images                # Cloudinary へ保存し Notion を更新
 *
 * 計画ファイルの形:
 *   [{ "pageId": "...", "slug": "...", "sourceUrl": "https://..." | null, "note": "..." }]
 *   sourceUrl が null のときは、いま Notion に入っている画像をそのまま移す（Notion S3 の署名付きURLなど）。
 *
 * 壊れたURLを Notion に入れないため、次の順で進め、どこかで失敗したらその記事は更新しない:
 *   1. ページを読み、slug が計画と一致し、画像がまだ Cloudinary でないことを確かめる
 *   2. 取得元の画像をダウンロードし、種類（jpeg/png/webp）・大きさ（5MB 以下）・横幅（600px 以上）を確かめる
 *   3. Cloudinary へ保存し、配信URLが画像として返ることを確かめる
 *   4. Notion を更新して読み直し、画像URLが入り、公開・注目・slug が変わっていないことを確かめる
 */

import dotenv from "dotenv";
import { createHash } from "crypto";
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import path from "path";
import sharp from "sharp";

dotenv.config({ path: ".env.local" });
dotenv.config();

const IMAGE_PROPERTY = "ファイル&メディア";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MIN_WIDTH = 600;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);
const FETCH_TIMEOUT_MS = 15_000;

const DRY_RUN = process.env.RUN_MODE === "dry";
const PLAN_PATH = process.env.PLAN;
const OUT_DIR = process.env.OUT;

const notionHeaders = {
  Authorization: `Bearer ${process.env.NOTION_TOKEN}`,
  "Notion-Version": "2022-06-28",
  "Content-Type": "application/json",
};

type PlanEntry = { pageId: string; slug: string; sourceUrl: string | null; note?: string };

type NotionFile = { name?: string; file?: { url: string }; external?: { url: string } };
type NotionPage = {
  id: string;
  properties: {
    [IMAGE_PROPERTY]?: { files?: NotionFile[] };
    slug?: { rich_text?: { plain_text: string }[] };
    公開?: { checkbox?: boolean };
    注目?: { checkbox?: boolean };
  };
};

type Snapshot = { slug: string; published: boolean; featured: boolean; imageName: string | undefined; imageUrl: string | null };

type Result = {
  slug: string;
  status: "dry-ok" | "updated" | "skipped" | "failed";
  reason?: string;
  source?: string;
  image?: { format: string; width: number; height: number; bytes: number };
  cloudinaryUrl?: string;
  before?: Snapshot;
  after?: Snapshot;
};

class Stop extends Error {}

function snapshot(page: NotionPage): Snapshot {
  const file = page.properties[IMAGE_PROPERTY]?.files?.[0];
  return {
    slug: (page.properties.slug?.rich_text ?? []).map((t) => t.plain_text).join(""),
    published: page.properties.公開?.checkbox ?? false,
    featured: page.properties.注目?.checkbox ?? false,
    imageName: file?.name,
    imageUrl: file?.file?.url ?? file?.external?.url ?? null,
  };
}

async function getPage(pageId: string): Promise<NotionPage> {
  const res = await fetch(`https://api.notion.com/v1/pages/${pageId}`, { headers: notionHeaders });
  if (!res.ok) throw new Stop(`Notion の読み込みに失敗（${res.status}）`);
  return (await res.json()) as NotionPage;
}

async function download(url: string): Promise<Buffer> {
  if (!url.startsWith("https://")) throw new Stop("https 以外の取得元は使わない");
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Stop(`画像の取得に失敗（${res.status}）`);
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) throw new Stop("5MB を超える画像");
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) throw new Stop("画像の大きさが 0 か 5MB 超");
  return buffer;
}

// 拡張子や Content-Type ではなく、中身を実際に読み込んで種類と寸法を確かめる
async function inspect(buffer: Buffer) {
  const meta = await sharp(buffer).metadata().catch(() => {
    throw new Stop("画像として読み込めない（HTML などが返った）");
  });
  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) throw new Stop(`扱わない画像形式: ${meta.format ?? "不明"}`);
  if (!meta.width || !meta.height) throw new Stop("画像の寸法が読めない");
  if (meta.width < MIN_WIDTH) throw new Stop(`横幅が ${MIN_WIDTH}px 未満（${meta.width}px）`);
  return { format: meta.format, width: meta.width, height: meta.height, bytes: buffer.byteLength };
}

async function assertDeliverable(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  const type = res.headers.get("content-type") ?? "";
  await res.arrayBuffer();
  if (!res.ok || !type.startsWith("image/")) throw new Stop(`Cloudinary の配信URLが画像を返さない（${res.status} ${type}）`);
}

async function writeImage(pageId: string, name: string, url: string) {
  const res = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
    method: "PATCH",
    headers: notionHeaders,
    body: JSON.stringify({ properties: { [IMAGE_PROPERTY]: { files: [{ type: "external", name, external: { url } }] } } }),
  });
  if (!res.ok) throw new Stop(`Notion の更新に失敗（${res.status}）`);
}

async function processEntry(
  entry: PlanEntry,
  upload: (buffer: Buffer, publicId: string) => Promise<string>
): Promise<Result> {
  const page = await getPage(entry.pageId);
  const before = snapshot(page);
  const result: Result = { slug: entry.slug, status: "failed", before };

  if (before.slug !== entry.slug) throw new Stop(`slug が計画と違う（${before.slug}）`);
  if (before.imageUrl?.includes("res.cloudinary.com")) {
    return { ...result, status: "skipped", reason: "すでに Cloudinary" };
  }
  const source = entry.sourceUrl ?? before.imageUrl;
  if (!source) throw new Stop("取得元の画像がない");
  result.source = source.split("?")[0];

  const buffer = await download(source);
  result.image = await inspect(buffer);

  const extension = result.image.format === "jpeg" ? "jpg" : result.image.format;
  if (OUT_DIR) writeFileSync(path.join(OUT_DIR, `${entry.slug}.${extension}`), buffer);
  if (DRY_RUN) return { ...result, status: "dry-ok" };

  // 中身のハッシュを public_id にする。同じ画像は同じIDになり、overwrite: false なので二重に保存されない
  const publicId = `cover-${createHash("sha256").update(buffer).digest("hex").slice(0, 32)}`;
  const cloudinaryUrl = await upload(buffer, publicId);
  await assertDeliverable(cloudinaryUrl);
  result.cloudinaryUrl = cloudinaryUrl;

  await writeImage(entry.pageId, before.imageName || `${entry.slug}.${extension}`, cloudinaryUrl);
  const after = snapshot(await getPage(entry.pageId));
  result.after = after;
  if (after.imageUrl !== cloudinaryUrl) throw new Stop("読み直した画像URLが一致しない");
  if (after.slug !== before.slug || after.published !== before.published || after.featured !== before.featured) {
    throw new Stop("公開・注目・slug のいずれかが変わった");
  }
  return { ...result, status: "updated" };
}

async function main() {
  const missing = ["NOTION_TOKEN", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"].filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`環境変数が不足しています: ${missing.join(", ")}`);
  if (!PLAN_PATH) throw new Error("PLAN（計画ファイルのパス）を指定してください");
  if (OUT_DIR) mkdirSync(OUT_DIR, { recursive: true });

  const plan = JSON.parse(readFileSync(PLAN_PATH, "utf8")) as PlanEntry[];
  const { uploadBufferToCloudinary } = await import("../src/lib/cloudinary");

  console.info(`=== カバー画像の置き換え ${DRY_RUN ? "[DRY RUN]" : "[本番実行]"} ${plan.length}件 ===`);
  const results: Result[] = [];
  for (const entry of plan) {
    try {
      const result = await processEntry(entry, uploadBufferToCloudinary);
      results.push(result);
      console.info(`${result.status.toUpperCase().padEnd(8)}[${entry.slug}] ${result.reason ?? ""}`);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      results.push({ slug: entry.slug, status: "failed", reason });
      console.error(`FAILED  [${entry.slug}] ${reason}`);
    }
  }

  if (OUT_DIR) writeFileSync(path.join(OUT_DIR, `result-${DRY_RUN ? "dry" : "apply"}.json`), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => r.status === "failed").length;
  console.info(`=== 完了: 失敗 ${failed}件 ===`);
  if (failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error("致命的エラー:", error instanceof Error ? error.message : error);
  process.exit(1);
});
