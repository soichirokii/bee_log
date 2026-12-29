import "server-only";

import { countSearches, type SearchInsights } from "./count-searches";
import { readEvents } from "./shared";

export type { GradeSearchStat, KeywordStat, SearchInsights } from "./count-searches";

// 学年ごとの探し方と、検索された言葉（直近1年）。読めなければ null（0件と区別する）
export async function getSearchInsights(): Promise<SearchInsights | null> {
  const [filterEvents, searchEvents] = await Promise.all([readEvents("filter_apply"), readEvents("search")]);
  return filterEvents && searchEvents ? countSearches(filterEvents, searchEvents) : null;
}
