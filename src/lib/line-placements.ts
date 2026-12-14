// LINE の友だち追加ボタンの置き場所。計測（LineLink）と /admin の表で共通に使う。並びは /admin の表示順
export const LINE_PLACEMENTS = ["closed", "inline", "popup", "search_empty", "footer"] as const;
export type LinePlacement = (typeof LINE_PLACEMENTS)[number];
