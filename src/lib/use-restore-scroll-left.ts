import { useLayoutEffect, type RefObject } from "react";

// 横に流れる列の位置を、ブラウザの「戻る」「進む」で戻ってきたときだけ元に戻す。
// 縦の位置はブラウザが戻すが、Next.js は戻ったときに列を作り直すため、横の位置は先頭に戻ってしまう
// （トップで列を送ってからカードを開き、戻ると押したカードが見えない）。
// リンクで新しく開いたときは、縦と同じく先頭から見せる。

const STORAGE_PREFIX = "beelog:row-scroll:";
// 「戻る」のあと、この時間内に作られた列だけを戻った先の列とみなす
const TRAVERSAL_WINDOW_MS = 1500;

let traversedAt = -Infinity;
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    traversedAt = performance.now();
  });
}

function arrivedByTraversal(): boolean {
  if (performance.now() - traversedAt < TRAVERSAL_WINDOW_MS) return true;
  // 別のサイトから戻ってきてページごと読み込み直したとき（このときは popstate が来ない）
  const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return entry?.type === "back_forward" && performance.now() < TRAVERSAL_WINDOW_MS * 4;
}

function read(key: string): Record<string, number> {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(key) ?? "{}");
    return saved && typeof saved === "object" ? (saved as Record<string, number>) : {};
  } catch {
    // ストレージが使えない環境では戻さないだけ
    return {};
  }
}

/** 横スクロールの箱（ref）の位置を、ページと id ごとに覚えて、戻ってきたときに戻す */
export function useRestoreScrollLeft(ref: RefObject<HTMLElement | null>, id: string) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const key = STORAGE_PREFIX + location.pathname;
    const saved = read(key)[id];
    // 描画前に位置を決めるので、先頭が一瞬見えてから動くことはない
    if (arrivedByTraversal() && typeof saved === "number") element.scrollLeft = saved;

    let timer = 0;
    const save = () => {
      try {
        sessionStorage.setItem(key, JSON.stringify({ ...read(key), [id]: Math.round(element.scrollLeft) }));
      } catch {}
    };
    // スクロールが止まってから1回だけ書く
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(save, 150);
    };
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      // 止まる前にカードを押して離れたときも、その位置を残す
      if (timer) {
        window.clearTimeout(timer);
        save();
      }
      element.removeEventListener("scroll", onScroll);
    };
  }, [ref, id]);
}
