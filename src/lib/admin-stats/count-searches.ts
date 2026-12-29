import { GRADES } from "@/constants/categories";

// 検索の記録を「どの学年の人が、何を探して、記事を開いたか」に数え直す。通信はしない（check-site-logic で確かめる）

export const SEARCH_LOG_EVENTS = ["session_start", "filter_apply", "search", "card_click", "apply_click"] as const;
export type SearchLogEvent = {
  type: (typeof SEARCH_LOG_EVENTS)[number];
  session_id: string;
  activity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

export type SearchStep =
  /** conditions が空なら、条件をすべて外した。resultCount は記録がなければ null */
  | { kind: "filter"; conditions: string[]; resultCount: number | null }
  | { kind: "search"; keyword: string; resultCount: number | null }
  | { kind: "open"; activityId: string }
  | { kind: "apply"; activityId: string };
/** 1つの端末が、間を空けずに見ていたひとまとまり。検索か絞り込みをしたものだけ */
export type SearchVisit = { startedAt: string; from: string; steps: SearchStep[] };

export type GradeSearchStat = {
  grade: string;
  deviceCount: number;
  share: number;
  /** 探したあとに記事を開いた・応募ボタンを押した人の割合 */
  openRate: number;
  applyRate: number;
  categories: string[];
  keywords: string[];
};
export type KeywordStat = { keyword: string; deviceCount: number; searchCount: number; openCount: number; zeroResultCount: number };
export type CategorySearchStat = { category: string; deviceCount: number; share: number };
export type SearchInsights = {
  deviceCount: number;
  gradeDeviceCount: number;
  grades: GradeSearchStat[];
  /** カテゴリを選んだ人の数と割合。多い順 */
  categoryDeviceCount: number;
  categories: CategorySearchStat[];
  keywords: KeywordStat[];
};

const TOP_COUNT = 3;
const VISIT_GAP_MS = 30 * 60_000;

type TimedEvent = SearchLogEvent & { time: number };
type Visit = { device: string; events: TimedEvent[] };

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);
const countOrNull = (value: unknown): number | null => (typeof value === "number" ? value : null);
const percent = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

// 全角と半角、大文字と小文字、空白の数の違いは同じ言葉として数える
const cleanKeyword = (value: unknown): string => text(value).normalize("NFKC").trim().replace(/\s+/g, " ");
const normalizeKeyword = (value: unknown): string => cleanKeyword(value).toLowerCase();

const isFilter = (event: SearchLogEvent) => event.type === "filter_apply" && Boolean(event.metadata?.source);
const isSearch = (event: SearchLogEvent) => event.type === "search" && normalizeKeyword(event.metadata?.keyword) !== "";

// 打ちかけの言葉（「プロ」のあとすぐ「プログラミング」）は、探した言葉ではないので除く
function dropUnfinishedKeywords(events: TimedEvent[]): TimedEvent[] {
  return events.filter((event, index) => {
    if (!isSearch(event)) return true;
    const next = events[index + 1];
    if (!next || !isSearch(next) || next.time - event.time > 30_000) return true;
    const keyword = normalizeKeyword(event.metadata?.keyword);
    const nextKeyword = normalizeKeyword(next.metadata?.keyword);
    return nextKeyword === keyword || !nextKeyword.startsWith(keyword);
  });
}

// 端末ごとに時刻順に並べ、30分以上空いたら別の訪問に分ける。探していない訪問は除く
function toVisits(events: SearchLogEvent[]): Visit[] {
  const byDevice = new Map<string, TimedEvent[]>();
  for (const event of events) {
    const timed = { ...event, time: Date.parse(event.created_at) };
    const list = byDevice.get(event.session_id);
    if (list) list.push(timed);
    else byDevice.set(event.session_id, [timed]);
  }
  const visits: Visit[] = [];
  for (const [device, list] of byDevice) {
    let current: TimedEvent[] = [];
    for (const event of list.sort((a, b) => a.time - b.time)) {
      const last = current.at(-1);
      if (!last || event.time - last.time > VISIT_GAP_MS) {
        current = [];
        visits.push({ device, events: current });
      }
      current.push(event);
    }
  }
  return visits
    .map((visit) => ({ ...visit, events: dropUnfinishedKeywords(visit.events) }))
    .filter((visit) => visit.events.some((event) => isFilter(event) || isSearch(event)));
}

function addTo(sets: Map<string, Set<string>>, key: string, device: string): void {
  const devices = sets.get(key);
  if (devices) devices.add(device);
  else sets.set(key, new Set([device]));
}

const countIn = (users: Set<string>, devices: Set<string>) => [...users].filter((device) => devices.has(device)).length;

