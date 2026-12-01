import { readFileSync, writeFileSync } from 'node:fs';

const apiKey = process.env.CJ_API_KEY;
const inputPath = process.argv[2];
const outputPath = process.argv[3];
if (!apiKey || !inputPath || !outputPath) throw new Error('CJ_API_KEY, input CSV, and output CSV are required');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
function parseCsv(text) {
  const rows = [];
  let row = [], value = '', quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { value += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else value += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { row.push(value); value = ''; }
    else if (char === '\n') { row.push(value.replace(/\r$/, '')); rows.push(row); row = []; value = ''; }
    else value += char;
  }
  if (value || row.length) { row.push(value); rows.push(row); }
  const [headers, ...records] = rows;
  return records.filter((record) => record.some(Boolean)).map((record) =>
    Object.fromEntries(headers.map((header, index) => [header, record[index] ?? ''])));
}

const base = 'https://developers.cjdropshipping.com/api2.0/v1';
const auth = await (await fetch(`${base}/authentication/getAccessToken`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ apiKey }),
})).json();
if (!auth.result || !auth.data?.accessToken) throw new Error(auth.message || 'CJ authentication failed');
const headers = { 'CJ-Access-Token': auth.data.accessToken };
const rows = parseCsv(readFileSync(inputPath, 'utf8'));
for (const row of rows) {
  if (row['Freight eligible'] !== 'Yes') continue;
  const payload = await (await fetch(`${base}/product/query?productSku=${encodeURIComponent(row.SKU)}`, { headers })).json();
  const variant = payload.result && Array.isArray(payload.data?.variants)
    ? payload.data.variants.find((item) => (item.vid || item.id) === row['Checked variant ID']) || payload.data.variants[0]
    : null;
  row['Variant SKU'] = variant?.variantSku || variant?.sku || '';
  await sleep(1050);
}
const columns = [...Object.keys(rows[0] || {}).filter((column) => column !== 'Variant SKU'), 'Variant SKU'];
writeFileSync(outputPath, `${[
  columns.map(csvCell).join(','),
  ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(',')),
].join('\n')}\n`, 'utf8');
process.stdout.write(JSON.stringify({
  eligible: rows.filter((row) => row['Freight eligible'] === 'Yes').length,
  enriched: rows.filter((row) => row['Freight eligible'] === 'Yes' && row['Variant SKU']).length,
}));
