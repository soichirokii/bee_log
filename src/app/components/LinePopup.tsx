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

// 案内は2種類。訪問（タブを開くこと）ごとに LINE → SNS → LINE… と交互に出す
type Variant = "line" | "sns";
// 閉じたらその種類はもう出さない（LINE は前からのキーのまま。前に閉じた人には出し直さない）
const DISMISSED_KEY: Record<Variant, string> = { line: "line_popup_dismissed", sns: "sns_popup_dismissed" };
// これまで出した回数（localStorage）。偶数回目は LINE、奇数回目は SNS
const COUNT_KEY = "follow_popup_count";
// このタブで出す種類と、このタブで閉じたか（sessionStorage）。ページを移っても種類を変えない
const SESSION_VARIANT_KEY = "follow_popup_variant";
const SESSION_CLOSED_KEY = "follow_popup_closed";

// このタブで出す種類。出すものがなければ null（ストレージが使えない環境では毎回 LINE）
function pickVariant(): Variant | null {
  try {
    if (sessionStorage.getItem(SESSION_CLOSED_KEY)) return null;
    const open = (["line", "sns"] as const).filter((v) => !localStorage.getItem(DISMISSED_KEY[v]));
    if (open.length === 0) return null;
    const saved = sessionStorage.getItem(SESSION_VARIANT_KEY);
    if (saved === "line" || saved === "sns") return open.includes(saved) ? saved : null;
    const count = Number(localStorage.getItem(COUNT_KEY)) || 0;
    const preferred: Variant = count % 2 === 0 ? "line" : "sns";
    const variant = open.includes(preferred) ? preferred : open[0];
    localStorage.setItem(COUNT_KEY, String(count + 1));
    sessionStorage.setItem(SESSION_VARIANT_KEY, variant);
    return variant;
  } catch {
    return "line";
  }
}

// Instagram・X のボタン。紺の線だけで、hover で紺に塗られる。ロゴは左、文字は左寄せ
const SNS_BUTTON_CLASS = `flex w-full min-h-11 items-center gap-2 rounded-full border-2 border-[#092040] px-4 py-2 text-sm font-bold text-[#092040] hover:bg-[#092040] hover:text-[#FFFFF0] ${CHIP_PRESS_CLASS}`;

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
  const [variant, setVariant] = useState<Variant>("line");
  const rootRef = useRef<HTMLDivElement>(null);
  // キーボードで案内の中に入ってくる直前にいた場所。閉じたらそこへ戻す
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const picked = pickVariant();
    if (!picked) return;
    // 少し遅らせてから表示（ページ読み込み直後は避ける）
    const t = setTimeout(() => {
      setVariant(picked);
      setMounted(true);
    }, 2000);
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
      localStorage.setItem(DISMISSED_KEY[variant], "1");
      sessionStorage.setItem(SESSION_CLOSED_KEY, "1");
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
      <div className="bg-surface shadow-2xl w-52 md:w-64 overflow-hidden rounded-2xl">
        {/* 閉じるボタン。紺の帯の上なのでクリームの×だけ（丸なし）。押せる範囲は 44px で、×が帯の中に収まる位置に置く */}
        <CloseButton onClick={dismiss} label="閉じる" tone="cream" size="sm" circle={false} className="absolute -top-1.5 -right-1.5 md:-top-0.5 md:-right-0.5 z-10" />

        {variant === "line" ? (
          <>
            <div className="bg-[#092040] px-3 md:px-4 py-2 md:py-3">
              <span className="text-white text-xs md:text-sm font-bold">BEE log LINE公式</span>
            </div>
            <div className="px-3 md:px-4 py-2 md:py-3">
              <p className="text-[#092040] text-xs md:text-sm font-bold mb-2 md:mb-3">
                締切・新着を毎週お届け🐝
              </p>
              <LineLink placement="popup" className={LINE_BUTTON_CLASS}>
                <LineIcon />
                友だち追加する
              </LineLink>
            </div>
          </>
        ) : (
          <>
            <div className="bg-[#092040] px-3 md:px-4 py-2 md:py-3">
              <span className="text-white text-xs md:text-sm font-bold">BEE log SNS</span>
            </div>
            <div className="px-3 md:px-4 py-2 md:py-3">
              <p className="text-[#092040] text-xs md:text-sm font-bold mb-2 md:mb-3">
                新着の活動をフォローでチェック🐝
              </p>
              <div className="flex flex-col gap-2">
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={SNS_BUTTON_CLASS}>
                  <InstagramIcon size={18} />
                  Instagram
                </a>
                <a href={X_URL} target="_blank" rel="noopener noreferrer" className={SNS_BUTTON_CLASS}>
                  <XIcon size={16} />
                  X
                </a>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
