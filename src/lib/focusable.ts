// フォーカスできる要素の見分け方。メニュー・検索画面のフォーカスの閉じ込めと、
// LINE 案内を閉じたあとの戻り先探しで共有する
export const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** 今その場でフォーカスを受け取れるか（ページにあり、表示されていて、inert の中でない） */
export function canFocus(el: Element | null): el is HTMLElement {
  return el instanceof HTMLElement && el.isConnected && !el.closest("[inert]") && el.getClientRects().length > 0;
}

/** root の中で、今フォーカスを受け取れる要素を並び順に返す */
export function focusablesIn(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(canFocus);
}

/** ページの並びで el より前にあり、フォーカスを受け取れる最後の要素（Shift+Tab で行く先） */
export function focusableBefore(el: Element): HTMLElement | null {
  const before = focusablesIn(document).filter(
    (candidate) => !el.contains(candidate) && (el.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_PRECEDING) !== 0,
  );
  return before[before.length - 1] ?? null;
}
