import AdminCharts from "./AdminCharts";
import { AttentionOverview, WeekOverview } from "./AdminSummary";
import AiTraffic from "./AiTraffic";
import SocialTraffic from "./SocialTraffic";
import {
  getActivityRanking,
  getAiTraffic,
  getApplyRates,
  getDailySeries,
  getFilterStats,
  getHourlyHeatmap,
  getLowApplyActivities,
  getPublishedCount,
  getRecentTopActivities,
  getSocialTraffic,
  getTagRanking,
  summarizeWeek,
} from "@/lib/admin-stats";

// アナリティクスタブ。タブ化する前の /admin の中身そのまま
export default async function AnalyticsTab() {
  const [
    dailySeries,
    activityRanking,
    applyRates,
    lowApply,
    recentTop,
    filterStats,
    tagRanking,
    hourlyHeatmap,
    publishedCount,
    socialTraffic,
    aiTraffic,
  ] = await Promise.all([
    getDailySeries(),
    getActivityRanking(),
    getApplyRates(),
    getLowApplyActivities(),
    getRecentTopActivities(),
    getFilterStats(),
    getTagRanking(),
    getHourlyHeatmap(),
    getPublishedCount(),
    getSocialTraffic(),
    getAiTraffic(),
  ]);

  return (
    <div className="space-y-10 sm:space-y-12">
      <WeekOverview summary={dailySeries.length > 0 ? summarizeWeek(dailySeries) : null} />
      <AttentionOverview lowApply={lowApply} recentTop={recentTop} />
      <SocialTraffic traffic={socialTraffic} />
      <AiTraffic traffic={aiTraffic} />
      <AdminCharts
        dailySeries={dailySeries}
        activityRanking={activityRanking}
        applyRates={applyRates}
        filterStats={filterStats}
        tagRanking={tagRanking}
        hourlyHeatmap={hourlyHeatmap}
        publishedCount={publishedCount}
      />
    </div>
  );
}
