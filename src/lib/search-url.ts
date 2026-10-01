// キーワード検索の遷移先。空白だけのキーワードは条件なしの /search にする
export function buildSearchUrl(keyword: string): string {
  const q = keyword.trim();
  return q ? `/search?q=${encodeURIComponent(q)}` : "/search";
}
