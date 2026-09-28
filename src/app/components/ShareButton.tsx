"use client";
import { useState } from "react";
import { BASE_URL } from "@/constants/site";

// 枠なしの文字ボタン。押すと記事URLをコピーする
export default function ShareButton({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = `${BASE_URL}/posts/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
