"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getDeadlineStatus,
  isSameDeadlineStatus,
  nextDeadlineStatusChangeAt,
  toStableDeadlineStatus,
  type DeadlineStatus,
} from "@/lib/deadline";

// タイマーが予定よりわずかに早く動いても、判定が変わる時刻をまたげるようにする余白
const TIMER_MARGIN_MS = 250;

/**
 * 締切の状態を、ブラウザの現在時刻で判定し直す。
 * 記事詳細はISRで最大30分前のHTMLが返ることがあるので、表示した時点・ページを開いたまま締切を迎えた時点・
 * タブに戻ってきた時点で判定し直し、締切を過ぎていれば「締切済み」にする。
 *
 * initialStatus はサーバーで判定した状態。渡さないときは描画時に判定する。
 * 初回の描画は、そこから「あと○日」「本日締切」を除いた形（toStableDeadlineStatus）にする。
 * サーバーのHTMLが日付だけで変わらないようにするため（ISR の書き直しを毎日起こさない）。
 * サーバーとブラウザで同じ形になるのでハイドレーションもずれない。バッジは描画の直後に現在時刻で判定し直して出す。
 * refresh は、クリック時の判定で締切を過ぎていたときなどに、すぐ判定し直すための関数。
 *
 * 既知の制約：JavaScript が無効なとき（と、読み込みが終わるまでの一瞬）は判定し直せないので、
 * サーバーで作ったHTML（記事詳細は最大30分前）の状態のまま応募リンクが残ることがある。
 * 締切ブロックには時刻付きで締切を出しているので、過ぎていることは読める。
 * サーバー側だけで確実に止めるなら、応募リンクを転送ルート（例 /apply/[slug]）にして転送時に判定する方法があるが、
 * 主催者サイトへの直接リンクでなくなるため入れていない（2026年11月）。
 */
export function useDeadlineStatus(
  deadline: string | null,
  initialStatus?: DeadlineStatus,
): { status: DeadlineStatus; refresh: () => void } {
  const [status, setStatus] = useState<DeadlineStatus>(() =>
    toStableDeadlineStatus(initialStatus ?? getDeadlineStatus(deadline)),
  );

  const refresh = useCallback(() => {
    const next = getDeadlineStatus(deadline);
    setStatus((prev) => (isSameDeadlineStatus(prev, next) ? prev : next));
  }, [deadline]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      refresh();
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      const now = Date.now();
      const changeAt = nextDeadlineStatusChangeAt(deadline, now);
      // 次に変わるのは長くても翌日0:00（JST）なので、setTimeout の上限（約24.8日）には届かない
      if (changeAt !== null) timer = setTimeout(update, changeAt - now + TIMER_MARGIN_MS);
    };
    // スリープ明けやタブの切り替えでタイマーが遅れることがあるので、戻ってきたときにも判定し直す
    const onVisible = () => {
      if (document.visibilityState === "visible") update();
    };
    update();
    document.addEventListener("visibilitychange", onVisible);
    // 戻るボタンでキャッシュから表示されたとき（bfcache）
    window.addEventListener("pageshow", update);
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", update);
    };
  }, [deadline, refresh]);

  return { status, refresh };
}
