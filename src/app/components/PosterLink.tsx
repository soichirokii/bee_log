"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { inertOthers } from "@/lib/inert-others";
import { GLASS_BUTTON_CLASS } from "./GlassButton";
import CloseButton from "./CloseButton";

export default function PosterLink({ src, title }: { src: string; title: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [open, setOpen] = useState(false);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    flushSync(() => setOpen(false));
    linkRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!open || !dialogRef.current) return;
    const dialog = dialogRef.current;
    document.documentElement.style.setProperty("--scrollbar-comp", `${window.innerWidth - document.documentElement.clientWidth}px`);
    document.body.classList.add("menu-open");
    const restore = inertOthers([dialog]);
    const button = dialog.querySelector<HTMLButtonElement>("button");
    closeRef.current = button;
    const focusFrame = requestAnimationFrame(() => button?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); close(); }
      if (event.key === "Tab") { event.preventDefault(); closeRef.current?.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => { cancelAnimationFrame(focusFrame); restore(); document.body.classList.remove("menu-open"); document.removeEventListener("keydown", onKeyDown); };
  }, [open, close]);
  return <>
    <a ref={linkRef} href={src} target="_blank" rel="noopener noreferrer"
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        flushSync(() => setOpen(true));
        dialogRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }} className={`${GLASS_BUTTON_CLASS} absolute bottom-3 right-3 min-h-11 px-4 py-2 text-sm font-bold`}>ポスター全体を見る</a>
    {mounted && createPortal(<div ref={dialogRef} aria-hidden={!open} inert={!open} role="dialog" aria-modal="true" aria-label={`${title}のポスター`}
      onTransitionEnd={(event) => {
        if (open && event.target === event.currentTarget && event.propertyName === "opacity") closeRef.current?.focus();
      }} className={`mobile-search-overlay fixed inset-0 z-[100] flex items-center justify-center bg-navy p-5 pt-20 ${open ? "mobile-search-overlay--open" : ""}`}>
      <CloseButton label="ポスターを閉じる" onClick={close} tone="cream" className="absolute right-5 top-5" />
      {/* 元画像は寸法が不定なので、画面内に全体を収める標準の画像要素を使う。 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={title} className="max-h-full max-w-full object-contain" />
    </div>, document.body)}
  </>;
}
