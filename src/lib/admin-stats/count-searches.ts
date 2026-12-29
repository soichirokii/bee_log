import { GRADES } from "@/constants/categories";

// 検索の記録を「どの学年の人が、何を探しているか」に数え直す。通信はしない（check-site-logic で確かめる）

export type SearchEvent = { session_id: string; metadata: Record<string, unknown> | null };
export type GradeSearchStat = { grade: string; deviceCount: number; share: number; categories: string[]; keywords: string[] };
export type KeywordStat = { keyword: string; deviceCount: number; searchCount: number; zeroResultCount: number };
export type SearchInsights = { gradeDeviceCount: number; grades: GradeSearchStat[]; keywords: KeywordStat[] };

const TOP_COUNT = 3;

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "") : [];

// 全角と半角、大文字と小文字、空白の数の違いは同じ言葉として数える
const normalizeKeyword = (value: unknown): string =>
  typeof value === "string" ? value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase() : "";

function addTo<K>(sets: Map<K, Set<string>>, key: K, device: string): void {
  const devices = sets.get(key);
  if (devices) devices.add(device);
  else sets.set(key, new Set([device]));
}

// devices のうち使った端末が多い順に、上から TOP_COUNT 個
function topAmong(sets: Map<string, Set<string>>, devices: Set<string>): string[] {
  return [...sets]
    .map(([name, users]) => ({ name, count: [...users].filter((device) => devices.has(device)).length }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"))
    .slice(0, TOP_COUNT)
    .map(({ name }) => name);
}

export function countSearches(filterEvents: SearchEvent[], searchEvents: SearchEvent[]): SearchInsights {
  const byGrade = new Map<string, Set<string>>();
  const byCategory = new Map<string, Set<string>>();
  for (const { session_id: device, metadata } of filterEvents) {
    // source のない古い記録は、送り方が違うので数えない（filter_apply_stats と同じ）
    if (!metadata?.source) continue;
    for (const category of strings(metadata.categories)) addTo(byCategory, category, device);
    // スマホのトップのチップは「中学生」しか置いていない。入れると中学生だけ多く見えるので、学年には数えない
    if (metadata.source === "top_chip") continue;
    for (const grade of strings(metadata.grades)) addTo(byGrade, grade, device);
  }

  const byKeyword = new Map<string, Set<string>>();
  const keywordCounts = new Map<string, { searchCount: number; zeroResultCount: number }>();
  for (const { session_id: device, metadata } of searchEvents) {
    const keyword = normalizeKeyword(metadata?.keyword);
    if (!keyword) continue;
    addTo(byKeyword, keyword, device);
    const counts = keywordCounts.get(keyword) ?? { searchCount: 0, zeroResultCount: 0 };
    counts.searchCount += 1;
    if (metadata?.result_count === 0) counts.zeroResultCount += 1;
    keywordCounts.set(keyword, counts);
  }

  // 学年を2つ選んだ端末もあるので、割合の合計は100%を超えることがある
  const gradeDeviceCount = new Set(GRADES.flatMap((grade) => [...(byGrade.get(grade) ?? [])])).size;
  return {
    gradeDeviceCount,
    grades: GRADES.map((grade) => {
      const devices = byGrade.get(grade) ?? new Set<string>();
      return {
        grade,
        deviceCount: devices.size,
        share: gradeDeviceCount > 0 ? (devices.size / gradeDeviceCount) * 100 : 0,
        categories: topAmong(byCategory, devices),
        keywords: topAmong(byKeyword, devices),
      };
    }),
    keywords: [...keywordCounts]
      .map(([keyword, counts]) => ({ keyword, deviceCount: byKeyword.get(keyword)?.size ?? 0, ...counts }))
      .sort((a, b) => b.deviceCount - a.deviceCount || b.searchCount - a.searchCount || a.keyword.localeCompare(b.keyword, "ja")),
  };
}
