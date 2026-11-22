// 募集終了後の記事（毎年開催）に出す「主催者のサイト」のリンク先。
// 新しいURLは作らず、Notion の応募URLをそのまま使えるときだけ返す。使えないときは null（リンクを出さない）。
//
// 使わないもの:
// - http(s) 以外・解釈できないURL
// - 応募フォームそのもの（締切後は閉じていたり、入力画面だけで活動の情報がなかったりする）
// - 紹介サイト（主催者のサイトではないので「主催者のサイト」とは言えない）

// 応募フォームのサービス（ホスト名の末尾で判定）
const FORM_HOSTS = ["forms.gle", "forms.office.com", "forms.microsoft.com", "form.run", "formzu.net", "typeform.com", "jotform.com"];

// ホストとパスの組み合わせで判定するフォーム（例: Google フォーム）
const FORM_HOST_PATHS: { host: string; pathPrefix: string }[] = [
  { host: "docs.google.com", pathPrefix: "/forms/" },
  { host: "tayori.com", pathPrefix: "/form" },
];

// 主催者ではない紹介サイト
const LISTING_HOSTS = ["dle.or.jp", "koubo.jp"];

// パスの区切りが「form」「forms」や「entry-form」「contestform」のような名前ならフォームとみなす（「platform」「information」は含めない）
const FORM_PATH_SEGMENT = /^(?:.*[-_])?(?:entry|apply|application|contest)?forms?(?:\.[a-z]+)?$/i;

function matchesHost(hostname: string, host: string): boolean {
  return hostname === host || hostname.endsWith(`.${host}`);
}

export function closedOfficialUrl(applyUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(applyUrl.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const hostname = url.hostname.toLowerCase();
  if (LISTING_HOSTS.some((host) => matchesHost(hostname, host))) return null;
  if (FORM_HOSTS.some((host) => matchesHost(hostname, host))) return null;
  if (FORM_HOST_PATHS.some(({ host, pathPrefix }) => matchesHost(hostname, host) && url.pathname.startsWith(pathPrefix))) return null;
  if (url.pathname.split("/").some((segment) => FORM_PATH_SEGMENT.test(segment))) return null;

  return url.href;
}
