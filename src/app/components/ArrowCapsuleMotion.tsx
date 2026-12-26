"use client";

import { useEffect } from "react";
import { prefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

// 矢印カプセルの入れ替わり（矢印が進む向きへ抜けて、反対側から次が入る）。
//   - マウスが乗っている間は、ひと休みを挟みながらずっと繰り返す。離れたら、再生中の1回を最後まで見せて止まる
//   - キーボードのフォーカスでは、入るときと出るときに1回ずつだけ再生する（フォーカスは長く残るので繰り返さない）
// CSS の transition / animation だと、途中で hover を外したときに逆向きへ戻る・途中で切れる。ここでは
// 1回分を必ず最後まで再生し、終わってから最新の状態を見て次を決めることで、素早く出入りしても
// 矢印が止まる・2つ重なって止まる・消えたままになる、を起こさない。
// ページ全体で1つだけ置き、親の a / button へのイベントをまとめて拾う（部品ごとの hooks は不要）。

const HOST_SELECTOR = "a, button";
const CAPSULE_SELECTOR = ".arrow-capsule";

type HostState = {
  // マウスが乗っているか
  hover: boolean;
  // キーボードのフォーカスが乗っているか
  focus: boolean;
  // 最後に再生したのが「乗った」側か
  shown: boolean;
  running: boolean;
  // 繰り返しの合間のひと休みを、いますぐ終わらせる（休んでいないときは undefined）
  endRest?: () => void;
};

const states = new WeakMap<Element, HostState>();

function getState(host: Element): HostState {
  let state = states.get(host);
  if (!state) {
    state = { hover: false, focus: false, shown: false, running: false };
    states.set(host, state);
  }
  return state;
}

function readTokens() {
  const style = getComputedStyle(document.documentElement);
  return {
    duration: parseFloat(style.getPropertyValue("--dur-base")) || 280,
    // 繰り返しの2回目から先は、1回をゆっくり流す
    repeatDuration: parseFloat(style.getPropertyValue("--dur-slow")) || 450,
    // 繰り返すときに、矢印が中央で止まって見える時間（--dur-slow の2倍）
    rest: (parseFloat(style.getPropertyValue("--dur-slow")) || 450) * 2,
    easing: style.getPropertyValue("--ease-enter").trim() || "ease-out",
  };
}

// 動きを減らす設定・無効のボタンでは入れ替えない
function canAnimate(host: Element): boolean {
  if (host.matches(":disabled, [aria-disabled='true']")) return false;
  return !prefersReducedMotion();
}

// 1回分の入れ替わりを再生し、終わったら Promise を解決する
function playPass(capsule: HTMLElement, repeat: boolean): Promise<void> {
  const current = capsule.querySelector<HTMLElement>('[data-role="current"]');
  const next = capsule.querySelector<HTMLElement>('[data-role="next"]');
  if (!current || !next) return Promise.resolve();

  const width = capsule.clientWidth;
  const height = capsule.clientHeight;
  const icon = current.firstElementChild?.getBoundingClientRect().width ?? 16;
  const diagonal = capsule.dataset.direction !== "right";
  // カプセルの外まで完全に出る距離（端から少し余分に）
  const dx = diagonal ? height / 2 + icon / 2 + 2 : width / 2 + icon / 2 + 2;
  const dy = diagonal ? -dx : 0;
  const tokens = readTokens();
  const duration = repeat ? tokens.repeatDuration : tokens.duration;
  const easing = tokens.easing;
  const options: KeyframeAnimationOptions = { duration, easing, fill: "none" };

  // fill: none なので、終わった瞬間に current は中央へ、next は待機位置へ戻る。
  // 2つは同じ矢印なので、入れ替わったことは見た目に出ない
  const out = current.animate(
    [{ transform: "translate(0, 0)" }, { transform: `translate(${dx}px, ${dy}px)` }],
    options,
  );
  const inn = next.animate(
    [{ transform: `translate(${-dx}px, ${-dy}px)` }, { transform: "translate(0, 0)" }],
    options,
  );
  return Promise.all([out.finished, inn.finished]).then(
    () => undefined,
    () => undefined,
  );
}

// 繰り返しの合間のひと休み。マウスが出入りしたら endRest で切り上げる
function rest(state: HostState, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      state.endRest = undefined;
      resolve();
    };
    const timer = window.setTimeout(done, ms);
    state.endRest = done;
  });
}

function sync(host: Element) {
  const state = getState(host);
  if (state.running) return;
  // スクロールなどで、pointerout が来ないままマウスの下から外れたとき
  if (state.hover && !host.matches(":hover")) state.hover = false;
  const active = state.hover || state.focus;
  const capsule = host.querySelector<HTMLElement>(CAPSULE_SELECTOR);
  // ページ遷移で消えたボタン・動かさない条件のときは、状態だけ合わせて止まる
  if (!capsule || !capsule.isConnected || !canAnimate(host)) {
    state.shown = active;
    return;
  }
  const loop = state.hover;
  if (!loop && active === state.shown) return;
  // 乗った瞬間の1回は速く応え、乗ったまま続く2回目からゆっくりにする
  const repeat = loop && state.shown;
  state.shown = loop || active;
  state.running = true;
  void playPass(capsule, repeat)
    .then(() => (loop && state.hover ? rest(state, readTokens().rest) : undefined))
    .then(() => {
      state.running = false;
      // 繰り返しはマウスが離れたらそのまま止まる（出るときの1回は足さない）
      if (loop) state.shown = state.hover || state.focus;
      sync(host);
    });
}

export default function ArrowCapsuleMotion() {
  useEffect(() => {
    const canHover = window.matchMedia("(hover: hover)");

    const hostOf = (target: EventTarget | null): Element | null => {
      if (!(target instanceof Element)) return null;
      const host = target.closest(HOST_SELECTOR);
      return host && host.querySelector(CAPSULE_SELECTOR) ? host : null;
    };

    const set = (host: Element, change: Partial<Pick<HostState, "hover" | "focus">>) => {
      const state = getState(host);
      Object.assign(state, change);
      // ひと休み中に出入りしたら待たせない（入り直しはすぐ動き、離れたらすぐ止まる）
      if (change.hover !== undefined) state.endRest?.();
      sync(host);
    };

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !canHover.matches) return;
      const host = hostOf(e.target);
      if (!host || (e.relatedTarget instanceof Node && host.contains(e.relatedTarget))) return;
      set(host, { hover: true });
    };
    const onPointerOut = (e: PointerEvent) => {
      const host = hostOf(e.target);
      if (!host || (e.relatedTarget instanceof Node && host.contains(e.relatedTarget))) return;
      set(host, { hover: false });
    };
    const onFocusIn = (e: FocusEvent) => {
      const host = hostOf(e.target);
      if (host && host === e.target && host.matches(":focus-visible")) set(host, { focus: true });
    };
    const onFocusOut = (e: FocusEvent) => {
      const host = hostOf(e.target);
      if (host && host === e.target) set(host, { focus: false });
    };

    document.addEventListener("pointerover", onPointerOver);
    document.addEventListener("pointerout", onPointerOut);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("pointerout", onPointerOut);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return null;
}
