import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getPublishedPostsWithDeadlineUpToToday, unpublishPost } from "@/lib/notion";
import { getDeadlineStatus } from "@/lib/deadline";
import { verifyCronAuth } from "@/lib/cron-auth";

// 必要な環境変数:
//   CRON_SECRET ... Vercel Cron からのリクエスト認証用シークレット
//
// 毎日 JST 0:05（UTC 15:05）に実行。応募締切を過ぎた活動（締切当日までは応募可能なので翌日から）の
// Notion「公開」チェックを外す。非公開になった記事ページは 404 になり、一覧・サイトマップからも外れる。
// 「毎年開催」の活動は外さない。記事ページは締切済みの表示で残り（一覧からは締切で外れる）、
// 次の年度の記事ができたら「次回の記事」で転送して評価を引き継ぐ。
// ?dryRun=1 を付けると、Notion は変更せず対象の一覧だけ返す。

export async function GET(req: NextRequest) {
  if (!verifyCronAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dryRun = req.nextUrl.searchParams.get("dryRun") === "1";
  const posts = await getPublishedPostsWithDeadlineUpToToday();
  const closed = posts.filter((p) => getDeadlineStatus(p.deadline).kind === "closed");
  const expired = closed.filter((p) => !p.isAnnual);
  const targets = expired.map((p) => ({ title: p.title, slug: p.slug, deadline: p.deadline }));
  const keptAnnual = closed.filter((p) => p.isAnnual).map((p) => p.title);

  if (dryRun || expired.length === 0) {
    return NextResponse.json({ dryRun, unpublished: [], targets, keptAnnual });
  }

  const unpublished: string[] = [];
  const failed: string[] = [];
  for (const post of expired) {
    try {
      await unpublishPost(post.id);
      unpublished.push(post.title);
    } catch (error) {
      failed.push(`${post.title}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // 記事ページ・トップ・探す・サイトマップなど、公開記事を使うページをまとめて作り直す
  if (unpublished.length > 0) revalidatePath("/", "layout");

  return NextResponse.json({ dryRun, unpublished, failed, keptAnnual }, { status: failed.length > 0 ? 500 : 200 });
}
