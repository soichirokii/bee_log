import { NextRequest, NextResponse } from "next/server";
import { getPostById, isViewablePost, MAX_BLOCK_DEPTH, REVALIDATE } from "@/lib/notion";
import { notionRead, NotionApiError } from "@/lib/notion-fetch";
import { cloudinaryImage, cloudinaryBodyImage, IMAGE_WIDTH } from "@/lib/cloudinary-url";
import { NOIMAGE_SRC } from "@/lib/noimage";

type ImageBlock = { parent?: { type?: string; page_id?: string; block_id?: string }; image?: { type?: string; external?: { url: string }; file?: { url: string } } };

const CACHE_HEADER = "public, max-age=1800, stale-while-revalidate=60";

// Notion ID（ハイフンあり/なしのUUID）。API へ渡す前の形式検証に使う。
const NOTION_ID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;

// 記事ページを見せている記事か（締切後に「募集終了」で残している記事も含む）。
// getPostById は 404 だけ null を返し、API障害は例外にする（障害を非公開/404へ置き換えない）。
async function isPageViewable(pageId: string, signal: AbortSignal): Promise<boolean> {
  const post = await getPostById(pageId, signal);
  return post !== null && isViewablePost(post);
}

// ブロックの parent を遡り、到達した親ページを見せていれば true。
// 本文で描画する入れ子の上限（MAX_BLOCK_DEPTH）まで届くようにする。page_id に到達できない場合は false。
async function isBlockOnViewablePage(parent: ImageBlock["parent"], signal: AbortSignal): Promise<boolean> {
  for (let depth = 0; depth <= MAX_BLOCK_DEPTH && parent; depth++) {
    if (parent.type === "page_id" && parent.page_id) return isPageViewable(parent.page_id, signal);
    // page_id / block_id 以外（database_id 等）は判定不能
    if (parent.type !== "block_id" || !parent.block_id) return false;
    const block: ImageBlock = await notionRead<ImageBlock>(`/v1/blocks/${parent.block_id}`, { next: { revalidate: REVALIDATE }, signal });
    parent = block.parent;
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
      const post = await getPostById(pageId, signal);
      if (!post) return new NextResponse(null, { status: 404 });
      const url = isViewablePost(post) ? post.imageUrl : null;
      if (!url) return NextResponse.redirect(new URL(NOIMAGE_SRC, origin));
      // どの大きさで使われるか分からないので、いちばん大きい幅で返す（Cloudinary 以外のURLはそのまま）
      return NextResponse.redirect(cloudinaryImage(url, "wide", IMAGE_WIDTH.large), {
        status: 302,
        headers: { "Cache-Control": CACHE_HEADER },
      });
    }

    if (blockId) {
      const block = await notionRead<ImageBlock>(`/v1/blocks/${blockId}`, { next: { revalidate: REVALIDATE }, signal });

      // 非公開記事の本文画像が blockId 直叩きで漏れないよう、親ページの公開状態を確認
      if (!(await isBlockOnViewablePage(block.parent, signal))) {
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
