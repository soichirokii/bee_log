const PAGE_SIZE = 1000; // PostgREST は1回に最大1000行しか返さない（既定値）
const MAX_PAGES = 50;

type PageResult = { data: unknown[] | null; error: { code: string; message: string } | null };

/**
 * 1000行を超えても最後まで読む。1回の問い合わせだけだと、超えた分は何も言わずに切り捨てられる。
 * ページの境目で行が抜けたり重なったりしないよう、呼び出し側の order は並びが1通りに決まるようにする。
 * 読めなければ null を返し、理由はログに残す（画面では「まだデータがありません」と区別がつかないため）
 */
export async function readAllRows<Row = Record<string, unknown>>(
  source: string,
  readPage: (from: number, to: number) => PromiseLike<PageResult>,
): Promise<Row[] | null> {
  const rows: Row[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const { data, error } = await readPage(from, from + PAGE_SIZE - 1);
    if (error) {
      console.error(`[admin] ${source} select failed`, { code: error.code, message: error.message });
      return null;
    }
    rows.push(...((data ?? []) as Row[]));
    if ((data?.length ?? 0) < PAGE_SIZE) break;
  }
  return rows;
}
