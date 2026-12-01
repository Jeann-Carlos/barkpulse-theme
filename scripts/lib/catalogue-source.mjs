import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export function validateCatalogue(snapshot) {
  assert.equal(snapshot.complete, true, 'Catalogue pagination must be proven complete');
  assert.ok(Array.isArray(snapshot.products) && snapshot.products.length, 'Catalogue must contain a nonempty products array');
  const handles = new Set();
  const ids = new Set();
  for (const product of snapshot.products) {
    assert.ok(product && typeof product.handle === 'string' && product.handle && typeof product.title === 'string',
      'Every product needs a handle and title');
    assert.ok(!handles.has(product.handle), `Repeated product/page: ${product.handle}`);
    handles.add(product.handle);
    if (product.id != null) {
      assert.ok(!ids.has(String(product.id)), `Repeated product ID: ${product.id}`);
      ids.add(String(product.id));
    }
  }
  return snapshot;
}

export async function readCatalogue(path) {
  return validateCatalogue(JSON.parse(await readFile(path, 'utf8')));
}

export async function downloadCatalogue(baseURL, { fetcher = fetch, pageSize = 250, maxPages = 40, timeoutMs = 12000 } = {}) {
  const products = [];
  const checkedAt = new Date().toISOString();
  for (let page = 1; page <= maxPages; page += 1) {
    const url = new URL('/products.json', baseURL);
    url.searchParams.set('limit', pageSize);
    url.searchParams.set('page', page);
    const response = await fetcher(url, { signal: AbortSignal.timeout(timeoutMs) });
    assert.ok(response.ok, `Catalogue page ${page} returned HTTP ${response.status}`);
    const data = await response.json();
    assert.ok(Array.isArray(data.products), `Catalogue page ${page} has no products array`);
    products.push(...data.products);
    // Validate every page, including duplicates, before trusting a terminal page.
    const snapshot = { checkedAt, source: new URL('/products.json', baseURL).href, complete: true, products };
    if (products.length) validateCatalogue(snapshot);
    if (data.products.length < pageSize) return validateCatalogue(snapshot);
  }
  throw new Error(`Catalogue hit the ${maxPages}-page cap; completeness is unproven`);
}
