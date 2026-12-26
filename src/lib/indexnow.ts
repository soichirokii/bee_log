import { BASE_URL } from "@/constants/site";

// IndexNow（https://www.indexnow.org/）で、追加・更新・削除したページを検索エンジンにすぐ知らせる。
// Bing（ChatGPT の検索が使う索引）・Yandex などが受け取る。Google は対象外（Search Console とサイトマップで届く）。
// キーは公開してよい値（public/<キー>.txt に同じ値を置いて、サイトの持ち主であることを示すだけ）。
export const INDEXNOW_KEY = "8fb853b97470e1165bdb41bb2a846d15";

const ENDPOINT = "https://api.indexnow.org/indexnow";
// 1回に送れる URL の上限
const MAX_URLS = 10_000;
const TIMEOUT_MS = 10_000;

export type IndexNowResult = { submitted: number; status: number | null; error?: string; skipped?: string };

/** URL をまとめて送る。本番以外（プレビュー・開発）や URL が空のときは送らない */
export async function submitToIndexNow(urls: string[]): Promise<IndexNowResult> {
  const urlList = [...new Set(urls)].slice(0, MAX_URLS);
  if (urlList.length === 0) return { submitted: 0, status: null };
  if (process.env.VERCEL_ENV !== "production") {
    return { submitted: 0, status: null, skipped: "本番以外では送らない" };
  }

  const { host } = new URL(BASE_URL);
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${BASE_URL}/${INDEXNOW_KEY}.txt`, urlList }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // 200 = 受け付け済み、202 = 受け付けたがキーの確認待ち（初回）。それ以外は失敗
    const ok = res.status === 200 || res.status === 202;
    return { submitted: ok ? urlList.length : 0, status: res.status, ...(ok ? {} : { error: await res.text() }) };
  } catch (error) {
    return { submitted: 0, status: null, error: error instanceof Error ? error.message : String(error) };
  }
}
