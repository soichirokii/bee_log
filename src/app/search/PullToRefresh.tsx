"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

// この距離（px）まで引いて離すと、一覧を取り直す
const THRESHOLD = 70;
const REFRESHING_MS = 1200;

// スマホで一覧の先頭を下に引くと取り直す。引いている間の状態はここだけで持ち、一覧は描き直さない
export default function PullToRefresh() {
  const router = useRouter();
  const reducedMotion = usePrefersReducedMotion();
  const startYRef = useRef<number | null>(null);
  const distanceRef = useRef(0);
  const [distance, setDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reset = () => {
      startYRef.current = null;
      distanceRef.current = 0;
      setDistance(0);
    };
    const onStart = (e: TouchEvent) => {
      if (window.scrollY === 0) startYRef.current = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (startYRef.current === null) return;
      const moved = e.touches[0].clientY - startYRef.current;
      if (moved > 0 && window.scrollY === 0) {
        distanceRef.current = Math.min(moved * 0.4, THRESHOLD + 20);
        setDistance(distanceRef.current);
      }
    };
    const onEnd = () => {
      const pulled = distanceRef.current >= THRESHOLD;
      reset();
      if (!pulled) return;
      setRefreshing(true);
      router.refresh();
      clearTimeout(timer);
      timer = setTimeout(() => setRefreshing(false), REFRESHING_MS);
    };
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    // ブラウザがスクロールを引き取ると touchend が来ないので、ここで戻す（印が画面に残らないように）
    window.addEventListener("touchcancel", reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", reset);
    };
  }, [router]);

  const progress = Math.min(distance / THRESHOLD, 1);
  return (
    <>
      {distance > 0 && (
        <div aria-hidden="true" className="md:hidden fixed top-0 left-0 right-0 z-50 flex justify-center items-end pointer-events-none" style={{ height: `${distance}px` }}>
          {/* 指の動きにそのまま合わせる（動きを減らす設定では回さない） */}
          <span className="text-2xl mb-1" style={{ transform: `${reducedMotion ? "" : `rotate(${progress * 360}deg) `}scale(${progress})` }}>🐝</span>
        </div>
      )}
      {refreshing && (
        <div aria-hidden="true" className="md:hidden fixed top-0 left-0 right-0 z-50 flex justify-center items-center h-12 pointer-events-none">
          <span className="text-2xl animate-bounce motion-reduce:animate-none">🐝</span>
        </div>
      )}
    </>
  );
}
