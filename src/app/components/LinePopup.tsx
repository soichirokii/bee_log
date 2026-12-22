"use client";

import { useState, useEffect, useRef } from "react";
import CloseButton from "@/app/components/CloseButton";
import { usePathname } from "next/navigation";
import LineIcon from "./LineIcon";
import LineLink from "./LineLink";
import { LINE_BUTTON_CLASS } from "@/constants/buttons";
import { canFocus, focusableBefore } from "@/lib/focusable";
import { INSTAGRAM_URL, X_URL } from "@/lib/site-links";
import { InstagramIcon, XIcon } from "./SocialIcons";

// 閉じたらもう出さない。LINE だけの案内だったときは "line_popup_dismissed"。
// Instagram・X も載せたので、前に閉じた人にも一度だけ出し直す
const STORAGE_KEY = "follow_popup_dismissed";
// 次の案内に切り替わるまでの時間
const SLIDE_INTERVAL_MS = 5000;

type Slide = {
  key: "line" | "x" | "instagram";
  label: string;
  header: string;
  text: string;
  // 帯は3枚とも紺（元の LINE の案内と同じ）
  bandClass: string;
  closeTone: "navy" | "cream";
};
// LINE → X → Instagram の順に切り替える。形は前からの LINE の案内（帯＋本文）のまま
const SLIDES: Slide[] = [
  { key: "line", label: "LINE", header: "LINE", text: "締切・新着を毎週お届け🐝", bandClass: "bg-[#092040] text-[#FFFFF0]", closeTone: "cream" },
  { key: "x", label: "X", header: "X", text: "活動紹介と締切リマインド🐝", bandClass: "bg-[#092040] text-[#FFFFF0]", closeTone: "cream" },
  { key: "instagram", label: "Instagram", header: "Instagram", text: "活動紹介と月ごとの締切まとめ🐝", bandClass: "bg-[#092040] text-[#FFFFF0]", closeTone: "cream" },
];

// X・Instagram のボタン。LINE のボタン（LINE_BUTTON_CLASS）と同じ形を紺で
// X・Instagram のボタンは LINE と同じ形で、色だけそれぞれのアプリの色にする（Instagram はグラデーションだと派手なので BEE log の黄色1色。文字は紺）
const X_BUTTON_CLASS = LINE_BUTTON_CLASS.replace("bg-[#06C755] text-white", "bg-black text-white");
const INSTAGRAM_BUTTON_CLASS = LINE_BUTTON_CLASS.replace(
  "bg-[#06C755] text-white",
  "bg-[#FCBC2A] text-[#092040]",
);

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
      <section aria-label="BEE logの公式アカウント" className="bg-surface shadow-2xl w-52 md:w-64 overflow-hidden rounded-2xl">
        {/* 閉じるボタン。帯の色に合わせた×だけ（丸なし）。押せる範囲は 44px で、×が帯の中に収まる位置に置く */}
        <CloseButton onClick={dismiss} label="閉じる" tone={SLIDES[index].closeTone} size="sm" circle={false} className="absolute -top-1 -right-[3px] md:-top-0.5 md:-right-0.5 z-10" />

        {/* 3枚を同じ場所に重ね、いちばん高い1枚に高さを合わせる（切り替えで大きさが変わらない） */}
        <div className="grid">
          {SLIDES.map((slide, i) => {
            const active = i === index;
            return (
              <div
                key={slide.key}
                inert={!active}
                aria-hidden={!active}
                className={`[grid-area:1/1] transition-opacity duration-base ease-enter motion-reduce:transition-none ${active ? "opacity-100" : "opacity-0 pointer-events-none"}`}
              >
                {/* ヘッダー */}
                {/* スマホは帯の左右の余白を 12px にそろえ（×の線の端まで）、ロゴは 16px の枠に入れて切り替えても文字の位置がずれないようにする */}
                <div className={`flex items-center gap-1.5 px-3 md:px-4 py-2.5 md:py-3 pr-10 ${slide.bandClass}`}>
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
                    {slide.key === "line" ? <LineIcon size={16} /> : slide.key === "x" ? <XIcon size={13} /> : <InstagramIcon size={15} />}
                  </span>
                  <span className="whitespace-nowrap text-xs md:text-sm font-bold">BEE log {slide.header}公式</span>
                </div>

                {/* 本文 */}
                <div className="px-3 md:px-4 pt-3">
                  <p className="text-[#092040] text-xs md:text-sm font-bold mb-2 md:mb-3">{slide.text}</p>
                  {slide.key === "line" ? (
                    <LineLink placement="popup" className={LINE_BUTTON_CLASS}>
                      <LineIcon />
                      友だち追加する
                    </LineLink>
                  ) : (
                    <a href={slide.key === "x" ? X_URL : INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={slide.key === "x" ? X_BUTTON_CLASS : INSTAGRAM_BUTTON_CLASS}>
                      {slide.key === "x" ? <XIcon size={18} /> : <InstagramIcon size={20} />}
                      フォローする
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* どれを見ているかの点。押すとその案内に切り替わる（押せる範囲は 32px） */}
        <div className="flex justify-center pb-0.5">
          {SLIDES.map((slide, i) => (
            <button
              key={slide.key}
              type="button"
              aria-label={`${slide.label}の案内を表示`}
              aria-current={i === index}
              onClick={() => setIndex(i)}
              className="group flex h-7 w-7 items-center justify-center"
            >
              <span
                className={`block h-1.5 rounded-full bg-[#092040] transition-[width,opacity] duration-base ease-enter ${
                  i === index ? "w-4" : "w-1.5 opacity-30 group-hover:opacity-60"
                }`}
              />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
