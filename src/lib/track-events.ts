// 記録するイベントの種類。送る側（track.ts）と受ける側（/api/track）で同じ一覧を使う。
// 受ける側にない種類は 400 で捨てられ、画面には何も出ないので、別々に書かない
export const TRACK_EVENT_TYPES = [
  "page_view",
  "card_click",
  "filter_apply",
  "apply_click",
  "search",
  "session_start",
  "apply_view",
  "share_click",
  "line_click",
  "calendar_click",
] as const;
export type TrackEventType = (typeof TRACK_EVENT_TYPES)[number];
