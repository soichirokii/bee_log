"use client";

import { Fragment, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { ABOUT_FAQ, splitPhrases, type FaqItem } from "./faq";
import { prefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

// 文節の切れ目（faq.ts の「|」）でだけ折り返す。「BEE」と「log」のあいだは、改行しない空白に替えて離さない
function PhrasedText({ text }: { text: string }) {
  return splitPhrases(text.replaceAll("BEE log", "BEE\u00a0log")).map((phrase, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {phrase}
    </Fragment>
  ));
}

// 開閉の動きだけを付ける（スクロール演出なし: data-reveal を付けない）。
// <details> はそのまま使うので、閉じていても答えの文章は HTML に残り、JS が動かなくても開閉できる。
// 閉じるときは開く動きをそのまま逆再生する。速さとカーブは globals.css のトークン（--dur-slow / --ease-enter）を読む。
function readMotionTokens() {
  const style = getComputedStyle(document.documentElement);
  return {
    duration: parseFloat(style.getPropertyValue("--dur-slow")) || 450,
    easing: style.getPropertyValue("--ease-enter").trim() || "ease-out",
  };
}

function AboutFaqItem({ item, index }: { item: FaqItem; index: number }) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const openRef = useRef(false);
  const [isOpen, setIsOpen] = useState(false);

  const setOpenState = (open: boolean) => {
    openRef.current = open;
    setIsOpen(open);
  };

  const handleSummaryClick = (event: MouseEvent<HTMLElement>) => {
    const details = detailsRef.current;
    const body = bodyRef.current;
    if (!details || !body) return;
    event.preventDefault();

    const opening = !openRef.current;
    if (prefersReducedMotion()) {
      setOpenState(opening);
      details.open = opening;
      return;
    }

    setOpenState(opening);

    // 動いている途中ならその地点から巻き戻す（連打しても位置が飛ばない）
    if (animationRef.current) {
      animationRef.current.reverse();
      return;
    }

    if (opening) details.open = true;
    const { duration, easing } = readMotionTokens();
    const animation = body.animate([{ height: "0px" }, { height: `${body.scrollHeight}px` }], {
      duration,
      easing,
      direction: opening ? "normal" : "reverse",
    });
    animationRef.current = animation;
    animation.onfinish = () => {
      animationRef.current = null;
      if (!openRef.current) details.open = false;
    };
  };

  // ページ内検索などでブラウザが直接開閉したときに、見た目の状態を合わせる
  const handleToggle = () => {
    const details = detailsRef.current;
    if (!details || animationRef.current) return;
    if (details.open !== openRef.current) setOpenState(details.open);
  };

  return (
    <details ref={detailsRef} className={`faq-item${isOpen ? " is-open" : ""}`} onToggle={handleToggle}>
      <summary className="faq-question" onClick={handleSummaryClick}>
        <span className="faq-question-num">Q{index + 1}</span>
        <span className="faq-question-text">
          <PhrasedText text={item.question} />
          <svg className="faq-scribble" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
            <path d="M3 7.2 C 70 6.2, 150 7.4, 220 6.4 S 285 5.6, 297 6" />
          </svg>
        </span>
        <span className="faq-plus" aria-hidden="true" />
      </summary>
      <div ref={bodyRef} className="faq-body">
        <p className="faq-answer">
          {item.answer.map((part, partIndex) =>
            typeof part === "string" ? (
              <PhrasedText key={partIndex} text={part} />
            ) : (
              <Link key={partIndex} href={part.href} className="faq-answer-link">
                {part.text}
              </Link>
            )
          )}
        </p>
      </div>
    </details>
  );
}

export default function AboutFaq() {
  return (
    <section className="faq-panel" aria-labelledby="about-faq-heading">
      <p className="faq-eyebrow" aria-hidden="true">
        FAQ
      </p>
      <h2 id="about-faq-heading" className="faq-heading">
        <span className="faq-heading-marker">よくある質問</span>
      </h2>
      <div className="faq-list">
        {ABOUT_FAQ.map((item, index) => (
          <AboutFaqItem key={item.question} item={item} index={index} />
        ))}
      </div>
    </section>
  );
}
