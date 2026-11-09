"use client";

import { useEffect } from "react";
import { trackSessionStart } from "@/lib/track";

// 全ページ共通。タブごとに最初に開いたページと流入元を1回だけ記録する
export default function TrackSessionStart() {
  useEffect(() => {
    trackSessionStart();
  }, []);
  return null;
}
