"use client";

type Props = {
  label: string;
  options: readonly string[];
  selected: readonly string[];
  onChange: (values: string[]) => void;
  multiple?: boolean;
};

export default function FilterOptions({ label, options, selected, onChange, multiple = true }: Props) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-bold text-navy">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button key={option} type="button" aria-pressed={selected.includes(option)}
            onClick={() => onChange(selected.includes(option) ? selected.filter((value) => value !== option) : multiple ? [...selected, option] : [option])}
            className={`min-h-11 rounded-full border px-3 py-2 text-sm font-medium transition-colors ${selected.includes(option) ? "border-navy bg-navy text-white" : "border-line bg-surface text-navy hover:border-line-strong"}`}>
            {option}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
