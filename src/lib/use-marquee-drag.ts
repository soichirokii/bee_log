import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { prefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

// CSS アニメーションで流れる列を、指・マウスでつかんで左右に動かせるようにする。
// 位置は CSS アニメーションの再生位置（currentTime）をずらして変える。別の transform を持たないので、
// 離したところからそのまま流れ続け、つなぎ目の回り込みもアニメーションに任せられる。
// 止める・流すは data-held（CSS の animation-play-state）で切り替える。
// animation.pause() / play() を使うと、以後ホバーや画面外で止める CSS が効かなくなる。
const DRAG_THRESHOLD = 6; // これ以上横に動いたらタップではなくドラッグとみなす（px）
const GLIDE_TIME = 325; // 離したあとの勢いが弱まる速さ（時定数、ms）
const GLIDE_END = 0.04; // 流れる速さとの差がこれを切ったら、通常の流れに戻す（px/ms）
const STILL_TIME = 80; // 離す前にこれだけ止まっていたら、勢いをつけない（ms）
const MAX_SPEED = 3; // 勢いの上限（px/ms）

type Drag = { pointerId: number; startX: number; lastX: number; lastTime: number; speed: number; moved: boolean };

export function useMarqueeDrag<T extends HTMLElement>(direction: "left" | "right") {
  const ref = useRef<T>(null);
  const drag = useRef<Drag | null>(null);
  const frame = useRef(0);
  const dragged = useRef(false);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // 1px あたりの再生時間。右へ動かすと、左へ流れる列は巻き戻り、右へ流れる列は先へ進む
  const measure = useCallback(() => {
    const row = ref.current;
    const animation = row?.getAnimations()[0];
    const duration = Number(animation?.effect?.getComputedTiming().duration);
    if (!row || !animation || !duration) return null;
    const msPerPx = (duration / (row.offsetWidth / 2)) * (direction === "left" ? -1 : 1);
    return { animation, duration, msPerPx };
  }, [direction]);

  const moveBy = useCallback((dx: number) => {
    const m = measure();
    if (!m) return;
    const time = Number(m.animation.currentTime ?? 0) + dx * m.msPerPx;
    m.animation.currentTime = ((time % m.duration) + m.duration) % m.duration;
  }, [measure]);

  const release = useCallback(() => {
    if (ref.current) delete ref.current.dataset.held;
  }, []);

  // 離したときの速さから、いつもの流れる速さ（マウスは乗っている間止まるので 0）へなめらかに戻す
  const glide = useCallback((speed: number, isMouse: boolean) => {
    const m = measure();
    if (!m) return release();
    const cruise = isMouse ? 0 : 1 / m.msPerPx;
    let extra = speed - cruise;
    let last = performance.now();
    const step = (now: number) => {
      const elapsed = Math.max(0, now - last);
      last = now;
      extra *= Math.exp(-elapsed / GLIDE_TIME);
      if (Math.abs(extra) < GLIDE_END) return release();
      moveBy((cruise + extra) * elapsed);
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [measure, moveBy, release]);

  const onPointerDown = useCallback((event: PointerEvent<T>) => {
    if (drag.current || event.button !== 0) return;
    cancelAnimationFrame(frame.current);
    // 滑っている列を押して止めただけのときも、ポスターは開かない
    dragged.current = event.currentTarget.dataset.held !== undefined;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      speed: 0,
      moved: false,
    };
    event.currentTarget.dataset.held = "true";
  }, []);

  const onPointerMove = useCallback((event: PointerEvent<T>) => {
    const d = drag.current;
    if (!d || d.pointerId !== event.pointerId) return;
    if (!d.moved) {
      if (Math.abs(event.clientX - d.startX) < DRAG_THRESHOLD) return;
      d.moved = true;
      dragged.current = true;
      event.currentTarget.dataset.held = "dragging";
      event.currentTarget.setPointerCapture(event.pointerId);
      // 速く動かしても空白が続かないように、残りのポスターもここで読み込む
      event.currentTarget.querySelectorAll("img").forEach((img) => { img.loading = "eager"; });
    }
    const dx = event.clientX - d.lastX;
    const elapsed = event.timeStamp - d.lastTime;
    if (elapsed > 0) d.speed = d.speed * 0.4 + (dx / elapsed) * 0.6;
    d.lastX = event.clientX;
    d.lastTime = event.timeStamp;
    moveBy(dx);
  }, [moveBy]);

  // pointercancel は縦スクロールに切り替わったときなど
  const onPointerEnd = useCallback((event: PointerEvent<T>) => {
    const d = drag.current;
    if (!d || d.pointerId !== event.pointerId) return;
    drag.current = null;
    if (!d.moved || event.type === "pointercancel" || prefersReducedMotion()) return release();
    event.currentTarget.dataset.held = "true";
    const speed = event.timeStamp - d.lastTime > STILL_TIME ? 0 : d.speed;
    glide(Math.max(-MAX_SPEED, Math.min(MAX_SPEED, speed)), event.pointerType === "mouse");
  }, [glide, release]);

  // ドラッグで離した場所のポスターを開かない
  const onClickCapture = useCallback((event: MouseEvent<T>) => {
    if (!dragged.current) return;
    dragged.current = false;
    event.preventDefault();
    event.stopPropagation();
  }, []);

  return {
    ref,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onClickCapture,
    },
  };
}
