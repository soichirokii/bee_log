"use client";

import { useEffect, useState } from "react";

// 「視差効果を減らす」設定を見て、変わったら追従する。初回描画（サーバー）では false
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

// イベントの中など、その場で一度だけ調べたいとき用
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// globals.css の時間トークン（--dur-fast など）を ms で読む。JS のタイマーを CSS の動きとそろえるとき用
export function readDurationToken(name: "--dur-fast" | "--dur-base" | "--dur-slow" | "--dur-reveal"): number {
  if (typeof window === "undefined") return 0;
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
}
