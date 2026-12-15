import LoadingIndicator from "@/app/components/LoadingIndicator";

// 読み込み中の画面は /admin（毎回サーバーで組み立てる）だけに置く。
// 静的なページを loading で包むと、React 19 が本文を末尾へ回して JS で差し替えるため、
// JS なしでは本文が出ず、LCP も遅れる。記事ページ（/posts/[slug]）も、
// notFound() で本物の 404 を返すために loading の外に置いている（PR #18）。

export default function Loading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="fixed inset-0 z-[999] flex items-center justify-center bg-[#FFFFF0]"
    >
      <LoadingIndicator />
    </div>
  );
}
