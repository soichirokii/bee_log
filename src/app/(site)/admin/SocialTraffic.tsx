"use client";

import { Fragment, useId, useState } from "react";
import {
  Bar,
  BarChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SOCIAL_SOURCES } from "@/lib/admin-constants";
import type {
  SocialCampaignStat,
  SocialContentStat,
  SocialPoint,
  SocialTraffic as SocialTrafficData,
} from "@/lib/admin-stats";
import ActivityTitle from "./ActivityTitle";
import Notes from "./Notes";
import { SectionHeading } from "./AdminSummary";
import { AXIS_TICK, ChartTooltip, DetailCard, EmptyState, Segmented } from "./ChartParts";
import {
  DEVICE_LABEL,
  FILTER_COLOR,
  GRAY_DARK,
  METRICS,
  NAVY,
  NO_UTM_VALUE_LABEL,
  SOCIAL_COLORS,
  SOCIAL_LABELS,
  VISIT_LABEL,
  formatJstMonthDay,
  formatMonthDay,
  formatNumber,
  postHref,
} from "./metrics";

const UNITS = [
  { label: "日", value: "day" },
  { label: "週", value: "week" },
] as const;
type Unit = (typeof UNITS)[number]["value"];

const TABLE_PREVIEW_ROWS = 10;
const VISIT_PREVIEW_ROWS = 5;
const BAR_ROW_HEIGHT = 44;
const BAR_LABEL_WIDTH = 120;

const NUMBER_CELL = "py-2.5 pl-3 text-right align-top tabular-nums";

const NUMBER_HEAD = "whitespace-nowrap pb-2 pl-3 text-right font-bold";

const valueOrNone = (value: string) => value || NO_UTM_VALUE_LABEL;
const formatWeek = (value: string | number) => `${formatMonthDay(value)}〜`;

