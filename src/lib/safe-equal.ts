import { createHash, timingSafeEqual } from "node:crypto";

const sha256 = (value: string) => createHash("sha256").update(value).digest();

/** 秘密の文字列どうしを比べる。両辺をハッシュして長さをそろえるので、一致した文字数や長さの違いが処理時間に出ない */
export function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}
