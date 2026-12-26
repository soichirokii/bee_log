import Link from "next/link";
import type { CSSProperties, RefObject } from "react";
import { NAV_LINKS } from "@/lib/site-links";

const MOBILE_MENU_ID = "mobile-menu";

type HamburgerProps = { open: boolean; onToggle: () => void; buttonRef: RefObject<HTMLButtonElement | null> };

// 見た目は 40px の円のまま、タップ領域だけ 44px に広げる（負マージンで位置は従来どおり）
export function HamburgerButton({ open, onToggle, buttonRef }: HamburgerProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onToggle}
      aria-label={open ? "メニューを閉じる" : "メニューを開く"}
      aria-expanded={open}
      aria-controls={MOBILE_MENU_ID}
      className="relative z-[60] w-11 h-11 -m-0.5 flex flex-col items-center justify-center gap-[5px]"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-0.5 rounded-full bg-[#092040] transition-[opacity,transform] duration-base motion-reduce:transition-none ${
          open ? "opacity-100 scale-100 ease-enter" : "opacity-0 scale-75 ease-exit"
        }`}
      />
      <span className={`relative block w-[22px] h-[2px] transition-[transform,background-color] duration-base ease-spring motion-reduce:transition-none ${open ? "bg-[#FFFFF0] translate-y-[7px] rotate-45" : "bg-[#092040]"}`} />
      <span className={`relative block w-[22px] h-[2px] transition-[transform,background-color] duration-base ease-spring motion-reduce:transition-none ${open ? "bg-[#FFFFF0] -rotate-45" : "bg-[#092040]"}`} />
      <span className={`relative block w-[22px] h-[2px] transition-[transform,background-color,opacity] duration-base ease-spring motion-reduce:transition-none ${open ? "bg-[#FFFFF0] -translate-y-[7px] rotate-45 opacity-0" : "bg-[#092040]"}`} />
    </button>
  );
}

type MenuProps = { open: boolean; onClose: () => void; menuRef: RefObject<HTMLDivElement | null>; activePath: string };

// モバイル フルスクリーンメニュー: ハンバーガー起点のサークル展開（動きは globals.css の .mobile-menu）
export function MobileMenu({ open, onClose, menuRef, activePath }: MenuProps) {
  return (
    <div
      ref={menuRef}
      id={MOBILE_MENU_ID}
      data-state={open ? "open" : "closed"}
      inert={!open}
      className="mobile-menu md:hidden fixed inset-0 z-40 bg-[#FCBC2A]"
    >
      <nav aria-label="メニュー" className="h-full flex items-center justify-center">
        <ul className="flex flex-col items-center gap-10">
          {NAV_LINKS.map(({ href, label }, i) => (
            <li key={href} className="mobile-menu-item" style={{ "--i": i } as CSSProperties}>
              <Link
                href={href}
                aria-current={activePath === href ? "page" : undefined}
                onClick={onClose}
                className="mobile-menu-link block text-[28px] font-black text-[#092040] px-6 py-2 rounded-full border-[2.5px] border-transparent aria-[current=page]:border-[#092040]"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
