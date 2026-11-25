// 2026年度の公式エントリー案内を2026-11-25確認。別年度には適用しない。
// https://sdgs.ac/entryform
export function hasRegionalDeadline(activityId: string): boolean {
  return activityId.replaceAll("-", "") === "408cca3653a881a095e4e276090c8ac0";
}

export const REGIONAL_DEADLINE_SUMMARY = "地域別締切：12/1・12/10 各13時（日本時間）。12/1で終了する地域があります。";
export const REGIONAL_DEADLINE_GROUPS = [
  { deadline: "2026年12月1日（火）13:00", regions: "岩手・茨城・埼玉・東京・神奈川・岐阜・愛知・三重・岡山・広島・鳥取・島根・徳島・香川・愛媛・高知・福岡・佐賀・長崎・熊本・大分・沖縄" },
  { deadline: "2026年12月10日（木）13:00", regions: "北海道・青森・秋田・山形・宮城・福島・千葉・石川・富山・福井・新潟・群馬・栃木・長野・山梨・静岡・大阪・京都・滋賀・奈良・兵庫・和歌山・山口・宮崎・鹿児島" },
] as const;
