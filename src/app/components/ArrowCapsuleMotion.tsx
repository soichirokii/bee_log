"use client";

import { useEffect } from "react";

// 矢印カプセルの入れ替わり（hover / キーボードのフォーカスで、矢印が進む向きへ抜けて反対側から次が入る）。
// CSS の transition だと、途中で hover を外したときに逆向きへ戻ってしまう。ここでは
//   - 入るときも出るときも、毎回「進む向きへ抜けて、反対側から入る」を最後まで再生する
//   - 再生中に状態が変わったら、終わってから最新の状態に合わせてもう1回だけ再生する
// ことで、素早く出入りしても矢印が止まる・2つ重なって止まる・消えたままになる、を起こさない。
// ページ全体で1つだけ置き、親の a / button へのイベントをまとめて拾う（部品ごとの hooks は不要）。

const HOST_SELECTOR = "a, button";
const CAPSULE_SELECTOR = ".arrow-capsule";

type HostState = {
  // いまポインタかフォーカスが乗っているか
  active: boolean;
  // 最後に再生したのが「乗った」側か
  shown: boolean;
  running: boolean;
};

const states = new WeakMap<Element, HostState>();

function getState(host: Element): HostState {
  let state = states.get(host);
  if (!state) {
    state = { active: false, shown: false, running: false };
    states.set(host, state);
  }
  return state;
}

function readTokens() {
  const style = getComputedStyle(document.documentElement);
  return {
    duration: parseFloat(style.getPropertyValue("--dur-base")) || 280,
    easing: style.getPropertyValue("--ease-enter").trim() || "ease-out",
  };
}

function isDisabled(host: Element): boolean {
  return host.matches(":disabled, [aria-disabled='true']");
}

// 1回分の入れ替わりを再生し、終わったら Promise を解決する
function playPass(capsule: HTMLElement): Promise<void> {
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
  const { duration, easing } = readTokens();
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

function sync(host: Element) {
  const state = getState(host);
  if (state.running || state.active === state.shown) return;
  const capsule = host.querySelector<HTMLElement>(CAPSULE_SELECTOR);
  if (!capsule || !capsule.isConnected) {
    state.shown = state.active;
    return;
  }
  state.shown = state.active;
  state.running = true;
  void playPass(capsule).then(() => {
    state.running = false;
    sync(host);
  });
}

export default function ArrowCapsuleMotion() {
  useEffect(() => {
    const canHover = window.matchMedia("(hover: hover)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    const hostOf = (target: EventTarget | null): Element | null => {
      if (!(target instanceof Element)) return null;
      const host = target.closest(HOST_SELECTOR);
      return host && host.querySelector(CAPSULE_SELECTOR) ? host : null;
    };

    const set = (host: Element, active: boolean) => {
      const state = getState(host);
      state.active = active;
      // 動きを減らす設定・無効のボタンでは入れ替えない（状態だけ合わせておく）
      if (reduce.matches || (active && isDisabled(host))) {
        if (!state.running) state.shown = active;
        return;
      }
      sync(host);
    };

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !canHover.matches) return;
      const host = hostOf(e.target);
      if (!host || (e.relatedTarget instanceof Node && host.contains(e.relatedTarget))) return;
      set(host, true);
    };
    const onPointerOut = (e: PointerEvent) => {
      const host = hostOf(e.target);
      if (!host || (e.relatedTarget instanceof Node && host.contains(e.relatedTarget))) return;
      // フォーカスが残っている間は「乗ったまま」とみなす
      if (host.matches(":focus-visible")) return;
      set(host, false);
    };
    const onFocusIn = (e: FocusEvent) => {
      const host = hostOf(e.target);
      if (host && host === e.target && host.matches(":focus-visible")) set(host, true);
    };
    const onFocusOut = (e: FocusEvent) => {
      const host = hostOf(e.target);
      if (host && host === e.target && !host.matches(":hover")) set(host, false);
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
