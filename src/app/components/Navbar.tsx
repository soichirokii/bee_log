"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { NAV_LINKS } from "@/lib/site-links";
import { buildSearchUrl } from "@/lib/search-url";
import SearchIcon from "./SearchIcon";

const MOBILE_MENU_ID = "mobile-menu";
const QUICK_SEARCH_ID = "nav-quick-search";
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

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

// keep の祖先をたどり、keep を含まない兄弟をすべて inert にする（モーダル中の背景を操作・読み上げ対象から外す）
function inertOthers(keep: Element[]): () => void {
  const touched: Element[] = [];
  const visit = (parent: Element) => {
    for (const child of Array.from(parent.children)) {
      if (keep.some((k) => k === child)) continue;
      if (keep.some((k) => child.contains(k))) {
        visit(child);
        continue;
      }
      if (child.hasAttribute("inert") || child.tagName === "SCRIPT" || child.tagName === "STYLE") continue;
      child.setAttribute("inert", "");
      touched.push(child);
    }
  };
  visit(document.body);
  return () => touched.forEach((el) => el.removeAttribute("inert"));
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
  const router = useRouter();
  const scrolled = useScrolled(80, isFixed);
  const [ready, setReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickKeyword, setQuickKeyword] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const quickInputRef = useRef<HTMLInputElement>(null);
  const quickToggleRef = useRef<HTMLButtonElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // 円の中心(ハンバーガーの中心)と、画面のいちばん遠い角まで届く半径を CSS 変数で渡す。
  // 半径を大きめの固定値にすると、閉じ始めの数百msは見た目が変わらず「もたつき」になるため実寸で計算する
  const setMenuGeometry = (snap: boolean) => {
    const menu = menuRef.current;
    const btn = hamburgerRef.current;
    if (!menu || !btn) return;
    const rect = btn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const r = Math.ceil(Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))) + 1;
    if (snap) menu.style.transition = "none";
    menu.style.setProperty("--menu-x", `${x}px`);
    menu.style.setProperty("--menu-y", `${y}px`);
    menu.style.setProperty("--menu-r", `${r}px`);
    if (snap) {
      void menu.offsetWidth;
      menu.style.transition = "";
    }
  };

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
      const h = Math.round(el.offsetHeight);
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

  useEffect(() => {
    setQuickSearchOpen(false);
    setQuickKeyword("");
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!scrolled) {
      setQuickSearchOpen(false);
      setQuickKeyword("");
    }
  }, [scrolled]);

  useEffect(() => {
    if (quickSearchOpen) quickInputRef.current?.focus();
  }, [quickSearchOpen]);

  // PC 幅に広げたらモバイルメニューは閉じる（見えないままスクロールだけ固まるのを防ぐ）
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => {
      if (mq.matches) setMenuOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // メニューを開いている間: 背景スクロールのロック、背景の inert 化、フォーカス管理、Esc で閉じる
  useEffect(() => {
    if (!menuOpen) return;
    const root = document.documentElement;
    root.style.setProperty("--scrollbar-comp", `${window.innerWidth - root.clientWidth}px`);
    document.body.classList.add("menu-open");

    const keep = [wrapRef.current, menuRef.current].filter((el): el is HTMLDivElement => el !== null);
    const restoreInert = inertOthers(keep);

    const focusables = () =>
      [mobileNavRef.current, menuRef.current].flatMap((el) =>
        el ? Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)) : [],
      );
    const raf = requestAnimationFrame(() => {
      menuRef.current?.querySelector<HTMLElement>("a[href]")?.focus({ preventScroll: true });
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        hamburgerRef.current?.focus();
        return;
      }
      // inert 未対応ブラウザ向けに、Tab をナビとメニューの中で循環させる
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !items.includes(active as HTMLElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !items.includes(active as HTMLElement))) {
        e.preventDefault();
        first.focus();
      }
    };

    // 回転などで画面サイズが変わったら、円が画面の角まで届くよう半径を取り直す
    const onResize = () => setMenuGeometry(false);

    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      restoreInert();
      document.body.classList.remove("menu-open");
    };
  }, [menuOpen]);

  const toggleMenu = () => {
    if (!menuOpen) {
      // 閉じきっている時だけ、半径0の円をアニメーションなしでハンバーガーへ移す（初回やスクロール後に中心が滑らないように）。
      // 閉じる途中で押し直したときは、その場から反転させたいので移さない
      const menu = menuRef.current;
      const animating = menu?.getAnimations ? menu.getAnimations().length > 0 : false;
      setMenuGeometry(!animating);
    }
    setMenuOpen((v) => !v);
  };

  const submitQuickSearch = () => {
    if (!quickKeyword.trim()) return;
    router.push(buildSearchUrl(quickKeyword));
  };

  const closeQuickSearch = () => {
    setQuickSearchOpen(false);
    setQuickKeyword("");
    // 閉じたパネルは inert になるので、フォーカスを開くボタンへ戻す
    if (quickSearchOpen) quickToggleRef.current?.focus();
  };

  const pillPad = scrolled ? "px-6 py-3" : "px-6 py-2.5";

  return (
    <>
      {isFixed && <div style={{ height: "var(--navbar-h, 80px)" }} aria-hidden="true" />}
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
              src="/Logo.svg"
              alt="BEE log"
              width={120}
              height={48}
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

          {/* スクロール前は隠しておき、出入りともにフェード＋縮小で動かす（マウントし直さない） */}
          <div
            inert={!scrolled}
            className={`relative ml-auto flex items-center shrink-0 transition-[opacity,transform] duration-base motion-reduce:transition-none ${
              scrolled ? "opacity-100 scale-100 ease-enter" : "opacity-0 scale-75 pointer-events-none ease-exit"
            }`}
          >
            <form
              id={QUICK_SEARCH_ID}
              role="search"
              action="/search"
              inert={!quickSearchOpen}
              onSubmit={(e) => {
                e.preventDefault();
                submitQuickSearch();
              }}
              className={`absolute top-1/2 right-[3.25rem] w-[220px] flex items-center overflow-hidden -translate-y-1/2 transition-[transform,opacity] duration-slow motion-reduce:transition-none ${
                quickSearchOpen
                  ? "translate-x-0 opacity-100 pointer-events-auto ease-enter"
                  : "translate-x-2 opacity-0 pointer-events-none ease-exit"
              }`}
            >
              <input
                ref={quickInputRef}
                type="search"
                name="q"
                enterKeyHint="search"
                aria-label="活動を検索"
                placeholder="検索"
                value={quickKeyword}
                onChange={(e) => setQuickKeyword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") closeQuickSearch();
                }}
                className="w-[190px] shrink-0 text-sm text-[#092040] placeholder-[#092040]/50 bg-transparent border-0 border-b-2 border-[#092040] py-1"
              />
              <button
                type="button"
                aria-label="検索を閉じる"
                onClick={closeQuickSearch}
                className="shrink-0 w-11 h-11 flex items-center justify-center text-[#092040]/60 hover:text-[#092040] transition-colors duration-fast text-lg leading-none"
              >
                ×
              </button>
            </form>
            <button
              ref={quickToggleRef}
              type="button"
              aria-label={quickSearchOpen ? "検索を閉じる" : "検索を開く"}
              aria-expanded={quickSearchOpen}
              aria-controls={QUICK_SEARCH_ID}
              onClick={() => (quickSearchOpen ? closeQuickSearch() : setQuickSearchOpen(true))}
              className="w-11 h-11 flex items-center justify-center rounded-full bg-[#FCBC2A] border-2 border-[#092040] shadow-[0_3px_0_#092040] shrink-0 transition-transform duration-base ease-spring hover:scale-105 active:scale-95 motion-reduce:transition-none motion-reduce:transform-none"
            >
              <SearchIcon />
            </button>
          </div>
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
              src="/Logo.svg"
              alt="BEE log"
              width={120}
              height={48}
              className={`w-auto h-[10vw] origin-center transition-transform duration-slow ease-enter motion-reduce:transition-none ${scrolled ? "scale-[0.95]" : "scale-100"}`}
            />
          </Link>
          <div className="flex-1 flex justify-end">
            {/* 見た目は 40px の円のまま、タップ領域だけ 44px に広げる（負マージンで位置は従来どおり） */}
            <button
              ref={hamburgerRef}
              type="button"
              onClick={toggleMenu}
              aria-label={menuOpen ? "メニューを閉じる" : "メニューを開く"}
              aria-expanded={menuOpen}
              aria-controls={MOBILE_MENU_ID}
              className="relative z-[60] w-11 h-11 -m-0.5 flex flex-col items-center justify-center gap-[5px]"
            >
              <span
                aria-hidden="true"
                className={`absolute inset-0.5 rounded-full bg-[#092040] transition-[opacity,transform] duration-base motion-reduce:transition-none ${
                  menuOpen ? "opacity-100 scale-100 ease-enter" : "opacity-0 scale-75 ease-exit"
                }`}
              />
              <span className={`relative block w-[22px] h-[2px] transition-[transform,background-color] duration-base ease-spring motion-reduce:transition-none ${menuOpen ? "bg-[#FFFFF0] translate-y-[7px] rotate-45" : "bg-[#092040]"}`} />
              <span className={`relative block w-[22px] h-[2px] transition-[transform,background-color] duration-base ease-spring motion-reduce:transition-none ${menuOpen ? "bg-[#FFFFF0] -rotate-45" : "bg-[#092040]"}`} />
              <span className={`relative block w-[22px] h-[2px] transition-[transform,background-color,opacity] duration-base ease-spring motion-reduce:transition-none ${menuOpen ? "bg-[#FFFFF0] -translate-y-[7px] rotate-45 opacity-0" : "bg-[#092040]"}`} />
            </button>
          </div>
        </nav>
      </div>

      {/* モバイル フルスクリーンメニュー: ハンバーガー起点のサークル展開（動きは globals.css の .mobile-menu） */}
      <div
        ref={menuRef}
        id={MOBILE_MENU_ID}
        data-state={menuOpen ? "open" : "closed"}
        inert={!menuOpen}
        className="mobile-menu md:hidden fixed inset-0 z-40 bg-[#FCBC2A]"
      >
        <nav aria-label="メニュー" className="h-full flex items-center justify-center">
          <ul className="flex flex-col items-center gap-10">
            {NAV_LINKS.map(({ href, label }, i) => (
              <li key={href} className="mobile-menu-item" style={{ "--i": i } as CSSProperties}>
                <Link
                  href={href}
                  aria-current={activePath === href ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className="mobile-menu-link block text-[28px] font-black text-[#092040] px-6 py-2 rounded-full border-[2.5px] border-transparent aria-[current=page]:border-[#092040]"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
}
