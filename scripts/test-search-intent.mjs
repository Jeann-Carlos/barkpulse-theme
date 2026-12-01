import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
const require = createRequire(path.join(process.env.PETPULSE_TEST_RUNTIME || path.join(os.tmpdir(), 'petpulse-dom-tests'), 'package.json'));
const { JSDOM } = require('jsdom');
const sources = ['product-shelf', 'scenario-matcher', 'search-intent'].map(name => [name, fs.readFileSync(new URL(`../assets/${name}.js`, import.meta.url), 'utf8')]);
const flush = async () => { for (let i = 0; i < 70; i++) await Promise.resolve(); };
const products = (handle, species = 'dog', title = `${species} Slow Feeder Bowl`, tag = 'bp-feeding', available = true) => ({
  handle, title, product_type: 'Pet essentials', tags: [tag, `species-${species}`], body_html: '', variants: [{ available }]
});
const escape = value => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const card = product => `<article class="rt-card" data-product-handle="${product.handle}" data-product-title="${escape(product.title)}" data-product-type="${product.product_type}" data-product-tags="${product.tags.join(',')}" data-product-available="${product.variants.some(v => v.available)}"><a href="/en/products/${product.handle}">${escape(product.title)}</a><button data-quickview>Quick view</button><button data-wishlist-toggle>Save</button></article>`;
const fixture = ({ query, scope, sort, category, native }) => `<petpulse-search-results>
  <header class="rt-searchhead"><h1>Search products</h1><nav class="rt-pet-scope">${['all', 'dog', 'cat', 'bird'].map(pet => `<a data-scope-pet="${pet}" href="/en/search?q=${encodeURIComponent(query)}&page=3">${pet}</a>`).join('')}</nav></header>
  <aside hidden data-search-intent data-query="${escape(query)}" data-pet-scope="${scope}" data-sort-by="${sort}" data-intent-shelf-enabled="true" ${category ? `data-intent-collection="bowls-feeding" data-intent-category-tag="${category}"` : ''}>
    <strong data-search-intent-title></strong><small data-search-intent-copy role="status"></small><button data-search-intent-retry hidden>Try matches again</button>
  </aside>
  <section hidden data-search-intent-shelf><h2>Matched to your situation</h2><p data-intent-shelf-copy></p><div data-intent-shelf-grid></div></section>
  <form id="SearchFacetForm"><input name="q" value="${escape(query)}"></form><a class="rt-applied__chip" href="/en/search?q=${encodeURIComponent(query)}">Remove filter</a>
  <div class="rt-search-results"><div class="rt-grid">${native.map(card).join('')}</div></div>
</petpulse-search-results>`;
const envs = [];
function setup({ query = 'tag:bp-feeding AND -tag:species-cat AND -tag:species-bird', scope = 'dog', sort = 'relevance', intent = 's11', category = '', filters = [], native = [products('cat-bowl', 'cat'), products('dog-bowl')], late = false } = {}) {
  const params = new URLSearchParams({ q: query, sort_by: sort });
  if (intent) params.set('intent', intent);
  filters.forEach(([key, value]) => params.append(key, value));
  const url = `https://example.test/en/search?${params}`;
  const markup = fixture({ query, scope, sort, category, native });
  const dom = new JSDOM(`<html><head><title>Search products – Pet Pulse</title><meta name="description" content="Original description"></head><body>${late ? '' : markup}<button id="outside">Outside</button></body></html>`, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const { window } = dom, document = window.document, pending = [], timers = new Map();
  let timerID = 0;
  window.Shopify = { routes: { root: '/en/' } };
  window.setTimeout = (fn, ms) => { timers.set(++timerID, { fn, ms }); return timerID; };
  window.clearTimeout = id => timers.delete(id);
  window.fetch = (url, options) => new Promise((resolve, reject) => pending.push({ url: String(url), options, resolve, reject, done: false }));
  sources.forEach(([name, source]) => window.eval(source + `\n//# sourceURL=${name}.js`));
  const calls = [], api = window.PetPulseProductCards;
  window.PetPulseProductCards = { ...api, setupPool(...args) { calls.push(args); return api.setupPool(...args); } };
  const e = {
    dom, window, document, pending, timers, calls, markup,
    get root() { return document.querySelector('petpulse-search-results'); },
    q(selector) { return this.root.querySelector(selector); },
    order() { return [...this.root.querySelectorAll('.rt-search-results .rt-card')].map(el => el.dataset.productHandle); },
    shelfHandles() { return [...this.root.querySelectorAll('[data-intent-shelf-grid] .rt-card')].map(el => el.dataset.productHandle); },
    reply(index, body, { ok = true, status = ok ? 200 : 500, decode = false } = {}) {
      const request = pending[index]; assert.ok(request, `Missing request ${index}`); request.done = true;
      request.resolve({ ok, status, text: () => decode ? new Promise(resolve => { request.decode = () => resolve(body); }) : Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)), json: async () => body });
    },
    candidates(index, items, next = null, options) { this.reply(index, `<script data-situation-candidates type="application/json">${JSON.stringify({ products: items, next }).replace(/</g, '\\u003c')}</script>`, options); },
    async complete(items, overrides = {}, index = pending.findIndex(r => !r.done && r.url.includes('situation-candidates'))) {
      assert.ok(index >= 0, 'Expected a candidate request');
      this.candidates(index, items); await flush();
      for (let pass = 0; pass < 25; pass++) {
        const cards = pending.map((request, i) => ({ request, i })).filter(({ request }) => !request.done && request.url.includes('section_id=recommendation-product-card'));
        if (!cards.length) break;
        for (const { request, i } of cards) {
          const handle = decodeURIComponent(request.url.match(/products\/([^?]+)/)[1]);
          const product = items.find(item => item.handle === handle);
          const override = overrides[handle];
          if (override === 'error') this.reply(i, '', { ok: false });
          else this.reply(i, `<div data-recommendation-product-card>${card(override || product)}</div>`);
        }
        await flush();
      }
    },
    async timeout() { [...timers].filter(([, timer]) => timer.ms === 12000).forEach(([id, timer]) => { timers.delete(id); timer.fn(); }); await flush(); },
    close() { document.querySelectorAll('petpulse-search-results').forEach(root => root.remove()); dom.window.close(); }
  };
  envs.push(e); return e;
}

