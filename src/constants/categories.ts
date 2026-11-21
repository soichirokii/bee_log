export type Category = {
  name: string;
  slug: string;
};

export const CATEGORIES: Category[] = [
  { name: "コンテスト・大会", slug: "contest" },
  { name: "インターンシップ", slug: "internship" },
  { name: "留学・国際", slug: "study-abroad" },
  { name: "研究・論文", slug: "research" },
  { name: "起業・ビジネス", slug: "business" },
  { name: "科学・テクノロジー", slug: "science-tech" },
  { name: "イベント", slug: "event" },
  { name: "奨学金", slug: "scholarship" },
];
// Notion にはほかに「ボランティア」「政治」があるが、公開記事がないので絞り込みには出さない。
// 公開記事で使うときはここに足す（validate で一覧にないカテゴリを警告する）。

// 後方互換: カテゴリ名だけの配列を参照している箇所（検索フィルタ等）向け
export const CATEGORY_NAMES: string[] = CATEGORIES.map((c) => c.name);

// Notionの日本語カテゴリ名を、Heroなどで使う英字大文字ラベルに変換する（slugベース）。
// 例: "コンテスト・大会" → "CONTEST" / "留学・国際" → "STUDY ABROAD"
export function categoryToEnglishLabel(name: string): string | null {
  const cat = CATEGORIES.find((c) => c.name === name);
  return cat ? cat.slug.replace(/-/g, " ").toUpperCase() : null;
}

// カテゴリタグの共通デザイン（色分けは廃止し、全ページ・全カテゴリで統一）
export const CATEGORY_TAG_CLASS =
  "bg-[#FFFFF0] text-[#092040] border border-[#092040] rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap";

export const SEASON_TAGS = ["夏休み", "冬休み", "春休み"];
export const GRADES = ["中学生", "高校生", "大学生"];
export const FORMAT_ONLINE = "オンライン";
export const FORMAT_HYBRID = "ハイブリッド";
export const FORMAT_IN_PERSON = "対面";
export const FORMATS = [FORMAT_ONLINE, FORMAT_IN_PERSON, FORMAT_HYBRID];

// 絞り込みの形式に含める Notion の形式。「宿泊・キャンプ」は会場に行く活動なので「対面」で出す。
// 絞り込みの項目には出さず、記事やカードの表示は Notion の値のまま。
const FORMAT_FILTER_MEMBERS: Record<string, string[]> = { [FORMAT_IN_PERSON]: [FORMAT_IN_PERSON, "宿泊・キャンプ"] };

export function matchesFormat(selected: string, format: string): boolean {
  return (FORMAT_FILTER_MEMBERS[selected] ?? [selected]).includes(format);
}

// Notion の選択肢と古い検索URLには誤記の「ハイブリット」が残っている。
// 読み込むときに正しい表記へそろえ、表示・絞り込み・構造化データで食い違わないようにする。
// Notion 側の選択肢名を直したあとも、そのまま動く。
const FORMAT_ALIASES: Record<string, string> = { "ハイブリット": FORMAT_HYBRID };

export function normalizeFormat(format: string): string {
  return FORMAT_ALIASES[format] ?? format;
}
