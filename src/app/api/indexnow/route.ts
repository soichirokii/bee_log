import { NextRequest, NextResponse } from "next/server";
import { getAllPublishedPosts } from "@/lib/notion";
import { BASE_URL } from "@/constants/site";
import { getDeadlineStatus } from "@/lib/deadline";
import { DEADLINES_PATH, deadlineMonthPath, openDeadlineMonths } from "@/lib/deadline-months";
import { verifyCronAuth } from "@/lib/cron-auth";
import { submitToIndexNow } from "@/lib/indexnow";
import { topicPathsOf } from "@/lib/topics";

// 必要な環境変数:
//   CRON_SECRET ... Vercel Cron からのリクエスト認証用シークレット
//
// 毎日 JST 0:20（UTC 15:20）に実行。直近26時間に Notion で追加・更新された公開中の記事と、
// それが載るトップ・探すページ・締切月・条件別のまとめを IndexNow で送る（1日1回の実行に少し重ねて取りこぼしを防ぐ）。
// 締切で非公開にした記事は api/unpublish-expired が送る。
// ?all=1 で公開中の全記事（初回の登録用）、?dryRun=1 で送らずに対象の一覧だけ返す。

const WINDOW_MS = 26 * 60 * 60 * 1000;

export async function GET(req: NextRequest) {
  if (!verifyCronAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dryRun = req.nextUrl.searchParams.get("dryRun") === "1";
  const all = req.nextUrl.searchParams.get("all") === "1";
  const posts = await getAllPublishedPosts();

  // 次の年度の記事が公開済みの記事は転送されるので送らない（sitemap と同じ）
  const publishedIds = new Set(posts.map((post) => post.id));
  const since = Date.now() - WINDOW_MS;
  const targets = posts
    .filter((post) => !(post.nextPostId && publishedIds.has(post.nextPostId)))
    .filter((post) => all || new Date(post.updatedAt).getTime() >= since);

  // 更新された募集中の活動が載っている、締切月と条件別のまとめ（募集中の活動がない月は noindex なので送らない）
  const openTargets = targets.filter((post) => getDeadlineStatus(post.deadline).kind !== "closed");
  const topicUrls = topicPathsOf(openTargets).map((path) => `${BASE_URL}${path}`);
  const months = openDeadlineMonths(openTargets);
  const monthUrls = months.length > 0
    ? [DEADLINES_PATH, ...months.map(({ month }) => deadlineMonthPath(month))].map((path) => `${BASE_URL}${path}`)
    : [];

  const urls = targets.length > 0
    ? [BASE_URL, `${BASE_URL}/search`, ...monthUrls, ...topicUrls, ...targets.map((post) => `${BASE_URL}/posts/${post.slug}`)]
    : [];

  if (dryRun) return NextResponse.json({ dryRun, urls });

  const result = await submitToIndexNow(urls);
  return NextResponse.json({ dryRun, urls, ...result }, { status: result.error && urls.length > 0 ? 500 : 200 });
}
