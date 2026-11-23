import Link from "next/link";
import ArrowCapsule from "./ArrowCapsule";

// 「もっと見る」系のリンク。文字に飾りは付けず、右の矢印カプセルだけが hover で動く。
// 見た目は「View more」だけにして、行き先（label）は読み上げと検索エンジン向けに見えない文字で添える
// （同じ「View more」が別の行き先に並んでも、どこへ行くリンクか伝わるように）
export default function ViewMoreButton({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-3 rounded-full text-sm font-bold text-[#092040] whitespace-nowrap">
      View more
      <span className="sr-only">：{label}</span>
      <ArrowCapsule />
    </Link>
  );
}