// 1日に数件なので、折れ線ではなく数字の表で出す。訪問のなかった日・週は並べない
function VisitTable({ daily, weekly }: { daily: SocialPoint[]; weekly: SocialPoint[] }) {
  const tableId = useId();
  const [unit, setUnit] = useState<Unit>("week");
  const [showAll, setShowAll] = useState(false);
  const rows = (unit === "week" ? weekly : daily)
    .filter((point) => SOCIAL_SOURCES.some((source) => point[`${source}_visits`] > 0 || point[`${source}_devices`] > 0))
    .reverse();
  const visible = showAll ? rows : rows.slice(0, VISIT_PREVIEW_ROWS);

  return (
    <DetailCard
      title="訪問の数"
      description={`${unit === "week" ? "週ごと（月曜始まり）" : "日ごと"}・新しい順。訪問がなかった${unit === "week" ? "週" : "日"}は出していません。`}
      aside={<Segmented label="集計の単位" options={UNITS} value={unit} onChange={setUnit} />}
    >
      {rows.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <table id={tableId} className="w-full text-sm">
            <thead className="border-b border-gray-200 text-xs text-navy-sub">
              <tr>
                <th scope="col" className="pb-2 text-left font-bold">
                  {unit === "week" ? "週" : "日"}
                </th>
                {SOCIAL_SOURCES.map((source) => (
                  <th key={source} scope="col" className={NUMBER_HEAD}>
                    {SOCIAL_LABELS[source]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visible.map((point) => (
                <tr key={point.period}>
                  <th scope="row" className="py-2.5 text-left align-top font-normal tabular-nums text-[#092040]">
                    {unit === "week" ? formatWeek(point.period) : formatMonthDay(point.period)}
                  </th>
                  {SOCIAL_SOURCES.map((source) => (
                    <td key={source} className={NUMBER_CELL}>
                      <span className="font-bold">{formatNumber(point[`${source}_visits`])}</span>
                      <span className="ml-1.5 text-xs text-navy-sub">
                        {formatNumber(point[`${source}_devices`])}
                        {DEVICE_LABEL}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > VISIT_PREVIEW_ROWS && (
            <button
              type="button"
              aria-expanded={showAll}
              aria-controls={tableId}
              onClick={() => setShowAll((value) => !value)}
              className="mt-3 rounded-md border border-gray-200 px-3 py-1.5 text-sm font-bold text-[#092040] transition-colors duration-fast ease-enter hover:bg-gray-100"
            >
              {showAll ? `新しい${VISIT_PREVIEW_ROWS}件だけ表示` : `全${formatNumber(rows.length)}件を表示`}
            </button>
          )}
        </>
      )}
    </DetailCard>
  );
}

function CampaignBars({ campaigns }: { campaigns: SocialCampaignStat[] }) {
  if (campaigns.length === 0) return <EmptyState />;
  // X のあとに Instagram。それぞれ訪問の多い順（ビューの並びのまま）
  const data = SOCIAL_SOURCES.flatMap((source) =>
    campaigns
      .filter((stat) => stat.source === source)
      .map((stat) => ({
        name: `${SOCIAL_LABELS[source]}・${valueOrNone(stat.campaign)}`,
        visits: stat.visitCount,
        devices: stat.deviceCount,
      })),
  );
  const max = Math.max(...data.map((datum) => datum.visits));
  return (
    <div className="w-full" style={{ height: data.length * BAR_ROW_HEIGHT + 40 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 0, right: formatNumber(max).length * 8 + 12, left: 0, bottom: 0 }}
          barCategoryGap={8}
          barGap={2}
        >
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={BAR_LABEL_WIDTH}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            interval={0}
          />
          <Tooltip cursor={{ fill: "rgba(9,32,64,0.04)" }} content={<ChartTooltip />} />
          <Legend
            iconType="square"
            wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
            formatter={(value) => <span style={{ color: GRAY_DARK }}>{value}</span>}
          />
          <Bar dataKey="visits" name={VISIT_LABEL} fill={NAVY} radius={[0, 2, 2, 0]} isAnimationActive={false} />
          <Bar dataKey="devices" name={DEVICE_LABEL} fill={FILTER_COLOR} radius={[0, 2, 2, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}


function ContentActivities({ row }: { row: SocialContentStat }) {
  if (row.activities.length === 0) {
    return <p className="text-sm text-navy-sub">この投稿から来た人は、まだ記事を開いていません。</p>;
  }
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">
        {SOCIAL_LABELS[row.source]}・{valueOrNone(row.campaign)}・{valueOrNone(row.content)}から来た人が見た記事
      </caption>
      <thead className="text-xs text-navy-sub">
        <tr>
          <th scope="col" className="pb-1.5 text-left font-bold">
            見た記事
          </th>
          <th scope="col" className={NUMBER_HEAD}>
            {METRICS.page_view.label}
          </th>
          <th scope="col" className={NUMBER_HEAD}>
            {DEVICE_LABEL}
          </th>
          <th scope="col" className={NUMBER_HEAD}>
            {METRICS.apply_click.label}
          </th>
        </tr>
      </thead>
      <tbody>
        {row.activities.map((activity) => (
          <tr key={activity.activityId}>
            <td className="py-1.5 pr-2 align-top">
              <ActivityTitle title={activity.title} href={postHref(activity.slug)} status={activity.status} />
            </td>
            <td className="py-1.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.pageViewCount)}</td>
            <td className="py-1.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.deviceCount)}</td>
            <td className="py-1.5 pl-3 text-right align-top tabular-nums">{formatNumber(activity.applyClickCount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ContentTable({ contents }: { contents: SocialContentStat[] }) {
  const tableId = useId();
  const [showAll, setShowAll] = useState(false);
  const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(new Set());
  const visible = showAll ? contents : contents.slice(0, TABLE_PREVIEW_ROWS);

  const toggle = (key: string) =>
    setOpenKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  if (contents.length === 0) return <EmptyState />;
  return (
    <>
      <div className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <table id={tableId} className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-gray-200 text-xs text-navy-sub">
            <tr>
              <th scope="col" className="pb-2 text-left font-bold">
                流入元・campaign・content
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
              <th scope="col" className={NUMBER_HEAD}>
                {METRICS.page_view.label}
              </th>
              <th scope="col" className={NUMBER_HEAD}>
                {METRICS.apply_click.label}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {visible.map((row, index) => {
              const key = JSON.stringify([row.source, row.campaign, row.content]);
              const open = openKeys.has(key);
              const detailId = `${tableId}-detail-${index}`;
              return (
                <Fragment key={key}>
                  <tr>
                    <td className="py-2.5 pr-2 align-top">
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={detailId}
                        onClick={() => toggle(key)}
                        className="group flex items-start gap-2 rounded text-left font-bold text-[#092040]"
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 inline-block w-3 shrink-0 text-xs text-navy-sub transition-transform duration-fast ease-enter motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
                        >
                          ▶
                        </span>
                        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                          <span className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 shrink-0 rounded-sm"
                              style={{ background: SOCIAL_COLORS[row.source] }}
                              aria-hidden="true"
                            />
                            {SOCIAL_LABELS[row.source]}
                          </span>
                          <span className="font-normal text-navy-sub">{valueOrNone(row.campaign)}</span>
                          <span className="underline decoration-[#092040]/30 underline-offset-4 transition-colors duration-fast ease-enter group-hover:decoration-[#092040]">
                            {valueOrNone(row.content)}
                          </span>
                          <span className="sr-only">。見た記事を{open ? "閉じる" : "開く"}</span>
                        </span>
                      </button>
                    </td>
                    <td className={`${NUMBER_CELL} text-navy-sub`}>{formatJstMonthDay(row.lastSeenAt)}</td>
                    <td className={NUMBER_CELL}>{formatNumber(row.visitCount)}</td>
                    <td className={NUMBER_CELL}>{formatNumber(row.deviceCount)}</td>
                    <td className={NUMBER_CELL}>{formatNumber(row.pageViewCount)}</td>
                    <td className={NUMBER_CELL}>{formatNumber(row.applyClickCount)}</td>
                  </tr>
                  <tr id={detailId} hidden={!open}>
                    <td colSpan={6} className="bg-[#092040]/[0.03] px-3 py-3 sm:pl-8">
                      <ContentActivities row={row} />
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {contents.length > TABLE_PREVIEW_ROWS && (
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls={tableId}
          onClick={() => setShowAll((value) => !value)}
          className="mt-3 rounded-md border border-gray-200 px-3 py-1.5 text-sm font-bold text-[#092040] transition-colors duration-fast ease-enter hover:bg-gray-100"
        >
          {showAll ? `新しい${TABLE_PREVIEW_ROWS}件だけ表示` : `全${formatNumber(contents.length)}件を表示`}
        </button>
      )}
    </>
  );
}

export default function SocialTraffic({ traffic }: { traffic: SocialTrafficData }) {
  return (
    <section aria-labelledby="social-heading" className="space-y-4">
      <SectionHeading
        id="social-heading"
        title="X と Instagram"
        description="utm 付きのリンクから来た訪問"
      />

      <VisitTable daily={traffic.daily} weekly={traffic.weekly} />

      <DetailCard
        title="リンクの種類（campaign）別"
        description="X は投稿の型、Instagram はプロフィール（bio）・ストーリーズ（story）・QR ごとの訪問（直近1年）。"
      >
        <CampaignBars campaigns={traffic.campaigns} />
      </DetailCard>

      <DetailCard
        title="投稿（content）別"
        description="直近1年・新しい順。行を押すと、見た記事が出ます。"
      >
        <ContentTable contents={traffic.contents} />
      </DetailCard>

      <Notes>
        <li>
          {VISIT_LABEL}はタブを開いた回数、{DEVICE_LABEL}は来た端末の数です。アプリ内ブラウザと Safari
          は別の端末として数えるので、{DEVICE_LABEL}は実際の人数より少し多めに出ます。
        </li>
        <li>閲覧と応募クリックは、utm 付きのリンクから来たタブの中で起きたものだけです。</li>
        <li>/admin を開いた端末からは記録しません。自分でリンクを試しても数に入りません。</li>
        <li>数え始めは、この集計を本番に反映した日からです。1年より前の分は消えます。</li>
      </Notes>
    </section>
  );
}
