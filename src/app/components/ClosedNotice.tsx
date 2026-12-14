import Link from "next/link";
import { LINE_BUTTON_CLASS } from "@/constants/buttons";
import { formatJstDate } from "@/lib/date";
import LineIcon from "./LineIcon";
import LineLink from "./LineLink";

// 案内の下に並ぶ文字リンク（募集中の活動・主催者のサイト）
const TEXT_LINK_CLASS = "text-sm font-bold text-[#092040] underline underline-offset-4 text-center text-link";

type Props = {
  activity: { id: string; slug: string };
  deadline: string | null;
  recruitSeason: string;
  // 主催者のサイト（毎年開催の記事で、応募URLをそのまま使えるときだけ渡す。official-url.ts）
  officialUrl?: string | null;
  // 募集中の活動への導線（同じカテゴリに募集中の活動があればそのカテゴリの一覧、なければ探すページ）
  openListing: { href: string; label: string };
  // 毎年開催ではない活動（締切後に非公開になり、リンクから来た人のために残している記事）。
  // 「次回」があるとは限らないので、次回の案内の文言を出さない
  isOneOff?: boolean;
};

// 締切後も残す記事（毎年開催と、締切後に非公開になった記事）の案内。検索から来た人が「もう応募できない」で行き止まりにならないよう、
// 前回の情報であることを先に伝え、次回の通知（LINE）・募集中の活動・主催者のサイト（結果や次回の発表）へつなぐ
export default function ClosedNotice({ activity, deadline, recruitSeason, officialUrl, openListing, isOneOff = false }: Props) {
  return (
    <section aria-labelledby="closed-notice-heading" className="border-2 border-[#092040] rounded-2xl p-5 md:p-6 mb-8">
      <h2 id="closed-notice-heading" className="text-[#092040] font-black text-lg mb-2">
        今回の募集は終了しました
      </h2>
      <p className="text-navy-sub text-sm leading-relaxed">
        {isOneOff
          ? `${deadline ? `このページは${formatJstDate(deadline)}締切の募集情報です。` : ""}新しく載った活動と締切が近い活動は、LINEで毎週お知らせしています。`
          : `${deadline ? `このページは前回（${formatJstDate(deadline)}締切）の募集情報です。` : "このページは前回の募集情報です。"}次回の募集が始まったら、LINEでお知らせします。`}
      </p>
      {!isOneOff && recruitSeason && (
        <p className="text-sm font-bold text-[#092040] mt-3">次回の目安：{recruitSeason}</p>
      )}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-x-6 mt-5">
        <LineLink placement="closed" activity={activity} className={`${LINE_BUTTON_CLASS} sm:w-auto sm:px-7`}>
          <LineIcon />
          {isOneOff ? "LINEで新着を受け取る" : "LINEで通知を受け取る"}
        </LineLink>
        {/* 文字リンクはまとめて折り返す（LINE ボタンの横に入りきらないときは2つそろって次の行へ） */}
        <div className="self-center sm:self-auto flex flex-wrap items-center justify-center sm:justify-start gap-x-6 gap-y-3">
          <Link href={openListing.href} className={TEXT_LINK_CLASS}>
            {openListing.label}
          </Link>
          {officialUrl && (
            <a href={officialUrl} target="_blank" rel="noopener noreferrer" className={TEXT_LINK_CLASS}>
              主催者のサイトを見る
              <span className="sr-only">（新しいタブで開きます）</span>
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
