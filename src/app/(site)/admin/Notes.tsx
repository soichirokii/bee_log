// 数字の数え方の注意。ふだんは畳んでおき、気になったときだけ開く
export default function Notes({ children }: { children: React.ReactNode }) {
  return (
    <details className="group text-sm text-navy-sub">
      <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded py-1 font-bold transition-colors duration-fast ease-enter hover:text-[#092040] [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="text-xs transition-transform duration-fast ease-enter group-open:rotate-90 motion-reduce:transition-none"
        >
          ▶
        </span>
        数え方の注意
      </summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed">{children}</ul>
    </details>
  );
}
