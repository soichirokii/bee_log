"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LOGO_IMAGE } from "@/constants/site";
import { NAV_LINKS } from "@/lib/site-links";
import { useMobileMenu } from "@/lib/use-mobile-menu";
import { HamburgerButton, MobileMenu } from "./MobileMenu";
import NavQuickSearch from "./NavQuickSearch";

function useScrolled(threshold: number, enabled: boolean) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold, enabled]);
  return enabled && scrolled;
}

type Props = {
  // static: スクロールに追従しない（About のようにページ側で全画面演出をするページ用）
  variant?: "fixed" | "static";
  // 現在地の表示（aria-current）に使うパス。ISR で作り直されるページは、作り直しのときの pathname が
  // 実際の URL と食い違うことがあり（本番のトップで HOME が光らなかった）、React はハイドレーションで
  // 属性の食い違いを直さないため、ページ側で分かっている自分のパスを渡す。省略時は usePathname()
  currentPath?: string;
};

export default function Navbar({ variant = "fixed", currentPath }: Props) {
  const isFixed = variant === "fixed";
  const pathname = usePathname();
  const activePath = currentPath ?? pathname;
  const scrolled = useScrolled(80, isFixed);
  const [ready, setReady] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const { menuOpen, toggleMenu, closeMenu, hamburgerRef, menuRef } = useMobileMenu(wrapRef, mobileNavRef);

  // 途中までスクロールした状態で読み込んだとき、全幅→カプセルへ変形する動きを見せない。
  // 初期状態が描画されてから transition を有効にする
  useEffect(() => {
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, []);

  // カプセル化しても下の固定検索窓(モバイル)が navbar の高さに追従できるよう、
  // 実際の高さを CSS 変数として公開する
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !isFixed) return;
    let last = -1;
    let raf = 0;
    const setVar = () => {
      raf = 0;
      // 丸めない。CSS の初期値（globals.css の --navbar-h）は小数になるため、丸めると最大0.5px動く
      const h = el.getBoundingClientRect().height;
      if (h === last) return;
      last = h;
      document.documentElement.style.setProperty("--navbar-h", `${h}px`);
    };
    setVar();
    const ro = new ResizeObserver(() => {
      if (raf) return;
      raf = requestAnimationFrame(setVar);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [isFixed]);

  const pillPad = scrolled ? "px-6 py-3" : "px-6 py-2.5";

  return (
    <>
      {isFixed && <div style={{ height: "var(--navbar-h)" }} aria-hidden="true" />}
      <div
        ref={wrapRef}
        data-ready={ready ? "" : undefined}
        className={`navbar-wrap z-50 ${isFixed ? "navbar-fixed fixed inset-x-0 top-0" : "relative"}`}
      >
        {/* PC */}
        <nav
          aria-label="メイン"
          className={`hidden md:flex items-center mx-auto transition-[width,margin,padding,border-color,border-width,border-radius,background-color,box-shadow] duration-slow ease-enter will-change-[backdrop-filter] motion-reduce:transition-none ${
            scrolled
              ? "w-[min(800px,calc(100%-28px))] mt-3 rounded-[42px] border-2 border-[#092040] bg-[rgba(255,255,240,0.82)] backdrop-blur-[8px] [-webkit-backdrop-filter:blur(8px)] shadow-[0_4px_0_rgba(9,32,64,0.9)] px-8 py-4 overflow-hidden"
              : "w-full mt-0 rounded-none border-0 border-b-2 border-[#092040] bg-[#FFFFF0] px-16 py-4"
          }`}
        >
          <Link href="/" className="mr-8 shrink-0">
            <Image
              {...LOGO_IMAGE}
              alt="BEE log"
              className={`w-auto h-12 origin-left transition-transform duration-slow ease-enter motion-reduce:transition-none ${scrolled ? "scale-[0.9167]" : "scale-100"}`}
            />
          </Link>

          {/* scale はロゴの flex 上の幅を縮めないため、旧 h-11 時のリンク開始位置を transform で維持する */}
          <div
            className={`min-w-0 transition-transform duration-slow ease-enter motion-reduce:transition-none ${
              scrolled ? "-translate-x-[9.387px]" : "translate-x-0"
            }`}
          >
            <ul
              inert={quickSearchOpen}
              className={`flex items-center gap-2 min-w-0 transition-opacity duration-base motion-reduce:transition-none ${
                quickSearchOpen ? "opacity-0 pointer-events-none ease-exit" : "opacity-100 ease-enter"
              }`}
            >
              {NAV_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={activePath === href ? "page" : undefined}
                    className={`nav-pill block text-base ${pillPad}`}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <NavQuickSearch open={quickSearchOpen} onOpenChange={setQuickSearchOpen} scrolled={scrolled} />
        </nav>

        {/* モバイル */}
        <nav
          ref={mobileNavRef}
          aria-label="メイン"
          className={`md:hidden flex items-center mx-auto transition-[width,margin,padding,border-color,border-width,border-radius,background-color,box-shadow] duration-slow ease-enter will-change-[backdrop-filter] motion-reduce:transition-none ${
            scrolled
              ? "w-[min(800px,calc(100%-28px))] mt-3 rounded-[max(50px,9vw)] border-2 border-[#092040] bg-[rgba(255,255,240,0.82)] backdrop-blur-[8px] [-webkit-backdrop-filter:blur(8px)] shadow-[0_4px_0_rgba(9,32,64,0.9)] px-[6vw] py-[3.5vw]"
              : "w-full mt-0 rounded-none border-0 border-b-2 border-[#092040] bg-[#FFFFF0] px-[5vw] py-[3vw]"
          }`}
        >
          <div className="flex-1" />
          <Link href="/" className={`flex items-center justify-center ${scrolled ? "h-[9.5vw]" : "h-[10vw]"}`}>
            <Image
              {...LOGO_IMAGE}
              alt="BEE log"
              className={`w-auto h-[10vw] origin-center transition-transform duration-slow ease-enter motion-reduce:transition-none ${scrolled ? "scale-[0.95]" : "scale-100"}`}
            />
          </Link>
          <div className="flex-1 flex justify-end">
            <HamburgerButton open={menuOpen} onToggle={toggleMenu} buttonRef={hamburgerRef} />
          </div>
        </nav>
      </div>

      <MobileMenu open={menuOpen} onClose={closeMenu} menuRef={menuRef} activePath={activePath} />
    </>
  );
}
