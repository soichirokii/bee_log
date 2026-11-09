"use client";

type TrackPayload = {
  activity_id?: string;
  slug?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
};

export type TrackEventType =
  | "page_view"
  | "card_click"
  | "filter_apply"
  | "apply_click"
  | "search"
  | "session_start"
  | "apply_view"
  | "share_click";

// 応募ボタンの置き場所。本文中（スマホ）・サイドバー（PC）・画面下の固定バー（スマホ）
export type ApplyPlacement = "body" | "sidebar" | "mobile";

const SESSION_ID_KEY = "beelog_sid";
// /admin を開いた端末に立てる。この端末からは何も送らない（運営者自身の閲覧を集計に入れない）
const EXCLUDE_KEY = "beelog_no_track";
// タブごとの記録（sessionStorage）。session_start の初回判定と、直前の検索語
const SESSION_STARTED_KEY = "beelog_session_started";
const LAST_SEARCH_KEY = "beelog_last_search";
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const;
const UTM_MAX_LENGTH = 100;

export function getSessionId(): string {
  const existing = localStorage.getItem(SESSION_ID_KEY);
  if (existing) return existing;

  const sessionId = crypto.randomUUID();
  localStorage.setItem(SESSION_ID_KEY, sessionId);
  return sessionId;
}

function isTrackingDisabled(): boolean {
  // 自動操作のブラウザ（ヘッドレスのクローラーやテストツール）からは送らない
  if (typeof navigator !== "undefined" && navigator.webdriver) return true;
  try {
    return localStorage.getItem(EXCLUDE_KEY) === "1";
  } catch {
    return false;
  }
}

export function excludeThisDeviceFromTracking() {
  try {
    localStorage.setItem(EXCLUDE_KEY, "1");
  } catch {
    // ストレージが使えない環境では除外できない（その端末の閲覧は記録される）
  }
}

export async function track(eventType: TrackEventType, payload: TrackPayload = {}) {
  if (isTrackingDisabled()) return;
  try {
    await fetch("/api/track", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: getSessionId(), event_type: eventType, ...payload }),
    });
  } catch {
    // Tracking must never interrupt the user flow.
  }
}

export function trackBeacon(eventType: TrackEventType, payload: TrackPayload = {}) {
  if (isTrackingDisabled()) return;
  try {
    const body = JSON.stringify({ session_id: getSessionId(), event_type: eventType, ...payload });
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      const sent = navigator.sendBeacon("/api/track", new Blob([body], { type: "text/plain" }));
      if (sent) return;
    }
  } catch {
    // Fall through to fetch.
  }
  void track(eventType, payload);
}

// タブごとに最初の1回だけ。参照元はホスト名だけ（パスやクエリは送らない）、自サイト内なら空
export function trackSessionStart() {
  // /admin の除外フラグは画面側の effect で立つので、それより先に走るここでも /admin は送らない
  if (location.pathname.startsWith("/admin")) return;
  try {
    if (sessionStorage.getItem(SESSION_STARTED_KEY)) return;
    sessionStorage.setItem(SESSION_STARTED_KEY, "1");
  } catch {
    return; // 判定できないときは、ページごとに送ってしまわないよう送らない
  }

  let referrerDomain = "";
  try {
    if (document.referrer) {
      const host = new URL(document.referrer).hostname;
      if (host !== location.hostname) referrerDomain = host;
    }
  } catch {
    // 解釈できない referrer は空のまま
  }

  const params = new URLSearchParams(location.search);
  const utm = Object.fromEntries(UTM_KEYS.map((key) => [key, (params.get(key) ?? "").slice(0, UTM_MAX_LENGTH)]));
  void track("session_start", { metadata: { path: location.pathname, referrer_domain: referrerDomain, ...utm } });
}

// 確定した検索語だけを送る。同じタブで直前と同じ語は送らない
export function trackSearch(keyword: string, resultCount: number) {
  const value = keyword.trim();
  if (!value) return;
  try {
    if (sessionStorage.getItem(LAST_SEARCH_KEY) === value) return;
    sessionStorage.setItem(LAST_SEARCH_KEY, value);
  } catch {
    // 判定できないときも検索自体は記録する
  }
  void track("search", { metadata: { keyword: value, result_count: resultCount } });
}
