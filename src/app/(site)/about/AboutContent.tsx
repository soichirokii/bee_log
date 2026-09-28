"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import Footer from "@/app/components/Footer";
import { initAboutAnimations } from "./aboutAnimations";
import AboutFaq from "./AboutFaq";

const NAV_LINKS = [
  { href: "/", label: "HOME" },
  { href: "/search", label: "活動を探す" },
  { href: "/about", label: "About us" },
];

export default function AboutContent() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const cleanup = initAboutAnimations();
    return cleanup;
  }, []);

  return (
    <>
      {/* ── Desktop header ── */}
      <nav className="about-header">
        <Link href="/" className="about-header-logo">
          <Image
            src="/Logo.svg"
            alt="BEE log"
            width={120}
            height={48}
            className="h-12 w-auto"
          />
        </Link>
        <div className="about-header-links">
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={`about-header-link${pathname === href ? " active" : ""}`}
            >
              {label}
            </Link>
          ))}
        </div>
      </nav>

      {/* ── Mobile header ── */}
      <nav className="about-header-mobile">
        <div className="about-header-mobile-spacer" />
        <Link href="/" className="about-header-mobile-logo">
          <Image
            src="/Logo.svg"
            alt="BEE log"
            width={120}
            height={48}
            className="h-[10vw] w-auto"
          />
        </Link>
        <div className="about-header-mobile-spacer about-header-mobile-end">
          <button
            className="about-hamburger"
            onClick={() => setMenuOpen(true)}
            aria-label="メニューを開く"
          >
            <span className="about-hamburger-line" />
            <span className="about-hamburger-line" />
            <span className="about-hamburger-line" />
          </button>
        </div>
      </nav>

      {/* ── Mobile fullscreen overlay ── */}
      {menuOpen && (
        <div className="about-mobile-overlay" role="dialog" aria-modal="true">
          {/* ヘッダー行 */}
          <div className="about-mobile-overlay-header">
            <div className="about-header-mobile-spacer" />
            <Link href="/" className="about-header-mobile-logo" onClick={() => setMenuOpen(false)}>
              <Image
                src="/Logo.svg"
                alt="BEE log"
                width={120}
                height={48}
                className="h-[10vw] w-auto"
              />
            </Link>
            <div className="about-header-mobile-spacer about-header-mobile-end">
              <button
                className="about-hamburger is-open"
                onClick={() => setMenuOpen(false)}
                aria-label="メニューを閉じる"
              >
                <span className="about-hamburger-line" />
                <span className="about-hamburger-line" />
                <span className="about-hamburger-line" />
              </button>
            </div>
          </div>
          {/* ナビリンク */}
          <nav className="about-mobile-overlay-links" role="menu">
            {NAV_LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                role="menuitem"
                className={`about-mobile-overlay-link${pathname === href ? " active" : ""}`}
                onClick={() => setMenuOpen(false)}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      )}

      <main className="about-page">
        {/* ── Hero ── */}
        <section className="panel hero-panel">
          {/* Hero content */}
          <div className="hero-inner" data-reveal>
            <Image
              className="hero-logo"
              src="/Logo.svg"
              alt="BEElog"
              width={588}
              height={251}
              priority
            />
            <p className="hero-subtitle">10代のための探求メディア</p>
          </div>
        </section>

        {/* ── Intro ── */}
        <section className="panel grid-panel intro-panel">
          <div
            className="intro-decoration intro-decoration-bulb"
            aria-hidden="true"
          >
            💡
          </div>
          <div
            className="intro-decoration intro-decoration-chat"
            aria-hidden="true"
          >
            💬
          </div>
          <div
            className="intro-decoration intro-decoration-bee"
            aria-hidden="true"
          >
            🐝
          </div>

          <div className="intro-copy" data-reveal>
            <h1>
              <span className="intro-line intro-line-top">
                何かを始めたいけれど、
              </span>
              <span className="intro-line">
                きっかけが見つからない中高生へ
              </span>
            </h1>
          </div>

          <div className="brand-ribbon">
            <Image
              className="brand-ribbon-logo"
              src="/Logo.svg"
              alt="BEElog"
              width={129}
              height={55}
            />
            <span className="brand-ribbon-divider" aria-hidden="true" />
            <span className="brand-ribbon-text">10代のための探求メディア</span>
          </div>
        </section>

        {/* ── Map ── */}
        <section className="panel map-panel">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="map-image" src="/about-map.png" alt="世界地図" />
          <p className="map-caption" data-reveal>
            キミの「知りたい」が、世界を広げる地図になる。
          </p>
        </section>

        {/* ── Chat ── */}
        <section className="panel chat-panel">
          <div className="chat-header">
            <span className="chat-back" aria-hidden="true">‹</span>
            <div className="chat-brand">
              <span className="chat-brand-badge">
                <Image src="/Logo.svg" alt="BEE log" width={75} height={32} />
              </span>
              <div className="chat-brand-row">
                <span className="chat-brand-name">BEE log</span>
                <span className="chat-brand-arrow" aria-hidden="true">›</span>
              </div>
            </div>
          </div>

          <div className="chat-thread">
            <p className="chat-meta">
              iMessage
              <br />
              Today 9:41 AM
            </p>
            <div className="chat-bubble bubble-yellow bubble-center bubble-large bubble-primary chat-sequence-primary">
              こう感じたことはありませんか？
            </div>
            <div className="chat-bubble bubble-blue bubble-left bubble-one chat-sequence">
              なにかチャレンジしてみたいけど、
              <br />
              何があるかわからない
            </div>
            <div className="chat-bubble bubble-gray bubble-right bubble-mid bubble-two chat-sequence">
              新しいことにチャレンジしたい
            </div>
            <div className="chat-bubble bubble-gray bubble-left bubble-small bubble-three chat-sequence">
              学校外で友だちを増やしたい
            </div>
            <div className="chat-bubble bubble-blue bubble-right bubble-small bubble-four chat-sequence">
              将来を考えたい
            </div>
          </div>
        </section>

        {/* ── Info ── */}
        <section className="panel grid-panel info-panel">
          <div className="info-heading" data-reveal>
            <Image
              className="info-logo"
              src="/Logo.svg"
              alt="BEElog"
              width={292}
              height={125}
            />
            <h2>
              は、10代の「探求」
              <br />
              を応援するメディアです。
            </h2>
          </div>

          <div className="info-body" data-reveal>
            <p className="info-lead">
              <span className="lead-cluster">
                <span className="lead-strong underline">身近な疑問</span>
                <span className="info-emoji info-emoji-left" aria-hidden="true">
                  ❓
                </span>
              </span>
              <span className="lead-rest">から、</span>
              <br />
              <span className="lead-rest">
                社会を変えるビジネスアイデアを競う
              </span>
              <span className="marker marker-cluster">
                コンテスト
                <span className="info-emoji info-emoji-top" aria-hidden="true">
                  💡
                </span>
              </span>
              <span className="lead-rest">、</span>
              <br />
              <span className="lead-rest">海を越えた</span>
              <span className="marker-wide marker-wide-cluster">
                海外プログラム
                <span className="info-emoji info-emoji-right" aria-hidden="true">
                  ✈️
                </span>
              </span>
              <span className="lead-rest">の情報まで。</span>
            </p>

            <p className="info-summary">
              ここには、
              <span className="summary-highlight summary-cluster">
                <span className="info-emoji info-emoji-bottom" aria-hidden="true">
                  🤩
                </span>
                10代がわくわくするような情報
                <span className="info-emoji info-emoji-sparkle" aria-hidden="true">
                  ✨
                </span>
              </span>
              が詰まっています。
            </p>
          </div>
        </section>

        {/* ── Story ── */}
        <section className="panel grid-panel story-panel">
          <Image
            className="story-logo"
            src="/Logo.svg"
            alt="BEElog"
            width={292}
            height={125}
            data-reveal=""
          />

          <div className="story-decoration story-decoration-flower" aria-hidden="true">
            💐
          </div>
          <div className="story-decoration story-decoration-bee" aria-hidden="true">
            🐝
          </div>
          <div className="story-decoration story-decoration-tulip" aria-hidden="true">
            🌷
          </div>

          <div className="story-copy" data-reveal>
            <p className="story-text story-text-small">
              <span className="story-underline">
                「BEE log」という名前には、
              </span>
            </p>
            <p className="story-text story-text-medium">
              <span className="story-underline story-underline-wide">
                ミツバチが花から花へと蜜と花粉を運び、生態系を豊かにするように、
              </span>
            </p>
            <p className="story-text story-text-large">
              <span className="story-emphasis">
                <span>10代が情報を糧に</span>
                <br className="story-emphasis-break" />
                <span>新しい価値を咲かせてほしい</span>
              </span>
              <br />
              <span className="story-text-append">という願いを込めました。</span>
            </p>
          </div>

          <p className="story-closing" data-reveal>
            <span className="story-closing-line">
              キミが夢中になれる何かを見つけるための、一番近い場所
            </span>
            <span className="story-closing-line">それがBEE logです。</span>
          </p>
        </section>

        {/* ── FAQ + Contact（方眼が境目でずれないよう、1つの grid-panel にまとめる。
             どちらもスクロール演出なし: data-reveal を付けない。.panel も付けない） ── */}
        <div className="grid-panel faq-contact-panel">
          <AboutFaq />

          {/* hover は about.css */}
          <section className="contact-panel" aria-label="お問い合わせ">
            <Link href="/contact" className="contact-cta">
              ご連絡はこちら
              <svg
                className="contact-cta-arrow"
                aria-hidden="true"
                viewBox="0 0 36.2385 31.2302"
                fill="currentColor"
              >
                <path
                  transform="rotate(-90) translate(-31.2302 0)"
                  d="M20.6154 0C22.2721 0.000239152 23.6154 1.34329 23.6154 3V18.1982H28.2248C30.9307 18.1986 32.253 21.4983 30.2961 23.3672L17.6867 35.4082C16.5273 36.5153 14.7025 36.5153 13.5431 35.4082L0.933775 23.3672C-1.02281 21.4982 0.300038 18.1982 3.00604 18.1982H7.61542V3C7.61542 1.34315 8.95856 0 10.6154 0H20.6154Z"
                />
              </svg>
            </Link>
          </section>
        </div>

        {/* ── フッター直上の帯 ── */}
        <div className="brand-ribbon brand-ribbon-footer">
          <Image
            className="brand-ribbon-logo"
            src="/Logo.svg"
            alt="BEElog"
            width={129}
            height={55}
          />
          <span className="brand-ribbon-divider" aria-hidden="true" />
          <span className="brand-ribbon-text">10代のための探求メディア</span>
        </div>
      </main>

      <Footer />
    </>
  );
}
