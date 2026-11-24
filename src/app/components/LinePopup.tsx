"use client";

import { useState, useEffect } from "react";
import CloseButton from "@/app/components/CloseButton";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LINE_URL } from "@/lib/site-links";
import LineIcon from "./LineIcon";
import { LINE_BUTTON_CLASS } from "@/constants/buttons";

const STORAGE_KEY = "line_popup_dismissed";

export default function LinePopup() {
  const pathname = usePathname();
  // スマホの記事ページでは下に「応募ページへ」の固定バーがあり、重なって隠してしまうので出さない
  // （代わりに本文の最後に LineInlineCta を置いている）
  // トップ・検索では本文内の案内を使い、活動カードを覆わない。
  const isDiscoveryPage = pathname === "/" || pathname === "/search";
  const isPostPage = pathname.startsWith("/posts/");
  // 管理画面は読者向けではないので出さない（グラフや表に重なる）
  const isAdminPage = pathname.startsWith("/admin");
  // mounted: DOM に置くか / shown: 見せるか。分けておくと出入りの両方でフェードできる
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);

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
    setShown(false);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {}
  };

  if (!mounted || isAdminPage || isDiscoveryPage) return null;

  return (
    <div
      inert={!shown}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && e.propertyName === "opacity" && !shown) setMounted(false);
      }}
      className={`line-popup fixed bottom-6 left-4 md:left-auto md:right-4 z-50 ${isPostPage ? "max-md:hidden" : ""} transition-[opacity,transform] duration-slow motion-reduce:translate-y-0 ${
        shown ? "opacity-100 translate-y-0 ease-enter" : "opacity-0 translate-y-4 ease-exit pointer-events-none"
      }`}
    >
      <div className="bg-surface shadow-2xl w-52 md:w-64 overflow-hidden rounded-2xl">
        {/* 閉じるボタン。紺の帯の上なのでクリームの×だけ（丸なし）。押せる範囲は 44px で、×が帯の中に収まる位置に置く */}
        <CloseButton onClick={dismiss} label="閉じる" tone="cream" size="sm" circle={false} className="absolute -top-1.5 -right-1.5 md:-top-0.5 md:-right-0.5 z-10" />

        {/* ヘッダー */}
        <div className="bg-[#092040] px-3 md:px-4 py-2 md:py-3">
          <span className="text-white text-xs md:text-sm font-bold">BEE log LINE公式</span>
        </div>

        {/* 本文 */}
        <div className="px-3 md:px-4 py-2 md:py-3">
          <p className="text-[#092040] text-xs md:text-sm font-bold mb-2 md:mb-3">
            締切・新着を毎週お届け🐝
          </p>
          <Link
            href={LINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={LINE_BUTTON_CLASS}
          >
            <LineIcon />
            友だち追加する
          </Link>
        </div>
      </div>
    </div>
  );
}
