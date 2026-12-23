import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  getPublishedPostsWithDeadlineUpToToday,
  getPublishedPostsWithoutPublishedDate,
  setPublishedDate,
  unpublishPost,
} from "@/lib/notion";
import { toJstDateString } from "@/lib/date";
import { getDeadlineStatus } from "@/lib/deadline";
import { DEADLINES_PATH, deadlineMonthOf, deadlineMonthPath, isListedInMonths } from "@/lib/deadline-months";
import { verifyCronAuth } from "@/lib/cron-auth";
import { BASE_URL } from "@/constants/site";
import { submitToIndexNow } from "@/lib/indexnow";
import { topicPathsOf } from "@/lib/topics";

// 必要な環境変数:
//   CRON_SECRET ... Vercel Cron からのリクエスト認証用シークレット
//
// 毎日 JST 0:05（UTC 15:05）に実行。応募締切を過ぎた活動（日付だけの締切は当日まで応募可能なので翌日から。
// 時刻付きの締切はその時刻を過ぎたもの。判定は deadline.ts）の
// Notion「公開」チェックを外す。非公開になった記事は一覧・サイトマップから外れる。
// 記事ページは 404 にせず「募集終了」の表示で残し、検索結果からは外す（noindex。lib/notion.ts の getPostBySlug）。
// インスタのQRや外部リンクから来た人を行き止まりにしないため。「公開日」が入っている記事だけが対象。
// 「毎年開催」の活動は外さない。記事ページは締切済みの表示で残り（一覧からは締切で外れる）、
// 次の年度の記事ができたら「次回の記事」で転送して評価を引き継ぐ。
// あわせて、公開中で「公開日」が空の活動に公開日を入れる。公開にチェックした日の夜に入るよう、
// その行を最後に編集した日（JST）を使う。一度入れた公開日は上書きしない。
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

  const failed: string[] = [];
  const unpublished: string[] = [];
  const unpublishedUrls: string[] = [];
  const changedListUrls = new Set<string>();
  if (!dryRun) {
    for (const post of expired) {
      try {
        await unpublishPost(post.id);
        unpublished.push(post.title);
        unpublishedUrls.push(`${BASE_URL}/posts/${post.slug}`);
        // 載っていた締切月・条件別のまとめも中身が変わる（最後の1件なら noindex になる）
        const month = deadlineMonthOf(post);
        if (month && isListedInMonths(post)) {
          changedListUrls.add(`${BASE_URL}${DEADLINES_PATH}`).add(`${BASE_URL}${deadlineMonthPath(month)}`);
        }
        for (const path of topicPathsOf([post])) changedListUrls.add(`${BASE_URL}${path}`);
      } catch (error) {
        failed.push(`${post.title}: ${errorMessage(error)}`);
      }
    }
  }

  // 公開日の記入。非公開にした記事は対象から外れる（公開中だけを読み直す）
  const dated: string[] = [];
  let datedTargets: { title: string; publishedDate: string }[] = [];
  try {
    const undated = await getPublishedPostsWithoutPublishedDate();
    datedTargets = undated.map((p) => ({ title: p.title, publishedDate: toJstDateString(p.updatedAt) }));
    if (!dryRun) {
      for (const post of undated) {
        try {
          await setPublishedDate(post.id, toJstDateString(post.updatedAt));
          dated.push(post.title);
        } catch (error) {
          failed.push(`${post.title}: ${errorMessage(error)}`);
        }
      }
    }
  } catch (error) {
    failed.push(`公開日の読み込み: ${errorMessage(error)}`);
  }

  // 記事ページ・トップ・探す・サイトマップなど、公開記事を使うページをまとめて作り直す
  if (unpublished.length > 0 || dated.length > 0) revalidatePath("/", "layout");

  // 非公開にした記事（noindex になる）を IndexNow で知らせて、Bing などの索引から早く外してもらう。
  // 送れなくても非公開の処理は済んでいるので、失敗には数えない
  const indexNow = await submitToIndexNow([...unpublishedUrls, ...changedListUrls]);

  return NextResponse.json(
    { dryRun, unpublished, targets, keptAnnual, dated, datedTargets, failed, indexNow },
    { status: failed.length > 0 ? 500 : 200 },
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
