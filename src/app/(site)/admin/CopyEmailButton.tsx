"use client";

import { useEffect, useRef, useState } from "react";

type CopyState = "idle" | "copied" | "failed";

const RESET_MS = 2000;
const MESSAGES: Record<CopyState, string> = {
  idle: "",
  copied: "コピーしました",
  failed: "コピーできませんでした。アドレスを選択してコピーしてください",
};

export default function CopyEmailButton({ email }: { email: string }) {
  const [state, setState] = useState<CopyState>("idle");
  // JS が動くまではボタンを押せない（押しても何も起きないボタンを見せない）
  const [ready, setReady] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setReady(true);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setState("copied");
    } catch {
      setState("failed");
    }
    // 連打しても表示が途中で消えないよう、前のタイマーを止めてから掛け直す
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), RESET_MS);
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <button
        type="button"
        onClick={copy}
        disabled={!ready}
        className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm font-bold text-[#092040] transition-colors duration-fast ease-enter hover:bg-gray-100 disabled:opacity-60"
      >
        アドレスをコピー
      </button>
      <span aria-live="polite" className="text-sm text-navy-sub">
        {MESSAGES[state]}
      </span>
    </span>
  );
}
