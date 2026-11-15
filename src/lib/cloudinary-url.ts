// Cloudinary の画像URLを組み立てる。
//
// URLの形:  https://res.cloudinary.com/<cloud>/image/upload/<指定>/<指定>/v123/<ファイル名>
// 「指定」は Notion に貼るときに手で足した切り抜き（例: c_crop,ar_16:9,x_0,y_120）。
// サイト側の指定（最適化・正方形など）は、必ずその後ろにつなぐ。前に入れると、切り抜く前の絵に効いてしまう。

/** 画像の幅。next.config の images.unoptimized が true で自動の出し分けが効かないため固定で持つ */
export const IMAGE_WIDTH = {
  /** A型カード（16:9が上） */
  card: 800,
  /** B型カードの正方形サムネ */
  thumb: 400,
  /** 詳細ページ・トップのスライダー・構造化データ */
  large: 1600,
} as const;

/** wide: 16:9 / square: 正方形 / full: 切り抜かない元画像 */
export type ImageShape = "wide" | "square" | "full";

// 透過のある画像（PNGのロゴなど）は、背景を白で埋めて表示する
const WHITE_BG = "b_white";
// 切り抜き指定のない古い画像は、中央で16:9に切る
const DEFAULT_WIDE = `${WHITE_BG},c_fill,ar_16:9,g_center`;
// 16:9 から正方形を作る。見どころに寄せる
const SQUARE = "c_fill,ar_1:1,g_auto";
/** 元画像の幅の上限 */
const FULL_MAX_WIDTH = 2000;
// SNS のカード（1200×630）。JPEG 固定（WebP を読めないクローラーがあるため）
const OGP = `${WHITE_BG},c_fill,g_auto,w_1200,h_630,f_jpg,q_auto`;
// 本文中の画像。今までの見え方を変えないよう、従来の指定をそのまま使う
const BODY = `${WHITE_BG},c_fill,g_auto,ar_16:9,f_auto,q_auto,w_1200`;

const UPLOAD_MARKER = "/image/upload/";
const VERSION = /^v\d+$/;
// 版番号のないURLで、指定とフォルダ名（bee_log など）を見分けるための形。
// Cloudinary の指定の頭文字だけを通す（c_fill,ar_16:9 など）
const TRANSFORM_PART = "(?:a|ar|b|bo|c|co|dn|dpr|e|f|fl|g|h|l|o|pg|q|r|t|u|w|x|y|z)_[^,/]+";
const TRANSFORM_LIKE = new RegExp(`^${TRANSFORM_PART}(?:,${TRANSFORM_PART})*$`);

// このファイルが足す指定。もう一度通したときに重ねないよう、読み取るときに外す
const OWN_COMPONENTS: RegExp[] = [
  /^f_auto,q_auto(,w_\d+)?$/,
  /^b_white,c_fill,ar_16:9,g_center$/,
  /^c_fill,ar_1:1,g_auto$/,
  /^b_white,c_limit,w_\d+$/,
  /^b_white,c_fill,g_auto,w_1200,h_630,f_jpg,q_auto$/,
  /^b_white,c_fill,g_auto,ar_16:9,f_auto,q_auto,w_1200$/,
  // 作り直す前の詳細ページ用の指定
  /^b_white,c_limit,f_auto,q_auto,w_1200$/,
];

function isOwnComponent(component: string): boolean {
  return OWN_COMPONENTS.some((pattern) => pattern.test(component));
}

interface ParsedUrl {
  /** /image/upload/ まで */
  head: string;
  /** 手で足された指定（このファイルが足したものは除く） */
  existing: string[];
  /** 版番号から後ろ（版番号がなければファイルのパス） */
  tail: string;
}

export function isCloudinaryUrl(url: string | null | undefined): url is string {
  return Boolean(url && url.includes("res.cloudinary.com/") && url.includes(UPLOAD_MARKER));
}

function parse(url: string): ParsedUrl {
  const at = url.indexOf(UPLOAD_MARKER) + UPLOAD_MARKER.length;
  const head = url.slice(0, at);
  const segments = url.slice(at).split("/");
  const versionAt = segments.findIndex((segment) => VERSION.test(segment));

  // 版番号があれば、その前はすべて指定。なければ指定の形をしたものだけを先頭から拾う
  let split = versionAt;
  if (split === -1) {
    split = 0;
    // 最後の1つはファイル名なので指定として扱わない
    while (split < segments.length - 1 && TRANSFORM_LIKE.test(segments[split])) split++;
  }

  return {
    head,
    existing: segments.slice(0, split).filter((component) => !isOwnComponent(component)),
    tail: segments.slice(split).join("/"),
  };
}

function build(parsed: ParsedUrl, components: string[]): string {
  return `${parsed.head}${[...components, parsed.tail].join("/")}`;
}

function optimize(width?: number): string {
  return width ? `f_auto,q_auto,w_${width}` : "f_auto,q_auto";
}

/**
 * 表示用のURLを作る。Cloudinary 以外のURLはそのまま返す。何度通しても同じ結果になる。
 * - wide:   手で足した切り抜き（なければ中央で16:9）＋ 最適化
 * - square: wide の絵 ＋ 正方形の切り抜き ＋ 最適化
 * - full:   手で足した切り抜きを外した元画像（幅は上限つき）＋ 最適化
 */
export function cloudinaryImage(url: string, shape: ImageShape, width: number): string {
  if (!isCloudinaryUrl(url)) return url;
  const parsed = parse(url);

  if (shape === "full") {
    return build(parsed, [`${WHITE_BG},c_limit,w_${Math.min(width, FULL_MAX_WIDTH)}`, optimize()]);
  }
  const wide = parsed.existing.length > 0 ? parsed.existing : [DEFAULT_WIDE];
  if (shape === "square") {
    return build(parsed, [...wide, SQUARE, optimize(width)]);
  }
  return build(parsed, [...wide, optimize(width)]);
}

/** SNS のカード用（1200×630）。手で足した切り抜きの後ろにつなぐ */
export function cloudinaryOgpImage(url: string): string {
  if (!isCloudinaryUrl(url)) return url;
  const parsed = parse(url);
  return build(parsed, [...parsed.existing, OGP]);
}

/** 本文中の画像用。手で足した切り抜きの後ろにつなぐ */
export function cloudinaryBodyImage(url: string): string {
  if (!isCloudinaryUrl(url)) return url;
  const parsed = parse(url);
  return build(parsed, [...parsed.existing, BODY]);
}

/**
 * カバー画像の src。Cloudinary（永続URL）なら直接参照し、
 * それ以外（期限の切れる Notion のURL）だけプロキシ経由にする。
 * プロキシ経由の画像は切り抜けないので、表示する側の aspect-* と object-cover で中央を見せる。
 */
export function coverImageSrc(
  imageUrl: string | null,
  pageId: string,
  shape: ImageShape = "wide",
  width: number = IMAGE_WIDTH.card
): string {
  if (isCloudinaryUrl(imageUrl)) return cloudinaryImage(imageUrl, shape, width);
  return `/api/notion-image?pageId=${pageId}`;
}
