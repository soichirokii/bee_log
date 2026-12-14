import { CATEGORY_NAMES } from "@/constants/categories";
import {
  getActivityRanking,
  getAiTraffic,
  getApplyRates,
  getDailySeries,
  getFilterStats,
  getHourlyHeatmap,
  getLineClicks,
  getLowApplyActivities,
  getRecentTopActivities,
  getSocialTraffic,
  getTagRanking,
  summarizeWeek,
} from "@/lib/admin-stats";
import { pickAdminTodos } from "@/lib/admin-todos";
import { getAllPublishedPosts } from "@/lib/notion";
import { ActivitiesPanel, SearchPanel, TrendPanel } from "./AdminCharts";
import { AttentionOverview, WeekOverview } from "./AdminSummary";
import AiTraffic from "./AiTraffic";
import DetailTabs from "./DetailTabs";
import LineClicks from "./LineClicks";
import SocialTraffic from "./SocialTraffic";
import TodoList from "./TodoList";
import type { AdminView } from "./admin-params";

// 上から「今日見ておきたいこと」「直近7日」「くわしい数字（タブ）」。上ほど、開いてすぐ使うもの
export default async function AnalyticsTab({ view, unhandledCount }: { view: AdminView; unhandledCount: number | null }) {
  const [
    posts,
    dailySeries,
    activityRanking,
    applyRates,
    lowApply,
    recentTop,
    filterStats,
    tagRanking,
    hourlyHeatmap,
    lineClicks,
    socialTraffic,
    aiTraffic,
  ] = await Promise.all([
    getAllPublishedPosts(),
    getDailySeries(),
    getActivityRanking(),
    getApplyRates(),
    getLowApplyActivities(),
    getRecentTopActivities(),
    getFilterStats(),
    getTagRanking(),
    getHourlyHeatmap(),
    getLineClicks(),
    getSocialTraffic(),
    getAiTraffic(),
  ]);

  // 活動の数字は失敗しても空の配列で返るので、空なら読めなかったものとして扱う
  const hasActivityStats = activityRanking.length > 0;
  const todos = pickAdminTodos({
    posts,
    activities: hasActivityStats ? activityRanking : null,
    categories: CATEGORY_NAMES,
    unhandledCount,
  });

  return (
    <div className="space-y-8 sm:space-y-10">
      <TodoList todos={todos} complete={hasActivityStats} />
      <WeekOverview summary={dailySeries.length > 0 ? summarizeWeek(dailySeries) : null} />
      <DetailTabs
        initialView={view}
        tabs={[
          {
            view: "activities",
            label: "記事",
            panel: (
              <>
                <AttentionOverview lowApply={lowApply} recentTop={recentTop} />
                <ActivitiesPanel activityRanking={activityRanking} applyRates={applyRates} tagRanking={tagRanking} />
              </>
            ),
          },
          {
            view: "traffic",
            label: "流入",
            panel: (
              <div className="space-y-8">
                <AiTraffic traffic={aiTraffic} />
                <SocialTraffic traffic={socialTraffic} />
              </div>
            ),
          },
          { view: "search", label: "探され方", panel: <SearchPanel filterStats={filterStats} /> },
          { view: "trend", label: "推移", panel: <TrendPanel dailySeries={dailySeries} hourlyHeatmap={hourlyHeatmap} /> },
          { view: "line", label: "LINE", panel: <LineClicks clicks={lineClicks} /> },
        ]}
      />
    </div>
  );
}
