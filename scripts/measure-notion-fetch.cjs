// Opt-in preload for local measurement. Never records URL, headers, body or credentials.
// BEE_NOTION_METRICS_FILE=/tmp/metrics.jsonl NODE_OPTIONS=--require=./scripts/measure-notion-fetch.cjs npm run build
// node scripts/measure-notion-fetch.cjs /tmp/metrics.jsonl
const fs = require('node:fs');
if (require.main === module) {
  const rows = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
  const kinds = {}, statuses = {};
  for (const row of rows) {
    kinds[row.kind] = (kinds[row.kind] || 0) + 1;
    statuses[row.status] = (statuses[row.status] || 0) + 1;
  }
  let active = 0, maxConcurrent = 0;
  const events = rows.flatMap(row => [[row.start, 1], [row.end, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [, change] of events) { active += change; maxConcurrent = Math.max(maxConcurrent, active); }
  console.log(JSON.stringify({
    total: rows.length, kinds, statuses, maxConcurrent,
    processes: new Set(rows.map(row => row.pid)).size,
    requestSpanSeconds: rows.length ? (Math.max(...rows.map(row => row.end)) - Math.min(...rows.map(row => row.start))) / 1000 : 0,
  }, null, 2));
} else if (process.env.BEE_NOTION_METRICS_FILE) {
  const original = globalThis.fetch;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- init is forwarded unchanged through arguments below.
  globalThis.fetch = async function(input, init) {
    const value = typeof input === 'string' ? input : input.url ?? String(input);
    let kind;
    try {
      const url = new URL(value);
      if (url.hostname === 'api.notion.com') {
        kind = url.pathname.includes('/query') ? 'query' : url.pathname.includes('/blocks/') ? 'blocks' : 'page';
      }
    } catch {}
    if (!kind) return original.apply(this, arguments);
    const start = Date.now();
    let status = 0;
    try {
      const response = await original.apply(this, arguments);
      status = response.status;
      return response;
    } finally {
      fs.appendFileSync(process.env.BEE_NOTION_METRICS_FILE, JSON.stringify({ pid: process.pid, kind, status, start, end: Date.now() }) + '\n');
    }
  };
}
