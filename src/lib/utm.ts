// utm の扱いで共通に使う値
export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
export type UtmKey = (typeof UTM_KEYS)[number];
export const UTM_MAX_LENGTH = 100;

