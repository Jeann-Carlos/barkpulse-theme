import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const origin = 'http://127.0.0.1:9292';
const [species = 'cat', need = 's11', pool] = process.argv.slice(2);
assert.ok(['cat', 'dog', 'bird'].includes(species) && /^[sbw]\d{2}$/.test(need));
const scope = species === 'dog' ? '-tag:species-cat AND -tag:species-bird' : 'tag:species-' + species;
const query = (pool === 'pool' ? '(tag:need-' + need + ' OR tag:bp-feeding)' : 'tag:need-' + need) + ' AND ' + scope;
const params = new URLSearchParams({ q: query, type: 'product', section_id: 'situation-candidates', 'options[unavailable_products]': 'hide' });
let next = '/search?' + params;
let pages = 0;
const products = [];
while (next && pages < 8) {
  const url = new URL(next, origin);
  assert.equal(url.origin, origin);
  url.searchParams.set('section_id', 'situation-candidates');
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, 200, 'The deployed candidate section must be reachable');
  const html = await response.text();
  const encoded = html.match(/<script[^>]*data-situation-candidates[^>]*>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(encoded, 'The section must contain its explicit JSON payload');
  const data = JSON.parse(encoded);
  assert.ok(Array.isArray(data.products));
  assert.ok(data.next === null || typeof data.next === 'string');
  products.push(...data.products);
  next = data.next;
  pages++;
}
assert.equal(next, null, 'A capped read does not prove complete candidate coverage');
assert.ok(products.every(product => (product.tags.includes('need-' + need) || (pool === 'pool' && product.tags.includes('bp-feeding'))) && (species === 'dog'
  ? !product.tags.includes('species-cat') && !product.tags.includes('species-bird')
  : product.tags.includes('species-' + species))), 'The actual server results must preserve both filters');
const sample = [];
const window = { localStorage: { getItem: () => '{}' } };
const context = vm.createContext({ window, document: { dispatchEvent() {} }, Event: class {} });
vm.runInContext(fs.readFileSync(new URL('../assets/scenario-matcher.js', import.meta.url), 'utf8'), context);
const matcher = window.PetPulseScenarioMatcher;
const ranked = matcher.rank(products, [{ id: need, title: matcher.scenarios[need].title }], species, 8);
for (const candidate of ranked) {
  const productResponse = await fetch(origin + '/products/' + encodeURIComponent(candidate.handle) + '.js', { signal: AbortSignal.timeout(15000) });
  if (!productResponse.ok) continue;
  const product = await productResponse.json();
  sample.push({ handle: product.handle, title: product.title, available: product.available, variants: product.variants.length });
}
console.log(JSON.stringify({ status: 200, pages, candidates: products.length, ranked: ranked.length, next, sample }, null, 2));
