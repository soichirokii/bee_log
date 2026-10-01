"use client";

import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import Footer from "@/app/components/Footer";
import Navbar from "@/app/components/Navbar";
import { initAboutAnimations } from "./aboutAnimations";
import AboutFaq from "./AboutFaq";

// パネルの下端とフッター直上に置く黄色い帯
function BrandRibbon({ className = "" }: { className?: string }) {
  return (
    <div className={`brand-ribbon ${className}`}>
      <Image className="brand-ribbon-logo" src="/Logo.svg" alt="BEE log" width={129} height={55} />
      <span className="brand-ribbon-divider" aria-hidden="true" />
      <span className="brand-ribbon-text">10代のための探求メディア</span>
    </div>
  );
}

export default function AboutContent() {
  useEffect(() => {
    const cleanup = initAboutAnimations();
    return cleanup;
  }, []);

  return (
    <>
      <Navbar variant="static" />

      <main className="about-page">
        {/* ── Hero ── */}
        <section className="panel hero-panel">
          <div className="hero-inner" data-reveal>
            <Image className="hero-logo" src="/Logo.svg" alt="BEE log" width={588} height={251} priority />
            <p className="hero-subtitle">10代のための探求メディア</p>
          </div>
        </section>

        {/* ── Intro ── */}
        <section className="panel grid-panel intro-panel">
          {/* 絵文字は見出しの箱を基準に、文字の外側（上下・左右の余白）にだけ置く */}
          <div className="intro-copy" data-reveal>
            <h1>
              <span className="intro-line">何かを始めたいけれど、</span>
              <span className="intro-line">
                きっかけが<wbr />見つからない<wbr />中高生へ
              </span>
            </h1>
            <span className="deco intro-deco-bulb" aria-hidden="true">💡</span>
            <span className="deco intro-deco-chat" aria-hidden="true">💬</span>
            <span className="deco intro-deco-bee" aria-hidden="true">🐝</span>
          </div>

          <BrandRibbon />
        </section>

        {/* ── Map ── */}
        <section className="panel map-panel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="map-image" src="/about-map.png" alt="" />
          <p className="map-caption" data-reveal>
            キミの「知りたい」が、<wbr />世界を広げる<wbr />地図になる。
          </p>
        </section>

        {/* ── Chat ── */}
        <section className="panel chat-panel">
          <div className="chat-header" aria-hidden="true">
            <span className="chat-back">‹</span>
            <div className="chat-brand">
              <span className="chat-brand-badge">
                <Image src="/Logo.svg" alt="" width={75} height={32} />
              </span>
              <div className="chat-brand-row">
                <span className="chat-brand-name">BEE log</span>
                <span className="chat-brand-arrow">›</span>
              </div>
            </div>
          </div>

          <div className="chat-thread">
            <p className="chat-meta" aria-hidden="true">
              iMessage
              <br />
              Today 9:41 AM
            </p>
            <p className="chat-bubble bubble-yellow bubble-center bubble-large chat-sequence-primary">
              こう感じたことは<wbr />ありませんか？
            </p>
            <p className="chat-bubble bubble-blue bubble-left bubble-one chat-sequence">
              なにかチャレンジしてみたいけど、
              <br />
              何があるかわからない
            </p>
            <p className="chat-bubble bubble-gray bubble-right bubble-two chat-sequence">
              新しいことに<wbr />チャレンジしたい
            </p>
            <p className="chat-bubble bubble-gray bubble-left bubble-three chat-sequence">
              学校外で<wbr />友だちを<wbr />増やしたい
            </p>
            <p className="chat-bubble bubble-blue bubble-right bubble-four chat-sequence">将来を考えたい</p>
          </div>
        </section>

        {/* ── Info ── */}
        <section className="panel grid-panel info-panel">
          {/* 見出しと本文の左端をそろえたまま、まとめて中央に置く */}
          <div className="info-inner">
            {/* ロゴは見出しの一部として読ませる（「BEE log は、10代の…」） */}
            <h2 className="info-heading" data-reveal>
              <Image className="info-logo" src="/Logo.svg" alt="BEE log" width={292} height={125} />
              <span className="info-heading-text">
                は、10代の「探求」
                <br />
                を応援するメディアです。
              </span>
            </h2>

            <div className="info-body" data-reveal>
              <p className="info-lead">
                <span className="anchor">
                  <span className="lead-strong underline">身近な疑問</span>
                  <span className="deco deco-top-right" aria-hidden="true">❓</span>
                </span>
                <span className="lead-rest">から、</span>
                <br />
                <span className="lead-rest">
                  社会を変える<wbr />ビジネスアイデアを<wbr />競う
                </span>
                <span className="anchor">
                  <span className="marker">コンテスト</span>
                  <span className="deco deco-top-left" aria-hidden="true">💡</span>
                </span>
                <span className="lead-rest">、</span>
                <br />
                <span className="lead-rest">海を越えた</span>
                <span className="anchor">
                  <span className="marker">海外プログラム</span>
                  <span className="deco deco-top-right" aria-hidden="true">✈️</span>
                </span>
                <span className="lead-rest">
                  の<wbr />情報まで。
                </span>
              </p>

              <p className="info-summary">
                ここには、
                <wbr />
                <span className="anchor">
                  <span className="summary-highlight">
                    10代が<wbr />わくわくするような<wbr />情報
                  </span>
                  <span className="deco deco-top-left" aria-hidden="true">🤩</span>
                  <span className="deco deco-top-right" aria-hidden="true">✨</span>
                </span>
                が<wbr />詰まっています。
              </p>
            </div>
          </div>
        </section>

        {/* ── Story と FAQ・お問い合わせ。方眼が境目でずれないよう、1つの grid-panel にまとめる ── */}
        <div className="grid-panel story-faq-panel">
          <section className="story-panel">
            <div className="story-logo-wrap" data-reveal>
              <Image className="story-logo" src="/Logo.svg" alt="BEE log" width={292} height={125} />
              <span className="deco story-deco-bee" aria-hidden="true">🐝</span>
            </div>

            <div className="story-copy" data-reveal>
              <span className="deco story-deco-flower" aria-hidden="true">💐</span>
              <span className="deco story-deco-tulip" aria-hidden="true">🌷</span>
              <p className="story-text">「BEE log」という名前には、</p>
              <p className="story-text">
                ミツバチが<wbr />花から花へと<wbr />蜜と花粉を運び、
                <wbr />
                生態系を<wbr />豊かにするように、
              </p>
              <p className="story-text-large">
                <span className="story-emphasis">
                  10代が<wbr />情報を糧に<wbr />新しい価値を<wbr />咲かせてほしい
                </span>
              </p>
              <p className="story-text">という願いを込めました。</p>
            </div>

            <p className="story-closing" data-reveal>
              <span className="story-closing-line">
                キミが<wbr />夢中になれる<wbr />何かを<wbr />見つけるための、
                <wbr />
                一番近い場所
              </span>
              <span className="story-closing-line">それがBEE logです。</span>
            </p>
          </section>

          {/* FAQ とお問い合わせはスクロール演出なし: data-reveal を付けない */}
          <AboutFaq />

          <section className="contact-panel" aria-label="お問い合わせ">
            <Link href="/contact" className="contact-cta">
              ご連絡はこちら
              <svg className="contact-cta-arrow" aria-hidden="true" viewBox="0 0 36.2385 31.2302" fill="currentColor">
                <path
                  transform="rotate(-90) translate(-31.2302 0)"
                  d="M20.6154 0C22.2721 0.000239152 23.6154 1.34329 23.6154 3V18.1982H28.2248C30.9307 18.1986 32.253 21.4983 30.2961 23.3672L17.6867 35.4082C16.5273 36.5153 14.7025 36.5153 13.5431 35.4082L0.933775 23.3672C-1.02281 21.4982 0.300038 18.1982 3.00604 18.1982H7.61542V3C7.61542 1.34315 8.95856 0 10.6154 0H20.6154Z"
                />
              </svg>
            </Link>
          </section>
        </div>

        {/* ── フッター直上の帯 ── */}
        <BrandRibbon className="brand-ribbon-footer" />
      </main>

      <Footer />
    </>
  );
}
