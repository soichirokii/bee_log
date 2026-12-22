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

// 閉じたらもう出さない。LINE だけの案内だったときは "line_popup_dismissed"。
// Instagram・X も載せたので、前に閉じた人にも一度だけ出し直す
const STORAGE_KEY = "follow_popup_dismissed";
// 次の案内に切り替わるまでの時間
const SLIDE_INTERVAL_MS = 5000;

type Slide = { key: "line" | "x" | "instagram"; label: string; title: string; text: string };
// LINE → X → Instagram の順に切り替える
const SLIDES: Slide[] = [
  { key: "line", label: "LINE", title: "LINEで締切チェック", text: "締切・新着の活動を毎週お届けします。" },
  { key: "x", label: "X", title: "Xでも発信中", text: "新着の活動や締切のお知らせを投稿しています。" },
  { key: "instagram", label: "Instagram", title: "インスタで発信中", text: "締切まとめや新着の活動をポスターで紹介しています。" },
];

// 紺の主ボタン（X・Instagram）。LINE は LINE の緑（LINE_BUTTON_CLASS）
const SNS_BUTTON_CLASS = `flex w-full min-h-12 items-center justify-center gap-2 rounded-full bg-[#092040] px-4 py-3 text-base font-bold text-[#FFFFF0] ${CHIP_PRESS_CLASS}`;

function SlideIcon({ slideKey }: { slideKey: Slide["key"] }) {
  if (slideKey === "line") return <span className="text-[#06C755]"><LineIcon size={28} /></span>;
  if (slideKey === "x") return <XIcon size={24} />;
  return <InstagramIcon size={26} />;
}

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
  const [index, setIndex] = useState(0);
  // 指やマウスが乗っている間・中にフォーカスがある間は切り替えを止める
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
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

  // 「視差効果を減らす」の設定中は自動で切り替えない（下の点で選べる）
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!shown || paused || reduceMotion) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), SLIDE_INTERVAL_MS);
    return () => clearTimeout(t);
  }, [shown, paused, reduceMotion, index]);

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
        setPaused(true);
        const from = e.relatedTarget;
        if (from instanceof HTMLElement && !e.currentTarget.contains(from)) returnFocusRef.current = from;
      }}
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (!(to instanceof Node && e.currentTarget.contains(to))) setPaused(false);
      }}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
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
      <section aria-label="BEE logの公式アカウント" className="relative bg-surface shadow-2xl w-[17rem] md:w-80 rounded-2xl px-4 pt-4 pb-2 md:px-5 md:pt-5">
        <CloseButton onClick={dismiss} label="閉じる" tone="navy" size="sm" circle={false} className="absolute top-1 right-1 z-10" />

        {/* 3枚を同じ場所に重ね、いちばん高い1枚に高さを合わせる（切り替えで高さが変わらない） */}
        <div className="grid">
          {SLIDES.map((slide, i) => {
            const active = i === index;
            return (
              <div
                key={slide.key}
                inert={!active}
                aria-hidden={!active}
                className={`[grid-area:1/1] transition-[opacity,transform] duration-base ease-enter motion-reduce:transition-none ${
                  active ? "opacity-100 translate-x-0" : "opacity-0 translate-x-3 pointer-events-none"
                }`}
              >
                <div className="flex items-center gap-3 pr-8">
                  <span className="shrink-0 text-[#092040]"><SlideIcon slideKey={slide.key} /></span>
                  <p className="text-[#092040] text-base md:text-lg font-bold leading-snug [word-break:auto-phrase]">{slide.title}</p>
                </div>
                <p className="mt-2 text-[#092040] text-sm leading-relaxed [word-break:auto-phrase] [text-wrap:pretty]">{slide.text}</p>
                <div className="mt-3">
                  {slide.key === "line" ? (
                    <LineLink placement="popup" className={LINE_BUTTON_CLASS}>
                      <LineIcon />
                      友だち追加する
                    </LineLink>
                  ) : (
                    <a href={slide.key === "x" ? X_URL : INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={SNS_BUTTON_CLASS}>
                      @beelog_jp を見る<span aria-hidden="true">→</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* どれを見ているかの点。押すとその案内に切り替わる（押せる範囲は 44px） */}
        <div className="-ml-3 flex">
          {SLIDES.map((slide, i) => (
            <button
              key={slide.key}
              type="button"
              aria-label={`${slide.label}の案内を表示`}
              aria-current={i === index}
              onClick={() => setIndex(i)}
              className="group flex size-11 items-center justify-center"
            >
              <span
                className={`block h-2 rounded-full bg-[#092040] transition-[width,opacity] duration-base ease-enter ${
                  i === index ? "w-5" : "w-2 opacity-30 group-hover:opacity-60"
                }`}
              />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