const dogs = setup(); await flush();
assert.deepEqual(dogs.order(), ['dog-bowl', 'cat-bowl']);
assert.equal(dogs.calls[0][2], 'dog');
for (const [query, scope, expected] of [
  ['my dog eats too fast -tag:species-cat -tag:species-bird', 'all', 'dog'],
  ['my cat eats too fast NOT tag:species-bird', 'all', 'cat'],
  ['tag:"species-cat" AND tag:bp-feeding', 'all', 'cat'],
  ['my puppy eats too fast', 'all', 'dog'], ['my dog and cat eat too fast', 'all', 'both']
]) {
  const page = setup({ query, scope }); await flush();
  assert.equal(page.calls[0][2], expected, query);
}
const ordinary = setup({ query: 'ordinary red collar', scope: 'all', intent: '' }); await flush();
assert.equal(ordinary.q('[data-search-intent]').hidden, true);
assert.equal(ordinary.pending.length, 0); assert.deepEqual(ordinary.order(), ['cat-bowl', 'dog-bowl']);
const mismatched = setup({ scope: 'bird' }); await flush();
assert.equal(mismatched.pending.length, 0); assert.equal(mismatched.q('[data-search-intent]').hidden, true);
console.log('PASS search intent: native ordering, animal inference, exclusions, explicit scope, ordinary queries and incompatible bird intents.');

const natural = setup({ query: 'my dog eats too fast', scope: 'all', intent: '', native: Array.from({ length: 20 }, (_, i) => products('visible-' + i)) }); await flush();
assert.ok(natural.calls[0][0].includes('bp-feeding'));
const searchURL = new URL(natural.pending[0].url, 'https://example.test');
assert.match(searchURL.pathname, /^\/en\/search$/);
assert.match(searchURL.searchParams.get('q'), /tag:need-s11 OR tag:bp-feeding/);
assert.match(searchURL.searchParams.get('q'), /-tag:species-cat/);
const unseen = Array.from({ length: 8 }, (_, i) => products('unseen-' + i));
const gone = Object.fromEntries(unseen.slice(0, 3).map(product => [product.handle, { ...product, variants: [{ available: false }] }]));
await natural.complete([...Array.from({ length: 20 }, (_, i) => products('visible-' + i)), products('wrong-pet', 'cat'), ...unseen], gone);
assert.equal(natural.shelfHandles().length, 4, 'Live-unavailable cards must be backfilled');
assert.ok(natural.shelfHandles().every(handle => !handle.startsWith('visible-') && !handle.startsWith('wrong-')));
assert.ok(natural.shelfHandles().every(handle => !['unseen-0', 'unseen-1', 'unseen-2'].includes(handle)));
assert.match(natural.q('[data-search-intent-copy]').textContent, /4 additional available/);
assert.equal(natural.timers.size, 0);
const category = setup({ category: 'bp-feeding', native: [] }); await flush();
await category.complete([products('proper-category'), products('wrong-category', 'dog', 'Dog Slow Feeder Toy', 'bp-toys')]);
assert.deepEqual(category.shelfHandles(), ['proper-category']);
assert.equal(category.q('[data-search-intent-shelf]').dataset.matchCount, '1');
console.log('PASS natural-language search: full relevant candidate pool, unseen matches beyond the first page, locale, category restriction and live availability backfill.');

