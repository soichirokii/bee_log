import { getPublishedPosts } from "@/lib/notion";
import { openCategoryNames } from "@/lib/open-categories";
import Footer from "./Footer";

// サーバーで組み立てるページ用のフッター。募集中の活動があるカテゴリだけを出す。
// クライアントの画面（トップ・探す・About）では、Footer に categories を直接渡す
export default async function SiteFooter() {
  return <Footer categories={openCategoryNames(await getPublishedPosts())} />;
}
