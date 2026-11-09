import { LINE_URL } from "@/lib/site-links";
import LineIcon from "./LineIcon";

// スマホの記事ページ用の LINE 案内。ポップアップの代わりに本文の流れの中に置く。
export default function LineInlineCta() {
  return (
    <section aria-labelledby="line-cta-heading" className="md:hidden mt-10 border-2 border-[#092040] rounded-2xl p-5">
      <h2 id="line-cta-heading" className="text-[#092040] font-black text-base mb-1">
        締切と新着をLINEで受け取る
      </h2>
      <p className="text-gray-600 text-sm mb-4">毎週金曜に、締切が近い活動と新しく載った活動をお届けします。</p>
      <a
        href={LINE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 w-full rounded-full bg-[#06C755] text-white font-bold text-sm py-3 transition-opacity duration-fast [@media(hover:hover)]:hover:opacity-90"
      >
        <LineIcon />
        友だち追加する
      </a>
    </section>
  );
}