for (const options of [{ sort: 'price-ascending' }, { filters: [['filter.v.price.lte', '25']] }, { filters: [['filter.v.availability', '0']] }]) {
  const page = setup(options); await flush();
  assert.equal(page.pending.length, 0, 'No optional products may bypass chosen sorting or active facets');
  if (options.sort) assert.deepEqual(page.order(), ['cat-bowl', 'dog-bowl']);
}
const links = setup({ category: 'bp-feeding', sort: 'price-descending', filters: [['filter.v.price.lte', '25'], ['filter.p.vendor', 'One'], ['filter.p.vendor', 'Two']] }); await flush();
for (const link of links.root.querySelectorAll('[data-scope-pet]:not([data-scope-pet="bird"])')) {
  const url = new URL(link.href); assert.equal(url.pathname, '/en/search');
  assert.equal(url.searchParams.get('intent'), 's11'); assert.equal(url.searchParams.get('sort_by'), 'price-descending');
  assert.equal(url.searchParams.get('filter.v.price.lte'), '25'); assert.deepEqual(url.searchParams.getAll('filter.p.vendor'), ['One', 'Two']);
  assert.equal(url.searchParams.has('page'), false);
}
assert.equal(links.q('#SearchFacetForm input[name="intent"]').value, 's11');
assert.equal(new URL(links.q('.rt-applied__chip').href).searchParams.get('intent'), 's11');
console.log('PASS search refinements: price/unavailable filters and sort stay authoritative; pet links, facet forms and clear links retain situation, locale and repeated facets.');

const failure = setup({ native: [] }); await flush(); failure.reply(0, '', { ok: false }); await flush();
assert.equal(failure.q('[data-search-intent-retry]').hidden, false);
assert.match(failure.q('[data-search-intent-copy]').textContent, /could not load/);
failure.q('[data-search-intent-retry]').click(); await flush();
await failure.complete([products('retry-result')]);
assert.deepEqual(failure.shelfHandles(), ['retry-result']);
assert.equal(failure.q('[data-search-intent-retry]').hidden, true);
const slow = setup(); await flush(); await slow.timeout();
assert.equal(slow.pending[0].options.signal.aborted, true);
slow.candidates(0, [products('late')]); await flush();
assert.deepEqual(slow.shelfHandles(), []); assert.match(slow.q('[data-search-intent-copy]').textContent, /could not load/);
const decoding = setup(); await flush();
decoding.candidates(0, [products('slow-card')]); await flush();
decoding.reply(1, `<div data-recommendation-product-card>${card(products('slow-card'))}</div>`, { decode: true }); await flush();
await decoding.timeout(); decoding.pending[1].decode(); await flush();
assert.deepEqual(decoding.shelfHandles(), []); assert.equal(decoding.q('[data-search-intent-retry]').hidden, false);
console.log('PASS search recovery: failed reads retry explicitly; deadlines include card body decoding and late work cannot publish.');

const partial = setup({ native: [] }); await flush();
await partial.complete(Array.from({length:6}, (_, i) => products('partial-' + i)), { 'partial-0': 'error' });
assert.equal(partial.shelfHandles().length, 4);
assert.equal(partial.q('[data-search-intent-retry]').hidden, false);
assert.match(partial.q('[data-search-intent-copy]').textContent, /Some products could not be checked/,
  'Partial card failures must be disclosed even when backfill supplies a full row');

const isolated = setup({query:'my dog eats too fast',scope:'all',intent:'',late:true}); await flush();
isolated.document.body.insertAdjacentHTML('afterbegin', isolated.markup + fixture({query:'my cat eats too fast',scope:'cat',sort:'relevance',category:'',native:[]})); await flush();
assert.equal(isolated.pending.length, 2);
const scopedProducts = [products('scoped-dog'),products('scoped-cat','cat')];
isolated.candidates(0, scopedProducts); isolated.candidates(1, scopedProducts); await flush();
for (const [i, request] of isolated.pending.entries()) if (!request.done) {
  const handle=request.url.match(/products\/([^?]+)/)[1];
  isolated.reply(i, `<div data-recommendation-product-card>${card(scopedProducts.find(p=>p.handle===handle))}</div>`);
}
await flush();
const roots=[...isolated.document.querySelectorAll('petpulse-search-results')];
assert.deepEqual(roots.map(root=>[...root.querySelectorAll('[data-intent-shelf-grid] .rt-card')].map(card=>card.dataset.productHandle)),[['scoped-dog'],['scoped-cat']],
  'Simultaneous sections must not publish into each other’s shelves');
