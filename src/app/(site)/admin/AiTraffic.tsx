"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AiLandingStat, AiSourceStat, AiTraffic as AiTrafficData, AiWeekPoint } from "@/lib/admin-stats";
import { SectionHeading } from "./AdminSummary";
import { AXIS_TICK, ChartTooltip, DetailCard, EmptyState } from "./ChartParts";
import {
  AI_LABELS,
  DEVICE_LABEL,
  GRID,
  NAVY,
  VISIT_LABEL,
  formatJstMonthDay,
  formatMonthDay,
  formatNumber,
} from "./metrics";

const TABLE_PREVIEW_ROWS = 10;
const NUMBER_CELL = "py-2.5 pl-3 text-right align-top tabular-nums";
const NUMBER_HEAD = "whitespace-nowrap pb-2 pl-3 text-right font-bold";
const formatWeek = (value: string | number) => `${formatMonthDay(value)}〜`;

function WeeklyChart({ weekly }: { weekly: AiWeekPoint[] }) {
  const max = Math.max(0, ...weekly.map((point) => point.visits));
  if (max === 0) return <EmptyState />;
  const yAxisWidth = Math.max(32, formatNumber(max).length * 8 + 12);
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={weekly} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="period"
            tickFormatter={formatMonthDay}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            minTickGap={20}
            interval="preserveStartEnd"
          />
          <YAxis
            width={yAxisWidth}
            allowDecimals={false}
            tickFormatter={formatNumber}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<ChartTooltip labelFormatter={formatWeek} />} cursor={{ stroke: GRID }} />
          <Line
            type="linear"
            dataKey="visits"
            name={VISIT_LABEL}
            stroke={NAVY}
            strokeWidth={2}
            dot={weekly.length <= 31 ? { r: 2, strokeWidth: 0, fill: NAVY } : false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function SourceList({ sources }: { sources: AiSourceStat[] }) {
  if (sources.length === 0) return null;
  return (
    <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#092040]">
      {sources.map((stat) => (
        <li key={stat.source} className="flex items-baseline gap-2">
          <span className="font-bold">{AI_LABELS[stat.source]}</span>
          <span className="tabular-nums">
            {formatNumber(stat.visitCount)}
            <span className="ml-0.5 text-xs text-navy-sub">{VISIT_LABEL}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function LandingTable({ landings }: { landings: AiLandingStat[] }) {
  const tableId = useId();
  const [showAll, setShowAll] = useState(false);
  if (landings.length === 0) return <EmptyState />;
  const visible = showAll ? landings : landings.slice(0, TABLE_PREVIEW_ROWS);
  return (
    <>
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <table id={tableId} className="w-full min-w-[560px] text-sm">
          <thead className="border-b border-gray-200 text-xs text-navy-sub">
            <tr>
              <th scope="col" className="pb-2 text-left font-bold">
                最初に開いたページ
              </th>
              <th scope="col" className="whitespace-nowrap pb-2 pl-3 text-left font-bold">
                流入元
              </th>
              <th scope="col" className={NUMBER_HEAD}>
                最後の訪問
              </th>
              <th scope="col" className={NUMBER_HEAD}>
                {VISIT_LABEL}
              </th>
              <th scope="col" className={NUMBER_HEAD}>
                {DEVICE_LABEL}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {visible.map((row) => (
              <tr key={`${row.source}|${row.path}`}>
                <td className="py-2.5 pr-2 align-top">
                  {row.isPublished ? (
                    <Link
                      href={row.path}
                      className="text-[#092040] underline decoration-[#092040]/30 underline-offset-4 transition-colors duration-fast ease-enter hover:decoration-[#092040]"
                    >
                      {row.title}
                    </Link>
                  ) : (
                    <span className="text-[#092040]">
                      {row.title}
                      <span className="ml-2 text-xs text-navy-sub">非公開</span>
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap py-2.5 pl-3 align-top text-[#092040]">{AI_LABELS[row.source]}</td>
                <td className={`${NUMBER_CELL} text-navy-sub`}>{formatJstMonthDay(row.lastSeenAt)}</td>
                <td className={NUMBER_CELL}>{formatNumber(row.visitCount)}</td>
                <td className={NUMBER_CELL}>{formatNumber(row.deviceCount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {landings.length > TABLE_PREVIEW_ROWS && (
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls={tableId}
          onClick={() => setShowAll((value) => !value)}
          className="mt-3 rounded-md border border-gray-200 px-3 py-1.5 text-sm font-bold text-[#092040] transition-colors duration-fast ease-enter hover:bg-gray-100"
        >
          {showAll ? `上位${TABLE_PREVIEW_ROWS}件だけ表示` : `全${formatNumber(landings.length)}件を表示`}
        </button>
      )}
    </>
  );
}

export default function AiTraffic({ traffic }: { traffic: AiTrafficData }) {
  return (
    <section aria-labelledby="ai-heading" className="space-y-4">
      <SectionHeading
        id="ai-heading"
        step="④"
        title="AI からの流入"
        description="ChatGPT・Perplexity・Gemini・Copilot・Claude の回答にあるリンクから来た訪問です。"
      />

      <DetailCard title="週ごとの訪問" description="AI 全体の訪問（月曜始まり・日本時間）と、流入元ごとの合計（直近1年）。">
        <WeeklyChart weekly={traffic.weekly} />
        <SourceList sources={traffic.sources} />
      </DetailCard>

      <DetailCard
        title="引用されたページ"
        description="AI から来た人が最初に開いたページ。AI がどのページを答えに使っているかの目安になります（直近1年・訪問の多い順）。"
      >
        <LandingTable landings={traffic.landings} />
      </DetailCard>

      <ul className="list-disc space-y-1 pl-5 text-xs text-navy-sub">
        <li>来る前のサイト（参照元）か、リンクに付いた utm_source で判定しています。どちらもないアプリからの訪問は数えられません。</li>
        <li>Google の AI による概要から来た人は、ふつうの Google 検索と見分けられないので入っていません。</li>
        <li>数え始めは、記録を始めた日からです（ビューを足す前の記録もさかのぼって数えます）。1年より前の分は消えます。</li>
      </ul>
    </section>
  );
}
