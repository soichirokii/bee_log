import { NextRequest, NextResponse } from "next/server";
import { getPublishedPosts } from "@/lib/notion";
import { BASE_URL } from "@/constants/site";
import { daysUntilJst } from "@/lib/date";
import { getDeadlineStatus } from "@/lib/deadline";
import { verifyCronAuth } from "@/lib/cron-auth";
import { broadcastLineText, LineApiError } from "@/lib/line";

// 必要な環境変数:
//   LINE_CHANNEL_ACCESS_TOKEN ... LINE Messaging API のチャネルアクセストークン
//   CRON_SECRET               ... Vercel Cron からのリクエスト認証用シークレット
//
// 毎週金曜 JST 9:00（UTC 0:00）に自動送信。
// 今週の新着活動（最大3件）と締切間近の活動（最大3件）を1通にまとめる。
// 日付はサーバーの時間帯（UTC）ではなく JST で出す。締切済みかどうかはサイトと同じ deadline.ts で判定する。

// 「12月4日」の形（JST）
const JST_MONTH_DAY: Intl.DateTimeFormatOptions = { timeZone: "Asia/Tokyo", month: "long", day: "numeric" };

export async function GET(req: NextRequest) {
  // ── セキュリティ検証 ──────────────────────────────────────
  if (!verifyCronAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) {
    return NextResponse.json({ error: "LINE_CHANNEL_ACCESS_TOKEN is not set" }, { status: 500 });
  }

  const posts = await getPublishedPosts();
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  // ── 今週の新着（過去7日以内に公開、新しい順）───────────
  // 下書きで作ってから公開するので、作成日時ではなく公開日で数える
  const newPosts = posts
    .filter((p) => new Date(p.publishedAt) >= sevenDaysAgo)
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, 3);

  // ── 締切間近（14日以内、締切昇順）───────────────────────
  const deadlineSoon = posts
    .filter((p) => {
      if (!p.deadline) return false;
      // 送る時点で締切を過ぎたもの（時刻付きで当日の朝までの締切など）は載せない
      if (getDeadlineStatus(p.deadline).kind === "closed") return false;
      return daysUntilJst(p.deadline) <= 14;
    })
    .sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime())
    .slice(0, 3);

  if (newPosts.length === 0 && deadlineSoon.length === 0) {
    return NextResponse.json({ message: "Nothing to notify." }, { status: 200 });
  }

  // ── メッセージ組み立て（1通）────────────────────────────
  const lines: string[] = [];
  const weekStr = `${sevenDaysAgo.toLocaleDateString("ja-JP", JST_MONTH_DAY)}〜${now.toLocaleDateString("ja-JP", JST_MONTH_DAY)}`;

  lines.push(`🐝 BEE log 週間まとめ（${weekStr}）`);

  if (newPosts.length > 0) {
    lines.push("", "✨ 今週の新着活動");
    newPosts.forEach((p) => {
      lines.push(`・${p.title}`);
      if (p.deadline) {
        const dl = new Date(p.deadline);
        lines.push(`  締切: ${dl.toLocaleDateString("ja-JP", JST_MONTH_DAY)}`);
      }
      lines.push(`  ${BASE_URL}/posts/${p.slug}`);
    });
  }

  if (deadlineSoon.length > 0) {
    lines.push("", "⏰ 締切が近い活動");
    deadlineSoon.forEach((p) => {
      const dl = new Date(p.deadline!);
      const daysLeft = daysUntilJst(p.deadline!);
      const dlStr = dl.toLocaleDateString("ja-JP", JST_MONTH_DAY);
      lines.push(`・${p.title}`);
      lines.push(`  締切: ${dlStr}（${daysLeft === 0 ? "本日締切" : `あと${daysLeft}日`}）`);
      lines.push(`  ${BASE_URL}/posts/${p.slug}`);
    });
  }

  const text = lines.join("\n");

  // ── LINE ブロードキャスト送信 ─────────────────────────────
  try {
    await broadcastLineText(text);
  } catch (error) {
    if (error instanceof LineApiError) {
      return NextResponse.json({ error: error.message, detail: error.body }, { status: 500 });
    }
    throw error;
  }

  return NextResponse.json({
    message: "Sent.",
    newPosts: newPosts.map((p) => p.title),
    deadlineSoon: deadlineSoon.map((p) => p.title),
  });
}