console.log('PASS search boundaries: partial results disclose failures and simultaneous sections stay isolated.');

const leave = setup(); await flush(); leave.window.dispatchEvent(new leave.window.PageTransitionEvent('pagehide')); await flush();
assert.equal(leave.pending[0].options.signal.aborted, true);
leave.candidates(0, [products('old-page')]); await flush(); assert.deepEqual(leave.shelfHandles(), []);
leave.window.dispatchEvent(new leave.window.PageTransitionEvent('pageshow', { persisted: true })); await flush();
await leave.complete([products('restored-page')]); assert.deepEqual(leave.shelfHandles(), ['restored-page']);
const navigated = setup(); await flush(); navigated.dom.reconfigure({ url: 'https://example.test/en/search?q=other' });
navigated.candidates(0, [products('wrong-route')]); await flush(); assert.deepEqual(navigated.shelfHandles(), []);
const late = setup({ late: true }); await flush(); assert.equal(late.pending.length, 0);
late.document.body.insertAdjacentHTML('afterbegin', late.markup); await flush(); assert.equal(late.root.dataset.searchIntentReady, 'true');
const section = late.root; section.remove(); assert.equal(late.pending[0].options.signal.aborted, true);
late.candidates(0, [products('detached')]); await flush(); assert.equal(section.querySelector('[data-search-intent-shelf]').hidden, true);
late.document.body.prepend(section); await flush();
await late.complete([products('reconnected')]); assert.deepEqual(late.shelfHandles(), ['reconnected']);
late.root.remove(); late.document.body.prepend(section); await flush();
late.reply(late.pending.length - 1, '', { ok: false }); await flush();
const beforeRetry = late.pending.length; late.q('[data-search-intent-retry]').click(); await flush();
assert.equal(late.pending.length, beforeRetry + 1, 'Reconnect must leave exactly one retry binding');
console.log('PASS search lifecycle: late section insertion, teardown, reconnect, URL change, pagehide and back/forward restoration own fresh requests.');

const focused = setup({ native: [] }); await flush(); await focused.complete([products('focus-card')]);
focused.q('[data-intent-shelf-grid] a').focus();
focused.window.PetPulseScenarioMatcher.saveVote('focus-card', 's11', -1); await flush();
assert.equal(focused.document.activeElement, focused.q('h1'), 'Hiding an obsolete shelf must retain visible keyboard focus');
await focused.complete([products('focus-card'), products('new-card')]);
assert.deepEqual(focused.shelfHandles(), ['new-card'], 'Negative votes apply to refreshed cards');
const metadata = setup({ category: 'bp-feeding', sort: 'price-ascending' }); await flush();
const expectedTitle = metadata.document.title; const element = metadata.root;
element.remove(); assert.equal(metadata.document.title, 'Search products – Pet Pulse');
assert.equal(metadata.document.head.querySelector('meta[name=description]').content, 'Original description');
metadata.document.body.prepend(element); await flush(); assert.equal(metadata.document.title, expectedTitle);
assert.equal(metadata.document.head.querySelectorAll('meta[name=description]').length, 1);
metadata.document.title = 'Another owner updated the title'; element.remove();
assert.equal(metadata.document.title, 'Another owner updated the title', 'Teardown must not overwrite a newer head owner');
console.log('PASS search ownership: refreshed voting results preserve visible focus; metadata restores only owned values and reconnect is idempotent.');

const bird = setup({ query: 'hard to refill bird feeder', scope: 'bird', intent: 'b01', native: [] }); await flush();
assert.ok(bird.calls[0][0].includes('bird-feeding'));
await bird.complete([
  products('companion', 'bird', 'Automatic Bird Feeder', 'bird-feeding'),
  { ...products('outdoor', 'bird', 'Hummingbird Garden Bird Feeder', 'bird-feeding'), tags: ['bird-feeding', 'species-bird', 'need-b01'] }
]);
assert.deepEqual(bird.shelfHandles(), ['companion'], 'Companion and outdoor bird matches stay separate despite a misleading need tag');
console.log('PASS bird search: animal/category routing works without crossing companion and wild-bird situations.');
for (const env of envs) env.close();
