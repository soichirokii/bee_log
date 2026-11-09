"use client";
import { useEffect, useRef, useState } from "react";
import { BASE_URL } from "@/constants/site";
import { track } from "@/lib/track";

const COPIED_MS = 2000;

// 枠なしの文字ボタン。押すと記事URLをコピーする
export default function ShareButton({ slug, activityId }: { slug: string; activityId: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const handleShare = async () => {
    // シェアの方法は今はリンクのコピーだけ
    void track("share_click", { activity_id: activityId, slug, metadata: { method: "copy" } });
    const url = `${BASE_URL}/posts/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      return; // 権限がない・非対応の環境では「コピーしました」を出さない
    }
    setCopied(true);
    // 連打しても前のタイマーで早く消えないよう、毎回かけ直す
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), COPIED_MS);
  };

  return (
    <button type="button" onClick={handleShare}
      className="inline-flex items-center justify-center gap-1.5 text-sm font-bold text-[#092040] hover:opacity-70 transition-opacity whitespace-nowrap">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>
      </svg>
      <span>{copied ? "リンクをコピーしました" : "この活動をシェアする"}</span>
    </button>
  );
}
