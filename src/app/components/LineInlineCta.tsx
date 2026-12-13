import { LINE_BUTTON_CLASS } from "@/constants/buttons";
import LineIcon from "./LineIcon";
import LineLink from "./LineLink";

// スマホの記事ページ用の LINE 案内。ポップアップの代わりに本文の流れの中に置く。
export default function LineInlineCta({ activity }: { activity: { id: string; slug: string } }) {
  return (
    <section aria-labelledby="line-cta-heading" className="md:hidden mt-10 border-2 border-[#092040] rounded-2xl p-5">
      <h2 id="line-cta-heading" className="text-[#092040] font-black text-base mb-1">
        締切と新着をLINEで受け取る
      </h2>
      <p className="text-navy-sub text-sm mb-4">毎週金曜に、締切が近い活動と新しく載った活動をお届けします。</p>
      <LineLink placement="inline" activity={activity} className={LINE_BUTTON_CLASS}>
        <LineIcon />
        友だち追加する
      </LineLink>
    </section>
  );
}
