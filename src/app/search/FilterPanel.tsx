"use client";

import FilterOptions from "../components/FilterOptions";
import FreeOnlySwitch from "../components/FreeOnlySwitch";
import { FORMATS, GRADES } from "@/constants/categories";
import { monthOptionLabel, type DeadlineMonth } from "@/lib/deadline-months";
import type { SearchFilters } from "@/lib/search-filters";

type Props = {
  filters: SearchFilters;
  categoryOptions: string[];
  months: DeadlineMonth[];
  onChange: (patch: Partial<SearchFilters>) => void;
};

// 探すページの左に置く絞り込み（PC）
export default function FilterPanel({ filters, categoryOptions, months, onChange }: Props) {
  return (
    <div className="space-y-5 bg-[#FFFFF0] p-5">
      <h2 className="-mb-1 text-lg font-bold text-navy">絞り込み検索</h2>
      {months.length > 0 && (
        <FilterOptions
          label="締切の月"
          options={months.map(({ month }) => month)}
          labelOf={(month) => monthOptionLabel(month, months)}
          selected={filters.month ? [filters.month] : []}
          multiple={false}
          onChange={([month = ""]) => onChange({ month })}
        />
      )}
      <FilterOptions label="カテゴリ" options={categoryOptions} selected={filters.categories} onChange={(categories) => onChange({ categories })} />
      <FilterOptions label="対象学年" options={GRADES} selected={filters.grades} onChange={(grades) => onChange({ grades })} />
      <FilterOptions label="形式" options={FORMATS} selected={filters.formats} multiple={false} onChange={(formats) => onChange({ formats })} />
      <FreeOnlySwitch checked={filters.freeOnly} onChange={(freeOnly) => onChange({ freeOnly })} />
    </div>
  );
}
