import { useEffect, useRef } from "react";

// ブラウザの CloseWatcher（Chrome 系にある。TypeScript の型にはまだ無いので、使う分だけ書く）
type CloseWatcherLike = { onclose: ((event: Event) => void) | null; destroy: () => void };
type CloseWatcherConstructor = new () => CloseWatcherLike;

/**
 * 開いているあいだ「閉じる要求」で onClose を呼ぶ。全画面メニュー・検索画面・PC の検索欄で共通。
 * - CloseWatcher がある環境（Android の Chrome など）では、Esc に加えて端末の「戻る」ボタン・戻るジェスチャーでも閉じる。
 *   ページは戻らず、履歴も増やさない（pushState で戻るを横取りすると、リンクで移ったあとに空の履歴が残るため使わない）
 * - ない環境（iPhone の Safari など）では Esc だけを拾う。iPhone の端からのスワイプはページを戻す操作なのでそのままにする
 * open が true になったとき（ボタンを押した直後）に作るので、ブラウザが「ユーザーの操作で開いた」と扱える。
 */
export function useCloseRequest(open: boolean, onClose: () => void) {
  // 開いているあいだに onClose が作り直されても、閉じる要求の受け口は作り直さない
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const Watcher = (window as Window & { CloseWatcher?: CloseWatcherConstructor }).CloseWatcher;
    if (Watcher) {
      const watcher = new Watcher();
      watcher.onclose = () => onCloseRef.current();
      return () => watcher.destroy();
    }
    const onKeyDown = (event: KeyboardEvent) => {
      // 日本語入力の変換中の Esc は変換の取り消しなので、閉じない
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented) return;
      event.preventDefault();
      onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);
}
