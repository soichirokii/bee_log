import Link from "next/link";
import ArrowCapsule from "@/app/components/ArrowCapsule";
import { NAVY_BUTTON_CLASS, OUTLINE_BUTTON_CLASS } from "@/constants/buttons";
import Image from "next/image";
import { LOGO_IMAGE } from "@/constants/site";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#FFFFF0] flex flex-col items-center justify-center px-6">
      <Link href="/" className="mb-8">
        <Image {...LOGO_IMAGE} alt="BEE log" className="h-12 w-auto" />
      </Link>
      <div className="text-6xl mb-4">🍯</div>
      <p className="text-[#092040]/40 font-bold text-sm mb-1">404</p>
      <h1 className="text-[#092040] text-2xl font-black mb-2">ページが見つかりません</h1>
      <p className="text-[#092040]/60 text-sm mb-8 text-center">
        お探しのページは移動または削除された可能性があります。
      </p>
      <div className="flex flex-col sm:flex-row gap-3">
        <Link
          href="/"
          className={NAVY_BUTTON_CLASS}
        >
          HOMEに戻る
          <ArrowCapsule tone="honey" />
        </Link>
        <Link
          href="/search"
          className={OUTLINE_BUTTON_CLASS}
        >
          活動を探す
        </Link>
      </div>
    </div>
  );
}
