import { REGIONAL_DEADLINE_GROUPS } from "@/lib/regional-deadline";

export default function RegionalDeadlineNotice() {
  return (
    <section className="mb-8 rounded-card border border-line bg-surface p-4 text-sm text-navy">
      <h2 className="font-bold mb-3">地域ごとに応募締切が異なります</h2>
      <p className="mb-3">高校のある都道府県を確認してください。時刻はすべて日本時間・必着です。12月1日13時以降、同日締切の地域には応募できません。</p>
      <dl className="space-y-3">
        {REGIONAL_DEADLINE_GROUPS.map((group) => (
          <div key={group.deadline}>
            <dt className="font-bold">{group.deadline}</dt>
            <dd className="mt-1">{group.regions}</dd>
          </div>
        ))}
      </dl>
      <a className="mt-3 inline-block underline" href="https://sdgs.ac/entryform" target="_blank" rel="noopener noreferrer">公式の地域別募集・締切を確認する</a>
    </section>
  );
}
