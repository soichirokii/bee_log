"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";

const subscribeNothing = () => () => {};
// サーバーの HTML を引き継ぐ描画（hydration）では false、そのあと新しく作られたときは true
const useIsClientMount = () => useSyncExternalStore(subscribeNothing, () => true, () => false);

// カード一覧（ul）の直下に置く li。グリッドアイテムを兼ねる。
// HTML に入っているカードは見える状態で出す（JS が動く前の最初の描画で一覧を空にしない）。JS が動いたら、
// 画面外のカードだけを動かさずに隠し、画面に入ったら出す。絞り込みやページ送りで作り直したカードは透明から出す
export default function FadeInCard({ children, index = 0 }: { children: React.ReactNode; index?: number }) {
  const ref = useRef<HTMLLIElement>(null);
  const isClientMount = useIsClientMount();
  // 最初の値だけ使う（hydration のあとで isClientMount が true に変わっても、見えているカードは隠さない）
  const [visible, setVisible] = useState(() => !isClientMount);
  const [instant, setInstant] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInstant(false);
          setVisible(true);
          obs.disconnect();
        } else {
          // 画面外なので見た目は変わらない。消える動きを出さないよう、遷移なしで隠す
          setInstant(true);
          setVisible(false);
        }
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    // 動きは globals.css の .fade-in-card（--i で少しずつ遅らせる）
    <li
      ref={ref}
      className="fade-in-card"
      data-visible={visible ? "" : undefined}
      data-instant={instant ? "" : undefined}
      style={{ "--i": index } as CSSProperties}
    >
      {children}
    </li>
  );
}
