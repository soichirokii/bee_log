"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { usePathname } from "next/navigation";
import { FOCUSABLE } from "@/lib/focusable";
import { inertOthers } from "@/lib/inert-others";
import { useCloseRequest } from "@/lib/use-close-request";

// スマホの全画面メニューの開閉。wrapRef（ナビ全体）は、メニューを開いている間も操作できるように残す
export function useMobileMenu(wrapRef: RefObject<HTMLDivElement | null>, mobileNavRef: RefObject<HTMLElement | null>) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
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

  // ページを移ったら閉じる
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // PC 幅に広げたらモバイルメニューは閉じる（見えないままスクロールだけ固まるのを防ぐ）
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => {
      if (mq.matches) setMenuOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // メニューを開いている間: 背景スクロールのロック、背景の inert 化、フォーカス管理（閉じる要求は useCloseRequest）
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
  }, [menuOpen, wrapRef, mobileNavRef]);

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

  // Esc・端末の戻るボタンで閉じる。閉じたあと開いたボタンへフォーカスを戻す（リンクで移ったときは移った先のまま）
  useCloseRequest(menuOpen, () => {
    setMenuOpen(false);
    hamburgerRef.current?.focus({ preventScroll: true });
  });

  return { menuOpen, toggleMenu, closeMenu: () => setMenuOpen(false), hamburgerRef, menuRef };
}
