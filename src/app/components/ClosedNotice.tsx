import Link from "next/link";
import { LINE_URL } from "@/lib/site-links";
import { LINE_BUTTON_CLASS } from "@/constants/buttons";
import { formatJstDate } from "@/lib/date";
import LineIcon from "./LineIcon";

type Props = {
  deadline: string | null;
  recruitSeason: string;
};

// 締切後も残す記事（毎年開催）の案内。検索から来た人が「もう応募できない」で行き止まりにならないよう、
// 前回の情報であることを先に伝え、次回の通知（LINE）と募集中の活動へつなぐ
export default function ClosedNotice({ deadline, recruitSeason }: Props) {
  return (
    <section aria-labelledby="closed-notice-heading" className="border-2 border-[#092040] rounded-2xl p-5 md:p-6 mb-8">
      <h2 id="closed-notice-heading" className="text-[#092040] font-black text-lg mb-2">
        今回の募集は終了しました
      </h2>
      <p className="text-gray-600 text-sm leading-relaxed">
        {deadline
          ? `このページは前回（${formatJstDate(deadline)}締切）の募集情報です。`
          : "このページは前回の募集情報です。"}
        次回の募集が始まったら、LINEでお知らせします。
      </p>
      {recruitSeason && (
        <p className="text-sm font-bold text-[#092040] mt-3">次回の目安：{recruitSeason}</p>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 mt-5">
        <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className={`${LINE_BUTTON_CLASS} sm:w-auto sm:px-8`}>
          <LineIcon />
          LINEで通知を受け取る
        </a>
        <Link
          href="/search"
          className="text-sm font-bold text-[#092040] underline underline-offset-4 text-center transition-opacity duration-fast [@media(hover:hover)]:hover:opacity-70"
        >
          募集中の活動を探す
        </Link>
      </div>
    </section>
  );
}
