"use client";

import { useState, useEffect, useRef } from "react";
import CloseButton from "@/app/components/CloseButton";
import { usePathname } from "next/navigation";
import LineIcon from "./LineIcon";
import LineLink from "./LineLink";
import { CHIP_PRESS_CLASS, LINE_BUTTON_CLASS } from "@/constants/buttons";
import { canFocus, focusableBefore } from "@/lib/focusable";
import { INSTAGRAM_URL, X_URL } from "@/lib/site-links";
import { InstagramIcon, XIcon } from "./SocialIcons";

// LINE だけの案内だったときは "line_popup_dismissed"。Instagram・X を足したので、閉じた人にも一度だけ出し直す
const STORAGE_KEY = "follow_popup_dismissed";

// Instagram・X の丸ボタン。紺の線だけで、hover で紺に塗られる（押せる範囲は 44px）
const SNS_BUTTON_CLASS = `flex size-11 items-center justify-center rounded-full border-2 border-[#092040] text-[#092040] hover:bg-[#092040] hover:text-[#FFFFF0] ${CHIP_PRESS_CLASS}`;

export default function LinePopup() {
  const pathname = usePathname();
  // スマホの記事ページでは下に「応募ページへ」の固定バーがあり、重なって隠してしまうので出さない
  // （代わりに本文の最後に LineInlineCta を置いている）
  const isPostPage = pathname.startsWith("/posts/");
  // 管理画面は読者向けではないので出さない（グラフや表に重なる）
  const isAdminPage = pathname.startsWith("/admin");
  // mounted: DOM に置くか / shown: 見せるか。分けておくと出入りの両方でフェードできる
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // キーボードで案内の中に入ってくる直前にいた場所。閉じたらそこへ戻す
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    // 一度閉じたユーザーには表示しない（ストレージが使えない環境では毎回出す）
    try {
      if (localStorage.getItem(STORAGE_KEY)) return;
    } catch {}
    // 少し遅らせてから表示（ページ読み込み直後は避ける）
    const t = setTimeout(() => setMounted(true), 2000);
    return () => clearTimeout(t);
  }, []);

  // 初期状態(非表示)を一度描画してから表示に切り替え、入りのトランジションを確実に走らせる
  useEffect(() => {
    if (!mounted) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setShown(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [mounted]);

  const dismiss = () => {
    // 閉じると inert になり、中にあったフォーカスは行き場を失って body に落ちる。
    // その前に、入ってくる直前の場所（なければページの並びで1つ前）へ移しておく。
    // この案内は自分から出てくるもので開くボタンがないので、戻り先はこの2つで決める
    const root = rootRef.current;
    if (root && root.contains(document.activeElement)) {
      const back = returnFocusRef.current;
      const target = canFocus(back) && !root.contains(back) ? back : focusableBefore(root);
      target?.focus({ preventScroll: true });
    }
    setShown(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {}
  };

  if (!mounted || isAdminPage) return null;

  return (
    <div
      ref={rootRef}
      inert={!shown}
      onFocus={(e) => {
        const from = e.relatedTarget;
        if (from instanceof HTMLElement && !e.currentTarget.contains(from)) returnFocusRef.current = from;
      }}
      // 中にフォーカスがあるときだけ Esc で閉じる。ページ全体の Esc や端末の「戻る」は横取りしない
      // （開いたままでも読むのを邪魔しない、モーダルでない案内なので）
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        dismiss();
      }}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && e.propertyName === "opacity" && !shown) setMounted(false);
      }}
      className={`line-popup fixed bottom-6 left-4 md:left-auto md:right-4 z-50 ${isPostPage ? "max-md:hidden" : ""} transition-[opacity,transform] motion-reduce:translate-y-0 ${
        // 閉じるは開くより1段短く（450ms → 280ms）
        shown ? "opacity-100 translate-y-0 duration-slow ease-enter" : "opacity-0 translate-y-4 duration-base ease-exit pointer-events-none"
      }`}
    >
      <div className="bg-surface shadow-2xl w-56 md:w-64 overflow-hidden rounded-2xl">
        {/* 閉じるボタン。紺の帯の上なのでクリームの×だけ（丸なし）。押せる範囲は 44px で、×が帯の中に収まる位置に置く */}
        <CloseButton onClick={dismiss} label="閉じる" tone="cream" size="sm" circle={false} className="absolute -top-1.5 -right-1.5 md:-top-0.5 md:-right-0.5 z-10" />

        {/* ヘッダー */}
        <div className="bg-[#092040] px-3 md:px-4 py-2 md:py-3">
          <span className="text-white text-xs md:text-sm font-bold">BEE logをフォロー</span>
        </div>

        {/* 本文 */}
        <div className="px-3 md:px-4 py-2 md:py-3">
          <p className="text-[#092040] text-xs md:text-sm font-bold mb-2 md:mb-3">
            締切・新着を毎週お届け🐝
          </p>
          <LineLink placement="popup" className={LINE_BUTTON_CLASS}>
            <LineIcon />
            友だち追加する
          </LineLink>

          {/* Instagram・X。文字は左、ボタンは右に寄せる */}
          <div className="mt-2 md:mt-3 flex items-center justify-between gap-2">
            <span className="text-[#092040] text-xs font-bold">SNSもフォロー</span>
            <div className="flex gap-2">
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagramでフォロー" className={SNS_BUTTON_CLASS}>
                <InstagramIcon size={18} />
              </a>
              <a href={X_URL} target="_blank" rel="noopener noreferrer" aria-label="Xでフォロー" className={SNS_BUTTON_CLASS}>
                <XIcon size={16} />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
