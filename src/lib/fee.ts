// 参加費そのものが無料かどうか。カード・検索の絞り込み・構造化データで共通利用する。
// Notion の表記ゆれ（"無料" / "0円" / "0"）に加え、"無料（交通費は自己負担）" "無料・交通費支給" のように
// 「無料」で始まり注記が続く書き方も無料として扱う（交通費などの自己負担は参加費ではない）。
// "個人参加無料" "予選は無料、セミファイナル以降は5,000円" のように条件が付くものは無料にしない。
const FREE_WITH_NOTE = /^無料(?:$|[（(・、\s])/;

export function isFree(fee: string): boolean {
  const value = fee.trim();
  return value === "0円" || value === "0" || FREE_WITH_NOTE.test(value);
}
