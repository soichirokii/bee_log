import type { NextRequest } from "next/server";
import { safeEqual } from "@/lib/safe-equal";

// Vercel Cron からのリクエストを CRON_SECRET で検証する（タイミング攻撃耐性あり）。
// CRON_SECRET 未設定・ヘッダー欠落・不一致はいずれも false。
export function verifyCronAuth(req: Pick<NextRequest, "headers">): boolean {
  const authHeader = req.headers.get("Authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || !authHeader) return false;
  return safeEqual(authHeader, `Bearer ${cronSecret}`);
}
