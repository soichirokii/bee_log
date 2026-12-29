"use client";

import { useId, useState } from "react";
import type { GradeSearchStat, KeywordStat, SearchLog, SearchLogActivity, SearchStep, SearchVisit } from "@/lib/admin-stats";
import ActivityTitle from "./ActivityTitle";
import { DetailCard, EmptyState, Segmented, ShowAllButton } from "./ChartParts";
import { LOAD_FAILED_MESSAGE, NAVY, formatJstDateTime, formatNumber, postHref } from "./metrics";

const KEYWORD_ROWS = 10;
const VISIT_ROWS = 10;
const RANGE_LABELS: Record<number, string> = { 30: "30日", 90: "90日", 0: "1年" };
const NUMBER_CELL = "whitespace-nowrap py-2.5 pl-3 text-right align-top tabular-nums";
const NUMBER_HEAD = "whitespace-nowrap pb-2 pl-3 text-right font-bold";

function GradeRow({ stat }: { stat: GradeSearchStat }) {
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-bold text-[#092040]">{stat.grade}</span>
        <span className="tabular-nums text-[#092040]">
          <span className="text-xl font-bold">{Math.round(stat.share)}%</span>
          <span className="ml-2 text-sm text-navy-sub">{formatNumber(stat.deviceCount)}人</span>
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-sm bg-gray-100" aria-hidden="true">
        <div className="h-full rounded-sm" style={{ width: `${stat.share}%`, background: NAVY }} />
      </div>
      {stat.deviceCount > 0 && (
        <div className="mt-2 space-y-1 break-words text-sm text-navy-sub">
          <p>
            記事を開いた人 {Math.round(stat.openRate)}%・応募ボタンを押した人 {Math.round(stat.applyRate)}%
          </p>
          {stat.categories.length > 0 && <p>よく選ぶカテゴリ：{stat.categories.join("、")}</p>}
          {stat.keywords.length > 0 && <p>よく検索する言葉：{stat.keywords.join("、")}</p>}
        </div>
      )}
    </li>
  );
}

