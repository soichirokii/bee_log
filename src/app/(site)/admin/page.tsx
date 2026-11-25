import type { Metadata } from "next";
import AdminCharts from "./AdminCharts";
import { AttentionOverview, WeekOverview } from "./AdminSummary";
import SocialTraffic from "./SocialTraffic";
import {
  getActivityRanking,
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

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "管理分析ダッシュボード",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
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
  ]);

  const updatedLabel = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  return (
    <main className="min-h-screen bg-[#FFFFF0] px-4 py-8 text-[#092040] sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div>
            <p className="mb-1 text-xs font-bold text-navy-sub">BEE log 管理画面</p>
            <h1 className="text-2xl font-bold sm:text-3xl">分析ダッシュボード</h1>
          </div>
          <p className="text-xs text-navy-sub">最終更新 {updatedLabel}（日本時間）</p>
        </header>
        <div className="space-y-10 sm:space-y-12">
          <WeekOverview summary={dailySeries.length > 0 ? summarizeWeek(dailySeries) : null} />
          <AttentionOverview lowApply={lowApply} recentTop={recentTop} />
          <SocialTraffic traffic={socialTraffic} />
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
      </div>
    </main>
  );
}
