"use client";

import { EMPTY_MESSAGE, GRAY_DARK, formatNumber } from "./metrics";

// /admin のグラフと表で共通に使う部品

export const RANGES = [
  { label: "7日", value: 7 },
  { label: "30日", value: 30 },
  { label: "90日", value: 90 },
  { label: "全期間", value: 0 },
] as const;
export const AXIS_TICK = { fill: GRAY_DARK, fontSize: 12 };

type TooltipEntry = { dataKey?: string | number; name?: string; value?: number | string; color?: string };

export function ChartTooltip({
  active,
  payload,
  label,
  labelFormatter,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  labelFormatter?: (value: string | number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="max-w-[260px] rounded-md border border-gray-200 bg-white px-3 py-2 text-xs shadow-sm">
      {label !== undefined && label !== "" && (
        <p className="mb-1 font-bold text-[#092040]">{labelFormatter ? labelFormatter(label) : label}</p>
      )}
      {payload.map((entry, index) => (
        <p key={String(entry.dataKey ?? index)} className="flex items-center gap-2 text-navy-sub">
          <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: entry.color }} aria-hidden="true" />
          <span>{entry.name}</span>
          <span className="ml-auto pl-3 font-bold tabular-nums text-[#092040]">
            {typeof entry.value === "number" ? formatNumber(entry.value) : entry.value}
          </span>
        </p>
      ))}
    </div>
  );
}

export function DetailCard({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-lg border border-gray-200 bg-white p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-[#092040]">{title}</h3>
          <p className="mt-0.5 text-sm text-navy-sub">{description}</p>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ message = EMPTY_MESSAGE }: { message?: string }) {
  return <p className="py-10 text-center text-sm text-navy-sub">{message}</p>;
}

// 表の続きを開く・閉じるボタン。previewLabel は閉じたときに出る範囲（"上位10件" など）
export function ShowAllButton({
  tableId,
  showAll,
  onToggle,
  total,
  previewLabel,
}: {
  tableId: string;
  showAll: boolean;
  onToggle: () => void;
  total: number;
  previewLabel: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={showAll}
      aria-controls={tableId}
      onClick={onToggle}
      className="mt-3 rounded-md border border-gray-200 px-3 py-1.5 text-sm font-bold text-[#092040] transition-colors duration-fast ease-enter hover:bg-gray-100"
    >
      {showAll ? `${previewLabel}だけ表示` : `全${formatNumber(total)}件を表示`}
    </button>
  );
}

export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex shrink-0 rounded-md border border-gray-200 bg-white p-0.5">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`rounded px-3 py-1 text-sm font-bold transition-colors duration-fast ease-enter ${
              active ? "bg-[#092040] text-white" : "text-navy-sub hover:bg-gray-100"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
