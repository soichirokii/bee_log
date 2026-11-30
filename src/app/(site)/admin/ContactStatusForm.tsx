"use client";

import { useEffect, useState } from "react";
import type { ContactFilter } from "@/lib/admin-contacts";
import { ADMIN_CONTACT_STATUS_PATH, CONTACT_KIND_PARAM, CONTACT_UNHANDLED_PARAM } from "./admin-params";

// 未対応 ⇄ 対応済み の切り替え。普通のフォーム POST なので JS なしでも動く。
// JS があるときは、送信中の表示と二重送信の防止だけを足す。
export default function ContactStatusForm({
  id,
  unhandled,
  filter,
}: {
  id: string;
  unhandled: boolean;
  filter: ContactFilter;
}) {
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
      action={ADMIN_CONTACT_STATUS_PATH}
      onSubmit={(event) => {
        if (submitting) {
          event.preventDefault();
          return;
        }
        setSubmitting(true);
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={unhandled ? "done" : "new"} />
      {filter.kind && <input type="hidden" name={CONTACT_KIND_PARAM} value={filter.kind} />}
      {filter.unhandledOnly && <input type="hidden" name={CONTACT_UNHANDLED_PARAM} value="1" />}
      <button
        type="submit"
        aria-disabled={submitting}
        className="rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm font-bold text-[#092040] transition-colors duration-fast ease-enter hover:bg-gray-100 aria-disabled:cursor-wait aria-disabled:opacity-60"
      >
        {submitting ? "更新中…" : unhandled ? "対応済みにする" : "未対応に戻す"}
      </button>
    </form>
  );
}
