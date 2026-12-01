import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const apiKey = process.env.CJ_API_KEY;
const statePath = resolve(process.argv[2] || '.agents/cj-cat-500-import-state.json');
const cjShopId = '2608072135503536900';
const base = 'https://developers.cjdropshipping.com/api2.0/v1';
if (!apiKey) throw new Error('CJ_API_KEY is required');

const state = JSON.parse(readFileSync(statePath, 'utf8'));
const items = [...new Map((state.completed || [])
  .filter((item) => item.productId)
  .map((item) => [String(item.productId).split('/').at(-1), item])).entries()];

const authResponse = await fetch(`${base}/authentication/getAccessToken`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ apiKey }),
});
const auth = await authResponse.json();
if (!authResponse.ok || !auth.result) throw new Error(auth.message || `CJ auth failed: ${authResponse.status}`);
const accessToken = auth.data.accessToken;

const synced = new Set();
const errors = [];
for (let offset = 0; offset < items.length; offset += 10) {
  const chunk = items.slice(offset, offset + 10);
  const params = new URLSearchParams({ shopId: cjShopId });
  for (const [id] of chunk) params.append('platformProductIds', id);
  const response = await fetch(`${base}/shop/product/queryDetail?${params}`, {
    headers: { 'CJ-Access-Token': accessToken },
  });
  const payload = await response.json().catch(() => null);
  if (response.ok && payload?.result && Array.isArray(payload.data)) {
    for (const record of payload.data) synced.add(String(record.platformProductId));
  } else {
    errors.push({ offset, status: response.status, message: payload?.message || 'Unknown response' });
  }
  if (offset + 10 < items.length) await new Promise((resolvePromise) => setTimeout(resolvePromise, 1100));
}

const pendingProductIds = items
  .map(([id]) => id)
  .filter((id) => !synced.has(id));

console.log(JSON.stringify({
  checked: items.length,
  synced: synced.size,
  pending: pendingProductIds.length,
  readyToConnect: synced.size === items.length,
  pendingProductIds,
  errors,
}, null, 2));
