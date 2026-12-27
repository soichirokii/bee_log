"use client";
import { useEffect, useRef, useState } from "react";
import { BASE_URL } from "@/constants/site";
import { track } from "@/lib/track";
import Icon from "./Icon";

const COPIED_MS = 2000;

const ICON_CLASS = "col-start-1 row-start-1 transition duration-base ease-enter";

// 枠なしの文字ボタン。押すと記事URLをコピーし、少しのあいだアイコンをチェックに変える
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
      // コピーした直後は、マウスが乗ったままでも薄くしない（チェックをはっきり見せる）
      className={`inline-flex items-center justify-center gap-1.5 text-sm font-bold text-[#092040] whitespace-nowrap ${copied ? "" : "text-link"}`}>
      <span className="grid shrink-0">
        <Icon name="share" size={16} className={`${ICON_CLASS} ${copied ? "scale-50 opacity-0" : ""}`} />
        <Icon name="check" size={16} className={`${ICON_CLASS} ${copied ? "" : "scale-50 opacity-0"}`} />
      </span>
      <span aria-live="polite">{copied ? "リンクをコピーしました" : "この活動をシェアする"}</span>
    </button>
  );
}
