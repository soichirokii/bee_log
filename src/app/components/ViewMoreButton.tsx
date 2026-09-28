import Link from "next/link";

// ステッカー風「VIEW MORE」ボタン。白フチ+Navy輪郭+ハードシャドウで貼ったシール感を出す（傾きなし・水平）。
export default function ViewMoreButton({ href, mobile = false }: { href: string; mobile?: boolean }) {
  return (
    <Link
      href={href}
      className={`group inline-flex items-center gap-1 rounded-full bg-[#FCBC2A] text-[#092040] font-black px-4 py-1.5 border-[3px] border-white shadow-[0_0_0_2px_#092040,3px_4px_0_rgba(9,32,64,0.9)] transition-transform duration-200 ease-out motion-reduce:transition-none ${
        mobile ? "text-xs active:scale-95" : "text-sm hover:-translate-y-0.5"
      }`}
    >
      VIEW MORE
      <span className={`inline-block transition-transform duration-200 motion-reduce:transition-none ${mobile ? "" : "group-hover:translate-x-0.5"}`}>→</span>
    </Link>
  );
}