function KeywordTable({ keywords }: { keywords: KeywordStat[] }) {
  const tableId = useId();
  const [showAll, setShowAll] = useState(false);
  if (keywords.length === 0) return <EmptyState />;
  return (
    <>
      <table id={tableId} className="w-full text-sm">
        <thead className="border-b border-gray-200 text-xs text-navy-sub">
          <tr>
            <th scope="col" className="pb-2 text-left font-bold">言葉</th>
            <th scope="col" className={NUMBER_HEAD}>人数</th>
            <th scope="col" className={NUMBER_HEAD}>検索</th>
            <th scope="col" className={NUMBER_HEAD}>開いた</th>
            <th scope="col" className={NUMBER_HEAD}>0件</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {(showAll ? keywords : keywords.slice(0, KEYWORD_ROWS)).map((stat) => (
            <tr key={stat.keyword}>
              <th scope="row" className="break-all py-2.5 pr-2 text-left align-top font-normal text-[#092040]">{stat.keyword}</th>
              <td className={NUMBER_CELL}>{formatNumber(stat.deviceCount)}</td>
              <td className={NUMBER_CELL}>{formatNumber(stat.searchCount)}</td>
              <td className={NUMBER_CELL}>{formatNumber(stat.openCount)}</td>
              <td className={`${NUMBER_CELL} ${stat.zeroResultCount > 0 ? "font-bold" : ""}`}>{formatNumber(stat.zeroResultCount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {keywords.length > KEYWORD_ROWS && (
        <ShowAllButton tableId={tableId} showAll={showAll} onToggle={() => setShowAll((value) => !value)} total={keywords.length} previewLabel={`上位${KEYWORD_ROWS}件`} />
      )}
    </>
  );
}

function Step({ step, activities }: { step: SearchStep; activities: Record<string, SearchLogActivity> }) {
  if (step.kind === "open" || step.kind === "apply") {
    const activity = activities[step.activityId];
    return (
      <>
        <span className="font-bold">{step.kind === "open" ? "開いた" : "応募ボタン"}</span>{" "}
        {activity && <ActivityTitle title={activity.title} href={postHref(activity.slug)} status={activity.status} />}
      </>
    );
  }
  return (
    <>
      <span className="font-bold">{step.kind === "search" ? "検索" : "条件"}</span>{" "}
      {step.kind === "search" ? `「${step.keyword}」` : step.conditions.join("・") || "すべて外した"}
      {step.resultCount !== null && (
        <span className={step.resultCount === 0 ? "ml-2 font-bold" : "ml-2 text-navy-sub"}>{formatNumber(step.resultCount)}件</span>
      )}
    </>
  );
}

function VisitList({ visits, activities }: { visits: SearchVisit[]; activities: Record<string, SearchLogActivity> }) {
  const listId = useId();
  const [showAll, setShowAll] = useState(false);
  if (visits.length === 0) return <EmptyState />;
  return (
    <>
      <ul id={listId} className="divide-y divide-gray-100">
        {(showAll ? visits : visits.slice(0, VISIT_ROWS)).map((visit, index) => (
          <li key={index} className="gap-4 py-3 text-sm first:pt-0 last:pb-0 sm:flex">
            <p className="shrink-0 tabular-nums text-navy-sub sm:w-36">
              {formatJstDateTime(visit.startedAt)}
              {visit.from && <span className="ml-2 break-all sm:ml-0 sm:block">{visit.from} から</span>}
            </p>
            <ol className="mt-1 min-w-0 flex-1 list-decimal space-y-1 break-words pl-5 text-[#092040] sm:mt-0">
              {visit.steps.map((step, stepIndex) => (
                <li key={stepIndex}>
                  <Step step={step} activities={activities} />
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
      {visits.length > VISIT_ROWS && (
        <ShowAllButton tableId={listId} showAll={showAll} onToggle={() => setShowAll((value) => !value)} total={visits.length} previewLabel={`新しい${VISIT_ROWS}件`} />
      )}
    </>
  );
}

// どの学年の人が、何を探して、どの記事を開いたか
export default function SearchInsights({ log }: { log: SearchLog | null }) {
  const [days, setDays] = useState(90);
  const insights = log?.ranges.find((range) => range.days === days)?.insights;
  if (!log || !insights) {
    return (
      <DetailCard title="探し方" description="学年・検索された言葉・探し方のログ">
        <EmptyState message={LOAD_FAILED_MESSAGE} />
      </DetailCard>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#092040]">
          検索や絞り込みを使った人 <span className="text-xl font-bold tabular-nums">{formatNumber(insights.deviceCount)}</span>人
        </p>
        <Segmented
          label="学年と検索された言葉の期間"
          options={log.ranges.map((range) => ({ label: RANGE_LABELS[range.days], value: range.days }))}
          value={days}
          onChange={setDays}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <DetailCard title="学年" description={`学年を選んで探した${formatNumber(insights.gradeDeviceCount)}人の内訳`}>
          {insights.gradeDeviceCount === 0 ? (
            <EmptyState />
          ) : (
            <ul className="divide-y divide-gray-100">
              {insights.grades.map((stat) => <GradeRow key={stat.grade} stat={stat} />)}
            </ul>
          )}
        </DetailCard>
        <DetailCard title="検索された言葉" description="「開いた」は検索のあと記事を開いた回数、「0件」は1件も出なかった回数です。">
          <KeywordTable keywords={insights.keywords} />
        </DetailCard>
      </div>
      <DetailCard title="探し方のログ" description="だれかが探しはじめてから、どの記事を開いたかまで。新しい順です。">
        <VisitList visits={log.visits} activities={log.activities} />
      </DetailCard>
    </>
  );
}
