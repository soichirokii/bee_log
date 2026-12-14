// Googlebot などのクローラーに、/search 系の title・description・canonical・robots が <head> の中で返っているか確かめる。
// next.config.ts の htmlLimitedBots の回帰テスト。Next.js を更新したときに実行する。
//
//   npm run build && npm run start   （別のターミナルで）
//   npm run check:bot-metadata                     … http://localhost:3000 を確かめる
//   npm run check:bot-metadata -- https://〇〇.vercel.app   … プレビューや本番を確かめる
//
// 1つでも外れたら終了コード 1 で終わる。

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");

const USER_AGENTS: Record<string, string> = {
  "Googlebot（スマホ）":
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.7390.122 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Googlebot（PC）":
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/141.0.7390.122 Safari/537.36",
  GPTBot: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot",
};

type Case = { path: string; canonical: string; noindex: boolean };

// 確かめるカテゴリ一覧は、サイトマップに載っているもの（募集中の活動があるカテゴリ）から1つ選ぶ。
// 件数は日々変わるので、カテゴリ名を決め打ちしない
async function pickListedCategoryPath(): Promise<string> {
  const xml = await (await fetch(`${base}/sitemap.xml`)).text();
  const loc = [...xml.matchAll(/<loc>([^<]*\?category=[^<]*)<\/loc>/g)][0]?.[1];
  if (!loc) throw new Error("sitemap.xml にカテゴリ一覧の URL がありません");
  const url = new URL(loc.replace(/&amp;/g, "&"));
  return `${url.pathname}${url.search}`;
}

const categoryPath = await pickListedCategoryPath();
const cases: Case[] = [
  { path: "/search", canonical: "/search", noindex: false },
  { path: categoryPath, canonical: categoryPath, noindex: false },
  // 13件目からの活動が載る続きのページは、1ページ目とは別の正規 URL で検索結果に出す（募集中が13件以上ある前提）
  { path: "/search?page=2", canonical: "/search?page=2", noindex: false },
  // 中身のない範囲外のページは noindex
  { path: "/search?page=99", canonical: "/search?page=99", noindex: true },
  // キーワード検索は noindex（robots も <head> に出ているか確かめる）
  { path: "/search?q=check", canonical: "/search", noindex: true },
];

const TAGS: Record<string, RegExp> = {
  title: /<title>[^<]+<\/title>/g,
  description: /<meta name="description" content="[^"]+"/g,
  canonical: /<link rel="canonical" href="([^"]+)"/g,
  robots: /<meta name="robots" content="([^"]+)"/g,
};

let failures = 0;
function check(ok: boolean, label: string) {
  if (!ok) failures++;
  console.log(`${ok ? "OK " : "NG "} ${label}`);
}

for (const [uaName, ua] of Object.entries(USER_AGENTS)) {
  for (const { path, canonical, noindex } of cases) {
    const res = await fetch(`${base}${path}`, { headers: { "User-Agent": ua } });
    const html = await res.text();
    const headEnd = html.indexOf("</head>");
    const label = `${uaName} ${decodeURIComponent(path)}`;
    check(res.status === 200 && headEnd > 0, `${label}：200 で <head> がある`);

    for (const [name, pattern] of Object.entries(TAGS)) {
      const found = [...html.matchAll(pattern)];
      if (name === "robots" && !noindex) {
        check(found.length === 0, `${label}：robots なし（index）`);
        continue;
      }
      check(found.length === 1 && (found[0].index ?? Infinity) < headEnd, `${label}：${name} が1つだけ <head> の中にある`);
      if (name === "canonical" && found[0]) {
        const url = new URL(found[0][1].replace(/&amp;/g, "&"));
        check(`${url.pathname}${url.search}` === canonical, `${label}：canonical が ${decodeURIComponent(canonical)}`);
      }
      if (name === "robots" && found[0]) {
        check(found[0][1].includes("noindex"), `${label}：robots が noindex`);
      }
    }
  }
}

// 一覧のページ送りが、JavaScript なしでたどれるリンクになっているか
const listingHtml = await (await fetch(`${base}/search`, { headers: { "User-Agent": USER_AGENTS.GPTBot } })).text();
check(listingHtml.includes('href="/search?page=2"'), "/search：2ページ目へのリンクが HTML にある");

console.log(failures === 0 ? "\nすべて OK" : `\n${failures} 件 NG`);
process.exit(failures === 0 ? 0 : 1);
