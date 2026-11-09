import Link from "next/link";
import ArrowCapsule from "./ArrowCapsule";

// 「もっと見る」系のリンク。文字に飾りは付けず、右の矢印カプセルだけが hover で動く
export default function ViewMoreButton({ href }: { href: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-3 rounded-full text-sm font-bold text-[#092040] whitespace-nowrap">
      View more
      <ArrowCapsule />
    </Link>
  );
}
