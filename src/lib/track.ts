"use client";

import { UTM_KEYS, UTM_MAX_LENGTH, type UtmKey } from "@/lib/utm";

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
  | "share_click"
  | "line_click"
  | "calendar_click";

// 応募ボタンの置き場所。本文中（スマホ）・サイドバー（PC）・画面下の固定バー（スマホ）
export type ApplyPlacement = "body" | "sidebar" | "mobile";

const SESSION_ID_KEY = "beelog_sid";
// /admin を開いた端末に立てる。この端末からは何も送らない（運営者自身の閲覧を集計に入れない）
const EXCLUDE_KEY = "beelog_no_track";
// タブごとの記録（sessionStorage）。session_start の初回判定と、直前の検索語
const SESSION_STARTED_KEY = "beelog_session_started";
const LAST_SEARCH_KEY = "beelog_last_search";
// タブで最初に開いたページの utm。utm なしで来たタブは {} を入れる（あとから付いた utm で上書きしない）
const ATTRIBUTION_KEY = "beelog_utm";
type Attribution = Partial<Record<UtmKey, string>>;

// sessionStorage が使えない環境では、このページを開いている間だけ覚えておく
let attributionInMemory: Attribution | null = null;

// source / medium / campaign は表記ゆれを畳むため小文字にする。content（投稿の日付や枠）はそのまま
function toAttribution(params: URLSearchParams): Attribution {
  const attribution: Attribution = {};
  for (const key of UTM_KEYS) {
    const raw = (params.get(key) ?? "").trim();
    const value = (key === "utm_content" ? raw : raw.toLowerCase()).slice(0, UTM_MAX_LENGTH);
    if (value) attribution[key] = value;
  }
  return attribution.utm_source ? attribution : {};
}

// タブで最初に開いた URL の utm
function readAttributionFromPage(): Attribution {
  return toAttribution(new URLSearchParams(location.search));
}

function parseAttribution(stored: string): Attribution {
  try {
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const record = parsed as Record<string, unknown>;
    const attribution: Attribution = {};
    for (const key of UTM_KEYS) {
      const value = record[key];
      if (typeof value === "string" && value) attribution[key] = value.slice(0, UTM_MAX_LENGTH);
    }
    return attribution.utm_source ? attribution : {};
  } catch {
    return {};
  }
}

// タブで最初に開いたページの utm を返す。どの記録が先に呼んでも、最初に開いた URL から決まる
function getAttribution(): Attribution {
  if (attributionInMemory) return attributionInMemory;
  try {
    const stored = sessionStorage.getItem(ATTRIBUTION_KEY);
    if (stored !== null) {
      attributionInMemory = parseAttribution(stored);
      return attributionInMemory;
    }
    attributionInMemory = readAttributionFromPage();
    sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(attributionInMemory));
  } catch {
    attributionInMemory ??= readAttributionFromPage();
  }
  return attributionInMemory;
}

// 送る中身。utm で来たタブなら、どの記録の metadata にも utm を足す
function buildBody(eventType: TrackEventType, payload: TrackPayload): string {
  const attribution = getAttribution();
  const hasAttribution = Object.keys(attribution).length > 0;
  const metadata = hasAttribution ? { ...payload.metadata, ...attribution } : payload.metadata;
  return JSON.stringify({ session_id: getSessionId(), event_type: eventType, ...payload, metadata });
}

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
      body: buildBody(eventType, payload),
    });
  } catch {
    // Tracking must never interrupt the user flow.
  }
}

export function trackBeacon(eventType: TrackEventType, payload: TrackPayload = {}) {
  if (isTrackingDisabled()) return;
  try {
    const body = buildBody(eventType, payload);
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      const sent = navigator.sendBeacon("/api/track", new Blob([body], { type: "text/plain" }));
      if (sent) return;
    }
  } catch {
    // Fall through to fetch.
  }
  void track(eventType, payload);
}

// タブごとに最初の1回だけ。参照元はホスト名だけ（パスやクエリは送らない）、自サイト内なら空。
// utm は track() が足す（utm なしで来たタブにはキーごと入れない）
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

  void track("session_start", { metadata: { path: location.pathname, referrer_domain: referrerDomain } });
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
