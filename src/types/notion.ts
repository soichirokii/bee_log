export type Post = {
  id: string;
  slug: string;
  title: string;
  organizer: string;
  category: string;
  deadline: string | null;
  eventStartDate?: string;
  eventEndDate?: string; // 開催日が複数日にわたるときの最終日
  period: string;
  targetGrade: string[];
  format: string;
  region: string;
  fee: string;
  tags: string[];
  summary: string;
  comment: string; // BEE logのひとこと（Notion「ひとこと」）。編集部がその活動をすすめる理由。空なら出さない
  applyUrl: string;
  isFeatured: boolean;
  isPublished: boolean;
  isAnnual: boolean; // 毎年開催。締切後も自動で非公開にせず、記事ページを残す
  nextPostId: string | null; // 次の年度の記事（Notion ページID）。公開中ならこの記事から転送する
  recruitSeason: string; // 例年の募集時期（締切後の案内に出す）
  imageUrl: string | null;
  createdAt: string; // Notionページ作成日時（ISO 8601）
  // 記事を公開した日（Notion「公開日」）。空のときは作成日時で代用する。
  // 下書きで作ってから公開するので、作成日時のままだと掲載日が実際より古くなる
  publishedAt: string;
  hasPublishedDate: boolean; // 「公開日」が入っているか（一度でも公開した記事か）
  updatedAt: string; // Notionページ最終更新日時（ISO 8601）
  // 締切後に自動で非公開になった記事（公開日あり・公開オフ・締切済み）。記事ページは「募集終了」で残し、
  // 一覧・サイトマップには出さず、検索結果からは外す（noindex）
  isArchived?: boolean;
};

export type PostWithContent = Post & {
  blocks: NotionBlock[];
};

export type NotionBlockType =
  | "paragraph"
  | "heading_1"
  | "heading_2"
  | "heading_3"
  | "bulleted_list_item"
  | "numbered_list_item"
  | "code"
  | "quote"
  | "divider"
  | "image"
  | "callout"
  | "toggle"
  | "table"
  | "table_row"
  | "bookmark"
  | "embed"
  | "unsupported";

export type RichText = {
  plain_text: string;
  href: string | null;
  annotations: {
    bold: boolean;
    italic: boolean;
    strikethrough: boolean;
    underline: boolean;
    code: boolean;
  };
};

export type NotionBlock = {
  id: string;
  type: NotionBlockType;
  richText: RichText[];
  language?: string;
  imageUrl?: string;
  caption?: RichText[];
  children?: NotionBlock[]; // 中に入れ子になっているブロック（table の子は table_row）
  icon?: string; // callout の絵文字アイコン
  url?: string; // bookmark / embed のリンク先
  cells?: RichText[][]; // table_row のセル
  hasColumnHeader?: boolean; // table
  hasRowHeader?: boolean; // table
};
