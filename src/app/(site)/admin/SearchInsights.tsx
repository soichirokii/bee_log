"use client";

import { useId, useState } from "react";
import type { GradeSearchStat, KeywordStat, SearchInsights as SearchInsightsData } from "@/lib/admin-stats";
import { DetailCard, EmptyState, ShowAllButton } from "./ChartParts";
import { LOAD_FAILED_MESSAGE, NAVY, formatNumber } from "./metrics";

const KEYWORD_ROWS = 10;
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
      {stat.categories.length > 0 && <p className="mt-2 text-sm text-navy-sub">よく選ぶカテゴリ：{stat.categories.join("、")}</p>}
      {stat.keywords.length > 0 && <p className="mt-1 break-words text-sm text-navy-sub">よく検索する言葉：{stat.keywords.join("、")}</p>}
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
            <th scope="col" className={NUMBER_HEAD}>回数</th>
            <th scope="col" className={NUMBER_HEAD}>結果0件</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {(showAll ? keywords : keywords.slice(0, KEYWORD_ROWS)).map((stat) => (
            <tr key={stat.keyword}>
              <th scope="row" className="break-all py-2.5 pr-2 text-left align-top font-normal text-[#092040]">{stat.keyword}</th>
              <td className={NUMBER_CELL}>{formatNumber(stat.deviceCount)}</td>
              <td className={NUMBER_CELL}>{formatNumber(stat.searchCount)}</td>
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

// どの学年の人が、何を探しているか
export default function SearchInsights({ insights }: { insights: SearchInsightsData | null }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <DetailCard
        title="学年"
        description={insights ? `直近1年に学年を選んで探した${formatNumber(insights.gradeDeviceCount)}人の内訳` : "直近1年"}
      >
        {!insights ? (
          <EmptyState message={LOAD_FAILED_MESSAGE} />
        ) : insights.gradeDeviceCount === 0 ? (
          <EmptyState />
        ) : (
          <ul className="divide-y divide-gray-100">
            {insights.grades.map((stat) => <GradeRow key={stat.grade} stat={stat} />)}
          </ul>
        )}
      </DetailCard>
      <DetailCard title="検索された言葉" description="直近1年・人数の多い順。「結果0件」は、探しても1件も出なかった回数です。">
        {insights ? <KeywordTable keywords={insights.keywords} /> : <EmptyState message={LOAD_FAILED_MESSAGE} />}
      </DetailCard>
    </div>
  );
}
