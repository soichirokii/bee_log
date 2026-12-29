"use client";

import { Fragment, useId, useState, type ReactNode } from "react";
import type { GradeSearchStat, KeywordStat, SearchInsights as Insights, SearchLog, SearchLogActivity, SearchStep, SearchVisit } from "@/lib/admin-stats";
import ActivityTitle from "./ActivityTitle";
import { DetailCard, EmptyState, Segmented, ShowAllButton } from "./ChartParts";
import { LOAD_FAILED_MESSAGE, NAVY, formatJstDateTime, formatNumber, postHref } from "./metrics";

const KEYWORD_ROWS = 8;
const VISIT_ROWS = 5;
const MISSING_KEYWORDS = 3;
const RANGE_LABELS: Record<number, string> = { 30: "30日", 90: "90日", 0: "1年" };
const NUMBER_CELL = "whitespace-nowrap py-2 pl-4 text-right tabular-nums";
const NUMBER_HEAD = "whitespace-nowrap pb-2 pl-4 text-right font-bold";
const CHIP_CLASS = "rounded-full border border-gray-200 px-2.5 py-0.5";

// ふだんは畳んでおく、細かい数字のまとまり
export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-bold text-[#092040] transition-colors duration-fast ease-enter hover:bg-gray-100 [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="text-xs transition-transform duration-fast ease-enter group-open:rotate-90 motion-reduce:transition-none">
          ▶
        </span>
        {summary}
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

function Highlight({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="min-w-0 p-4">
      <dt className="text-sm text-[#092040]">{label}</dt>
      <dd className="mt-1 break-words text-xl font-bold text-[#092040]">{value}</dd>
      <dd className="mt-0.5 text-sm text-[#092040]">{note}</dd>
    </div>
  );
}

// いちばん知りたいことを、数字を読み比べなくても分かるように言葉で出す
function Highlights({ insights }: { insights: Insights }) {
  const topGrade = [...insights.grades].sort((a, b) => b.deviceCount - a.deviceCount)[0];
  const topCategory = insights.categories.at(0);
  const missing = insights.keywords.filter((stat) => stat.zeroResultCount > 0).sort((a, b) => b.zeroResultCount - a.zeroResultCount);
  const none = { value: "まだなし", note: "この期間の記録がありません" };
  return (
    <dl className="grid divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      <Highlight
        label="いちばん多い学年"
        {...(topGrade.deviceCount > 0 ? { value: topGrade.grade, note: `学年を選んだ人の${Math.round(topGrade.share)}%` } : none)}
      />
      <Highlight
        label="いちばん人気のカテゴリ"
        {...(topCategory ? { value: topCategory.category, note: `カテゴリを選んだ人の${Math.round(topCategory.share)}%` } : none)}
      />
      <Highlight
        label="検索しても出なかった言葉"
        value={missing.length > 0 ? missing.slice(0, MISSING_KEYWORDS).map((stat) => stat.keyword).join("、") : "なし"}
        note={missing.length > 0 ? "次に載せる活動のヒント" : "どの検索でも活動が出ています"}
      />
    </dl>
  );
}

function ShareBars({ rows }: { rows: { name: string; share: number; deviceCount: number }[] }) {
  if (rows.every((row) => row.deviceCount === 0)) return <EmptyState />;
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm text-[#092040]">
            <span className="font-bold">{row.name}</span>
            <span className="tabular-nums">
              <span className="font-bold">{Math.round(row.share)}%</span>（{formatNumber(row.deviceCount)}人）
            </span>
          </div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-sm bg-gray-100" aria-hidden="true">
            <div className="h-full rounded-sm" style={{ width: `${row.share}%`, background: NAVY }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function GradeDetails({ grades }: { grades: GradeSearchStat[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {grades.filter((stat) => stat.deviceCount > 0).map((stat) => (
        <DetailCard key={stat.grade} title={stat.grade} description={`${formatNumber(stat.deviceCount)}人`}>
          <dl className="space-y-3 text-sm text-[#092040]">
            {[
              ["記事を開いた人", `${Math.round(stat.openRate)}%`],
              ["応募ボタンを押した人", `${Math.round(stat.applyRate)}%`],
              ["よく選ぶカテゴリ", stat.categories.join("、") || "なし"],
              ["よく検索する言葉", stat.keywords.join("、") || "なし"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="break-words font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </DetailCard>
      ))}
    </div>
  );
}

function KeywordTable({ keywords }: { keywords: KeywordStat[] }) {
  const tableId = useId();
  const [showAll, setShowAll] = useState(false);
  if (keywords.length === 0) return <EmptyState />;
  return (
    <>
      <table id={tableId} className="w-full text-sm text-[#092040]">
        <thead className="border-b border-gray-200 text-xs">
          <tr>
            <th scope="col" className="pb-2 text-left font-bold">言葉</th>
            <th scope="col" className={NUMBER_HEAD}>検索した人</th>
            <th scope="col" className={NUMBER_HEAD}>記事を開いた</th>
            <th scope="col" className={NUMBER_HEAD}>結果が0件</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {(showAll ? keywords : keywords.slice(0, KEYWORD_ROWS)).map((stat) => (
            <tr key={stat.keyword}>
              <th scope="row" className="break-all py-2 text-left font-bold">{stat.keyword}</th>
              <td className={NUMBER_CELL}>{formatNumber(stat.deviceCount)}人</td>
              <td className={NUMBER_CELL}>{formatNumber(stat.openCount)}回</td>
              <td className={NUMBER_CELL}>
                {stat.zeroResultCount > 0 && <span className="rounded bg-[#FCBC2A] px-1.5 py-0.5 font-bold">{formatNumber(stat.zeroResultCount)}回</span>}
              </td>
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
  if (step.kind === "apply") return <span className="rounded-full bg-[#092040] px-2.5 py-0.5 font-bold text-white">応募ボタン</span>;
  if (step.kind === "open") {
    const activity = activities[step.activityId];
    return activity ? <ActivityTitle title={activity.title} href={postHref(activity.slug)} status={activity.status} /> : null;
  }
  const label = step.kind === "search" ? `「${step.keyword}」を検索` : step.conditions.join("・") || "条件を外した";
  const isEmpty = step.resultCount === 0;
  return (
    <span className={isEmpty ? "rounded-full bg-[#FCBC2A] px-2.5 py-0.5" : CHIP_CLASS}>
      {label}
      {isEmpty && <span className="ml-1 font-bold">0件</span>}
    </span>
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
          <li key={index} className="gap-4 py-3 text-sm text-[#092040] first:pt-0 sm:flex">
            <p className="shrink-0 tabular-nums sm:w-32 sm:pt-0.5">
              {formatJstDateTime(visit.startedAt)}
              {visit.from && <span className="ml-2 break-all sm:ml-0 sm:block">{visit.from}</span>}
            </p>
            <p className="mt-2 flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1.5 sm:mt-0">
              {visit.steps.map((step, stepIndex) => (
                <Fragment key={stepIndex}>
                  {stepIndex > 0 && <span aria-hidden="true">→</span>}
                  <span className="min-w-0 break-words"><Step step={step} activities={activities} /></span>
                </Fragment>
              ))}
            </p>
          </li>
        ))}
      </ul>
      {visits.length > VISIT_ROWS && (
        <ShowAllButton tableId={listId} showAll={showAll} onToggle={() => setShowAll((value) => !value)} total={visits.length} previewLabel={`新しい${VISIT_ROWS}件`} />
      )}
    </>
  );
}

// どの学年の人が、何を探して、どの記事を開いたか。上ほど大事なもの、細かい数字は畳む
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
          label="期間"
          options={log.ranges.map((range) => ({ label: RANGE_LABELS[range.days], value: range.days }))}
          value={days}
          onChange={setDays}
        />
      </div>
      <Highlights insights={insights} />
      <div className="grid gap-4 lg:grid-cols-2">
        <DetailCard title="学年" description={`学年を選んだ${formatNumber(insights.gradeDeviceCount)}人のうち`}>
          <ShareBars rows={insights.grades.map((stat) => ({ ...stat, name: stat.grade }))} />
        </DetailCard>
        <DetailCard title="カテゴリ" description={`カテゴリを選んだ${formatNumber(insights.categoryDeviceCount)}人のうち`}>
          <ShareBars rows={insights.categories.map((stat) => ({ ...stat, name: stat.category }))} />
        </DetailCard>
      </div>
      <DetailCard title="検索された言葉" description="検索した人の多い順">
        <KeywordTable keywords={insights.keywords} />
      </DetailCard>
      <DetailCard title="探し方のログ" description="1行が1回の訪問で、左から順にしたことです。新しい順。">
        <VisitList visits={log.visits} activities={log.activities} />
      </DetailCard>
      {insights.gradeDeviceCount > 0 && (
        <Disclosure summary="学年ごとのくわしい数字">
          <GradeDetails grades={insights.grades} />
        </Disclosure>
      )}
    </>
  );
}
