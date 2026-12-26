import type { KeyboardEvent } from "react";

/** 日本語入力の変換を確定する Enter か。送信の Enter と区別する（keyCode 229 は、確定の時点で isComposing が false になる Safari 用） */
export function isImeEnter(event: KeyboardEvent): boolean {
  return event.key === "Enter" && (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229);
}
