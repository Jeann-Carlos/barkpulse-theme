import { readFileSync, writeFileSync } from 'node:fs';

const apiKey = process.env.CJ_API_KEY;
const inputPath = process.argv[2];
const outputPath = process.argv[3];
const minRank = Math.max(1, Number.parseInt(process.argv[4] || '101', 10));
const originOnly = process.argv[5] || '';

if (!apiKey || !inputPath || !outputPath) {
  throw new Error('CJ_API_KEY, input CSV, and output CSV are required');
}

const base = 'https://developers.cjdropshipping.com/api2.0/v1';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        value += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(value);
      value = '';
    } else if (char === '\n') {
      row.push(value.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }
  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }
  const [headers, ...records] = rows;
  return records.filter((record) => record.some(Boolean)).map((record) =>
    Object.fromEntries(headers.map((header, index) => [header, record[index] ?? ''])));
}

const authResponse = await fetch(`${base}/authentication/getAccessToken`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ apiKey }),
});
const auth = await authResponse.json();
if (!auth.result || !auth.data?.accessToken) throw new Error(auth.message || 'CJ authentication failed');
const headers = { 'content-type': 'application/json', 'CJ-Access-Token': auth.data.accessToken };

async function api(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { ...headers, ...(options.headers || {}) } });
  return response.json();
}

const candidates = parseCsv(readFileSync(inputPath, 'utf8'))
  .filter((row) => Number(row.Rank) >= minRank);
const results = [];

for (const candidate of candidates) {
  const details = await api(`${base}/product/query?productSku=${encodeURIComponent(candidate.SKU)}&features=enable_video`);
  await sleep(1050);
  const variants = details.result && Array.isArray(details.data?.variants) ? details.data.variants : [];
  let route = null;
  let checkedVid = '';
  for (const variant of variants.slice(0, 3)) {
    const vid = variant.vid || variant.id;
    if (!vid) continue;
    checkedVid = vid;
    const origins = originOnly
      ? [originOnly]
      : candidate['Inventory scope'] === 'US' ? ['US', 'CN'] : ['CN', 'US'];
    for (const origin of origins) {
      const freight = await api(`${base}/logistic/freightCalculate`, {
        method: 'POST',
        body: JSON.stringify({
          startCountryCode: origin,
          endCountryCode: 'US',
          zip: '10001',
          products: [{ quantity: 1, vid }],
        }),
      });
      await sleep(1050);
      if (freight.result && Array.isArray(freight.data) && freight.data.length) {
        const cheapest = [...freight.data].sort((a, b) => Number(a.logisticPrice) - Number(b.logisticPrice))[0];
        route = { origin, ...cheapest };
        break;
      }
    }
    if (route) break;
  }
  results.push({
    ...candidate,
    'Freight eligible': route ? 'Yes' : 'No',
    'Freight origin': route?.origin || '',
    'Freight method': route?.logisticName || '',
    'Freight USD': route?.logisticPrice ?? '',
    'Delivery days': route?.logisticAging || '',
    'Checked variant ID': checkedVid,
  });
}

const columns = [
  ...Object.keys(candidates[0] || {}),
  'Freight eligible', 'Freight origin', 'Freight method', 'Freight USD',
  'Delivery days', 'Checked variant ID',
];
const output = [
  columns.map(csvCell).join(','),
  ...results.map((row) => columns.map((column) => csvCell(row[column])).join(',')),
].join('\n');
writeFileSync(outputPath, `${output}\n`, 'utf8');
process.stdout.write(JSON.stringify({
  checked: results.length,
  eligible: results.filter((row) => row['Freight eligible'] === 'Yes').length,
  byOrigin: Object.fromEntries(['US', 'CN'].map((origin) => [origin,
    results.filter((row) => row['Freight origin'] === origin).length])),
}));
