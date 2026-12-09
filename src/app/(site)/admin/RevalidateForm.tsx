"use client";

import { useEffect, useState } from "react";
import { ADMIN_REVALIDATE_PATH } from "./admin-params";

// Notion を直したあとに押す「サイトを今すぐ更新」。普通のフォーム POST なので JS なしでも動く。
// JS があるときは、送信中の表示と二重送信の防止だけを足す。
export default function RevalidateForm({ done }: { done: boolean }) {
  const [submitting, setSubmitting] = useState(false);

  // 戻るボタンで bfcache から戻ったときに「更新中…」のまま残らないようにする
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => {
      if (event.persisted) setSubmitting(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <form
      method="post"
      action={ADMIN_REVALIDATE_PATH}
      className="flex flex-wrap items-center gap-x-3 gap-y-1"
      onSubmit={(event) => {
        if (submitting) {
          event.preventDefault();
          return;
        }
        setSubmitting(true);
      }}
    >
      <button
        type="submit"
        aria-disabled={submitting}
        className="rounded-md border border-line bg-white px-3 py-1.5 text-sm font-bold text-navy transition-colors duration-fast ease-enter hover:border-line-strong aria-disabled:cursor-wait aria-disabled:opacity-60"
      >
        {submitting ? "更新中…" : "サイトを今すぐ更新"}
      </button>
      <span className="text-xs text-navy-sub" role={done ? "status" : undefined}>
        {done ? "更新しました。次に開いたページから新しい内容になります" : "Notion の変更は30分ほどで自動で反映されます"}
      </span>
    </form>
  );
}
