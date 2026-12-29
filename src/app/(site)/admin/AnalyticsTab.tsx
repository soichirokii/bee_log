import { CATEGORY_NAMES } from "@/constants/categories";
import {
  getActivityRanking,
  getAiTraffic,
  getApplyRates,
  getCalendarClicks,
  getDailySeries,
  getFilterStats,
  getHourlyHeatmap,
  getLineClicks,
  getLowApplyActivities,
  getRecentTopActivities,
  getSearchInsights,
  getSocialTraffic,
  getTagRanking,
  summarizeWeek,
} from "@/lib/admin-stats";
import { pickAdminTodos } from "@/lib/admin-todos";
import { getAllPublishedPosts } from "@/lib/notion";
import { ActivitiesPanel, SearchPanel, TrendPanel } from "./AdminCharts";
import { AttentionOverview, WeekOverview } from "./AdminSummary";
import AiTraffic from "./AiTraffic";
import ButtonClicks from "./ButtonClicks";
import DetailTabs from "./DetailTabs";
import SocialTraffic from "./SocialTraffic";
import TodoList from "./TodoList";
import type { AdminView } from "./admin-params";
import { CALENDAR_PLACEMENT_LABELS, LINE_PLACEMENT_LABELS } from "./metrics";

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
    searchInsights,
    tagRanking,
    hourlyHeatmap,
    lineClicks,
    calendarClicks,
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
    getSearchInsights(),
    getTagRanking(),
    getHourlyHeatmap(),
    getLineClicks(),
    getCalendarClicks(),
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
                <ButtonClicks
                  title="Googleカレンダーに追加"
                  clicks={calendarClicks}
                  placementLabels={CALENDAR_PLACEMENT_LABELS}
                  note="ボタンが押された回数で、カレンダーに保存された数ではありません。Google の画面で保存したかどうかは分かりません。"
                />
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
          { view: "search", label: "探され方", panel: <SearchPanel filterStats={filterStats} insights={searchInsights} /> },
          { view: "trend", label: "推移", panel: <TrendPanel dailySeries={dailySeries} hourlyHeatmap={hourlyHeatmap} /> },
          {
            view: "line",
            label: "LINE",
            panel: (
              <ButtonClicks
                title="LINE ボタンのクリック"
                clicks={lineClicks}
                placementLabels={LINE_PLACEMENT_LABELS}
                note="LINE を開いた回数で、友だちになった人数ではありません。登録数は LINE の管理画面で確かめてください。"
              />
            ),
          },
        ]}
      />
    </div>
  );
}
