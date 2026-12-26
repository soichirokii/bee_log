// 全画面のメニュー・検索画面を開いているあいだの作法。背景の inert 化は inert-others.ts、閉じる操作は use-close-request.ts

/** 背景をスクロールさせない（動きは globals.css の body.menu-open）。消えたスクロールバーの幅は CSS 変数で補う。戻り値で元に戻す */
export function lockPageScroll(): () => void {
  const root = document.documentElement;
  root.style.setProperty("--scrollbar-comp", `${window.innerWidth - root.clientWidth}px`);
  document.body.classList.add("menu-open");
  return () => document.body.classList.remove("menu-open");
}

/** Tab を items の中で循環させる（inert 未対応ブラウザと、ブラウザの枠へ抜ける動きへの備え）。items は並び順で渡す */
export function trapTab(event: KeyboardEvent, items: HTMLElement[]): void {
  if (event.key !== "Tab" || items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  const isOutside = !items.some((item) => item === active);
  if (event.shiftKey && (active === first || isOutside)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || isOutside)) {
    event.preventDefault();
    first.focus();
  }
}