// devices のうち使った端末が多い順に、上から TOP_COUNT 個
function topAmong(sets: Map<string, Set<string>>, devices: Set<string>): string[] {
  return [...sets]
    .map(([name, users]) => ({ name, count: countIn(users, devices) }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"))
    .slice(0, TOP_COUNT)
    .map(({ name }) => name);
}

export function countSearches(events: SearchLogEvent[]): SearchInsights {
  const visits = toVisits(events);
  const byGrade = new Map<string, Set<string>>();
  const byCategory = new Map<string, Set<string>>();
  const byKeyword = new Map<string, Set<string>>();
  // 画面に出す書き方（"ai" ではなく、最初に検索されたときの "AI"）
  const keywordLabels = new Map<string, string>();
  const opened = new Set<string>();
  const applied = new Set<string>();
  const keywordCounts = new Map<string, { searchCount: number; openCount: number; zeroResultCount: number }>();

  for (const { device, events: visitEvents } of visits) {
    let hasSearched = false;
    // 直前の検索。次に開いた記事は、この言葉で見つけたものとして1回だけ数える
    let pendingKeyword: string | null = null;
    for (const event of visitEvents) {
      if (isFilter(event)) {
        hasSearched = true;
        for (const category of strings(event.metadata?.categories)) addTo(byCategory, category, device);
        // スマホのトップのチップは「中学生」しか置いていない。入れると中学生だけ多く見えるので、学年には数えない
        if (event.metadata?.source === "top_chip") continue;
        for (const grade of strings(event.metadata?.grades)) addTo(byGrade, grade, device);
      } else if (isSearch(event)) {
        hasSearched = true;
        const keyword = normalizeKeyword(event.metadata?.keyword);
        pendingKeyword = keyword;
        if (!keywordLabels.has(keyword)) keywordLabels.set(keyword, cleanKeyword(event.metadata?.keyword));
        addTo(byKeyword, keyword, device);
        const counts = keywordCounts.get(keyword) ?? { searchCount: 0, openCount: 0, zeroResultCount: 0 };
        counts.searchCount += 1;
        if (event.metadata?.result_count === 0) counts.zeroResultCount += 1;
        keywordCounts.set(keyword, counts);
      } else if (hasSearched && event.type === "card_click") {
        opened.add(device);
        const counts = pendingKeyword === null ? undefined : keywordCounts.get(pendingKeyword);
        if (counts) counts.openCount += 1;
        pendingKeyword = null;
      } else if (hasSearched && event.type === "apply_click") {
        applied.add(device);
      }
    }
  }

  // 学年を2つ選んだ端末もあるので、割合の合計は100%を超えることがある
  const gradeDeviceCount = new Set(GRADES.flatMap((grade) => [...(byGrade.get(grade) ?? [])])).size;
  const categoryDeviceCount = new Set([...byCategory.values()].flatMap((devices) => [...devices])).size;
  const labelOf = (keyword: string) => keywordLabels.get(keyword) ?? keyword;
  return {
    deviceCount: new Set(visits.map(({ device }) => device)).size,
    gradeDeviceCount,
    grades: GRADES.map((grade) => {
      const devices = byGrade.get(grade) ?? new Set<string>();
      return {
        grade,
        deviceCount: devices.size,
        share: percent(devices.size, gradeDeviceCount),
        openRate: percent(countIn(opened, devices), devices.size),
        applyRate: percent(countIn(applied, devices), devices.size),
        categories: topAmong(byCategory, devices),
        keywords: topAmong(byKeyword, devices).map(labelOf),
      };
    }),
    categoryDeviceCount,
    categories: [...byCategory]
      .map(([category, devices]) => ({ category, deviceCount: devices.size, share: percent(devices.size, categoryDeviceCount) }))
      .sort((a, b) => b.deviceCount - a.deviceCount || a.category.localeCompare(b.category, "ja")),
    keywords: [...keywordCounts]
      .map(([keyword, counts]) => ({ keyword: labelOf(keyword), deviceCount: byKeyword.get(keyword)?.size ?? 0, ...counts }))
      .sort((a, b) => b.deviceCount - a.deviceCount || b.searchCount - a.searchCount || a.keyword.localeCompare(b.keyword, "ja")),
  };
}

function toStep(event: TimedEvent): SearchStep | null {
  const metadata = event.metadata ?? {};
  if (isFilter(event)) {
    const conditions = [
      ...strings(metadata.grades),
      ...strings(metadata.categories),
      ...strings(metadata.formats),
      ...(metadata.freeOnly === true ? ["無料のみ"] : []),
      ...(text(metadata.month) ? [`締切 ${text(metadata.month)}`] : []),
      ...(text(metadata.tag) ? [`#${text(metadata.tag)}`] : []),
    ];
    return { kind: "filter", conditions, resultCount: countOrNull(metadata.result_count) };
  }
  if (isSearch(event)) return { kind: "search", keyword: text(metadata.keyword), resultCount: countOrNull(metadata.result_count) };
  if (event.type === "card_click" && event.activity_id) return { kind: "open", activityId: event.activity_id };
  if (event.type === "apply_click" && event.activity_id) return { kind: "apply", activityId: event.activity_id };
  return null;
}

// 新しい順に limit 件。端末のIDは返さない（画面に出さない）
export function listSearchVisits(events: SearchLogEvent[], limit: number): SearchVisit[] {
  return toVisits(events)
    .sort((a, b) => b.events[0].time - a.events[0].time)
    .slice(0, limit)
    .map(({ events: visitEvents }) => {
      const start = visitEvents.find((event) => event.type === "session_start")?.metadata;
      const steps = visitEvents.map(toStep).filter((step): step is SearchStep => step !== null);
      return {
        startedAt: visitEvents[0].created_at,
        from: text(start?.utm_source) || text(start?.referrer_domain).replace(/^www\./, ""),
        // 条件を続けて選んでいる途中は省き、選び終わった条件を出す。途中でも0件になったところは残す
        steps: steps.filter((step, index) => step.kind !== "filter" || steps[index + 1]?.kind !== "filter" || step.resultCount === 0),
      };
    });
}
