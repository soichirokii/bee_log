import { NextRequest, NextResponse } from "next/server";
import { notionRead, NotionApiError } from "@/lib/notion-fetch";
import { cloudinaryImage, cloudinaryBodyImage, IMAGE_WIDTH } from "@/lib/cloudinary-url";
import { NOIMAGE_SRC } from "@/lib/noimage";

type ImagePage = { properties?: { "公開"?: { checkbox?: boolean }; "ファイル&メディア"?: { files?: { file?: { url: string }; external?: { url: string } }[] } } };
type ImageBlock = { parent?: { type?: string; page_id?: string; block_id?: string }; image?: { type?: string; external?: { url: string }; file?: { url: string } } };

const CACHE_HEADER = "public, max-age=1800, stale-while-revalidate=60";

// Notion ID（ハイフンあり/なしのUUID）。API へ渡す前の形式検証に使う。
const NOTION_ID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

// 公開判定。API障害を非公開/404へ置き換えない。
async function isPagePublished(pageId: string, signal: AbortSignal): Promise<boolean> {
  const page = await notionRead<ImagePage>(`/v1/pages/${pageId}`, { next: { revalidate: 1800 }, signal });
  return page.properties?.["公開"]?.checkbox === true;
}

// ブロックの parent を最大3階層まで遡り、到達した親ページが公開なら true。
// page_id に到達できない（ネストが深すぎる等）場合は false。
async function isBlockOnPublishedPage(
  parent: { type?: string; page_id?: string; block_id?: string } | undefined,
  signal: AbortSignal,
): Promise<boolean> {
  for (let depth = 0; depth < 3 && parent; depth++) {
    if (parent.type === "page_id" && parent.page_id) {
      return isPagePublished(parent.page_id, signal);
    }
    if (parent.type === "block_id" && parent.block_id) {
      const block = await notionRead<ImageBlock>(`/v1/blocks/${parent.block_id}`, { next: { revalidate: 1800 }, signal });
      parent = block.parent;
      continue;
    }
    // page_id / block_id 以外（database_id 等）は判定不能
    return false;
  }
  return false;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const pageId = searchParams.get("pageId");
  const blockId = searchParams.get("blockId");

  // Notion API に渡す前に ID 形式を検証
  if (pageId && !NOTION_ID.test(pageId)) return new NextResponse(null, { status: 400 });
  if (blockId && !NOTION_ID.test(blockId)) return new NextResponse(null, { status: 400 });

  // 画像を長時間待たせない。親ページ確認を含む要求全体を15秒に制限する。
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]);
  try {
    if (pageId) {
      const page = await notionRead<ImagePage>(`/v1/pages/${pageId}`, { next: { revalidate: 1800 }, signal });
      if (page.properties?.["公開"]?.checkbox !== true) {
        return NextResponse.redirect(new URL(NOIMAGE_SRC, origin));
      }
      const files = page.properties?.["ファイル&メディア"]?.files;
      const url: string | undefined = files?.[0]?.file?.url ?? files?.[0]?.external?.url;
      if (!url) return NextResponse.redirect(new URL(NOIMAGE_SRC, origin));
      // どの大きさで使われるか分からないので、いちばん大きい幅で返す（Cloudinary 以外のURLはそのまま）
      return NextResponse.redirect(cloudinaryImage(url, "wide", IMAGE_WIDTH.large), {
        status: 302,
        headers: { "Cache-Control": CACHE_HEADER },
      });
    }

    if (blockId) {
      const block = await notionRead<ImageBlock>(`/v1/blocks/${blockId}`, { next: { revalidate: 1800 }, signal });

      // 非公開記事の本文画像が blockId 直叩きで漏れないよう、親ページの公開状態を確認
      if (!(await isBlockOnPublishedPage(block.parent, signal))) {
        return new NextResponse(null, { status: 404 });
      }

      const img = block.image;
      const url: string | undefined =
        img?.type === "external" ? img.external?.url : img?.file?.url;
      if (!url) return new NextResponse(null, { status: 404 });
      return NextResponse.redirect(cloudinaryBodyImage(url), {
        status: 302,
        headers: { "Cache-Control": CACHE_HEADER },
      });
    }

    return new NextResponse(null, { status: 400 });
  } catch (error) {
    return new NextResponse(null, { status: error instanceof NotionApiError && error.status === 404 ? 404 : 500 });
  }
}
