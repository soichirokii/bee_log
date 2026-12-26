"use client";

import { CHIP_PRESS_CLASS } from "@/constants/buttons";

type Props = {
  label: string;
  options: readonly string[];
  selected: readonly string[];
  onChange: (values: string[]) => void;
  multiple?: boolean;
  /** 選択肢の値と違う文字を出すとき */
  labelOf?: (option: string) => string;
};

export default function FilterOptions({ label, options, selected, onChange, multiple = true, labelOf = (option) => option }: Props) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-bold text-navy">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button key={option} type="button" aria-pressed={selected.includes(option)}
            onClick={() => onChange(selected.includes(option) ? selected.filter((value) => value !== option) : multiple ? [...selected, option] : [option])}
            className={`min-h-11 rounded-full border px-3 py-2 text-sm font-medium ${CHIP_PRESS_CLASS} ${selected.includes(option) ? "border-navy bg-navy text-white" : "border-line bg-surface text-navy hover:border-line-strong"}`}>
            {labelOf(option)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
