import { LINE_URL } from "@/lib/site-links";
import { LINE_BUTTON_CLASS } from "@/constants/buttons";
import LineIcon from "./LineIcon";

// 本文の流れに置く LINE 案内。記事ではスマホのみ、トップ・検索では全幅で使う。
export default function LineInlineCta({ mobileOnly = true }: { mobileOnly?: boolean }) {
  return (
    <section aria-labelledby="line-cta-heading" className={`${mobileOnly ? "md:hidden" : ""} mt-10 border-2 border-[#092040] rounded-2xl p-5`}>
      <h2 id="line-cta-heading" className="text-[#092040] font-black text-base mb-1">
        締切と新着をLINEで受け取る
      </h2>
      <p className="text-navy-sub text-sm mb-4">毎週金曜に、締切が近い活動と新しく載った活動をお届けします。</p>
      <a
        href={LINE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={LINE_BUTTON_CLASS}
      >
        <LineIcon />
        友だち追加する
      </a>
    </section>
  );
}
