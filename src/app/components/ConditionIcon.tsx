export type ConditionIconName = "grade" | "format" | "region" | "fee";

export default function ConditionIcon({ name }: { name: ConditionIconName }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {name === "grade" ? <><path d="m2 9 10-5 10 5-10 5-10-5Z" /><path d="M6 11v6c4 3 8 3 12 0v-6M22 9v7" /></>
    : name === "format" ? <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></>
    : name === "region" ? <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>
    : <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="m8 8 4 4 4-4M12 12v6M8 12h8M8 15h8" /></>}
  </svg>;
}
