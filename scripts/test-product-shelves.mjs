import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const sources = ['product-shelf', 'scenario-matcher', 'recently-viewed', 'cart-match-rail', 'product-recommendations'].map(name =>
  fs.readFileSync(new URL('../assets/' + name + '.js', import.meta.url), 'utf8'));
const flush = async () => { for (let i = 0; i < 45; i++) await Promise.resolve(); };
const product = (handle, species = 'cat', available = true) => ({
  handle, title: species + ' Slow Feeder Bowl', product_type: 'Feeding',
  tags: ['bp-feeding', 'species-' + species, 'need-s11'], variants: [{ available }]
});

function setup(stored = []) {
  let document;
  class Element {
    constructor() {
      this.dataset = {}; this.attrs = new Map(); this.listeners = new Map(); this.children = [];
      this.isConnected = true; this.hidden = true; this.selectors = new Map();
    }
    addEventListener(name, fn) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(fn); }
    removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); }
    dispatchEvent(event) { this.listeners.get(event.type)?.forEach(fn => fn(event)); }
    getAttribute(name) { return this.attrs.get(name) ?? null; }
    hasAttribute(name) { return this.attrs.has(name); }
    setAttribute(name, value) { this.attrs.set(name, String(value)); }
    contains(node) { for (let el = node; el; el = el.parent) if (el === this) return true; return false; }
    closest(selector) { for (let el = this; el; el = el.parent) if (selector === '[data-product-handle]' && el.dataset.productHandle) return el; return null; }
    matches(selector) { return this.match === selector; }
    querySelector(selector) { return this.selectors.get(selector) || null; }
    replaceChildren(...nodes) { this.children.forEach(el => { el.isConnected = false; }); this.children = nodes; nodes.forEach(el => { el.parent = this; }); }
    cloneNode() { const el = new Element(); el.dataset = { ...this.dataset }; el.marker = this.marker; el.selectors = this.selectors; return el; }
    focus() { document.activeElement = this; }
    scrollIntoView(options) { this.scroll = options; }
  }
  document = new Element(); document.body = new Element(); document.activeElement = document.body;
  document.importNode = el => el.cloneNode(true);
  const storage = new Map([['petpulse-recent-v1', JSON.stringify(stored)]]);
  const timers = new Map(); let timerId = 0;
  const window = new Element();
  Object.assign(window, {
    Shopify: { routes: { root: '/en/' } }, location: { origin: 'https://example.test', hash: '' },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    setTimeout(fn, ms) { timers.set(++timerId, { fn, ms }); return timerId; }, clearTimeout: id => timers.delete(id)
  });
  const replacements = [];
  window.PetPulseUI = { replaceReturnFocus: (region, replacement) => replacements.push({ region, replacement }) };
  let synced = 0;
  window.PetPulseWishlist = { sync() { synced++; } };
  const registry = new Map();
  const pending = [];
  const context = vm.createContext({
    window, document, HTMLElement: Element, URL, URLSearchParams, AbortController,
    Event: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    customElements: { get: name => registry.get(name), define: (name, cls) => registry.set(name, cls) },
    fetch: (url, options) => new Promise((resolve, reject) => pending.push({ url, options, resolve, reject })),
    DOMParser: class {
      parseFromString(text) {
        const data = JSON.parse(text);
        return { querySelector(selector) {
          if (selector === '[data-situation-candidates]') return data.kind === 'candidates' ? { textContent: JSON.stringify(data.value) } : null;
          if (selector === '[data-recommendation-product-card] .rt-card' && data.kind === 'card') {
            const el = new Element(); el.dataset = { productHandle: data.handle, productAvailable: String(data.available !== false) };
            el.marker = data.marker || 'Shared Liquid card with its original price/options/actions';
            return el;
          }
          return null;
        } };
      }
    }
  });
  sources.forEach(source => vm.runInContext(source, context));
  const make = (name, prefix) => {
    const el = new (registry.get(name))();
    const grid = new Element(), status = new Element(), retry = new Element(), heading = new Element();
    el.selectors.set('[data-' + prefix + '-grid]', grid);
    el.selectors.set('[data-' + prefix + '-status]', status);
    el.selectors.set('[data-' + prefix + '-retry]', retry);
    el.selectors.set('h2', heading);
    if (name === 'cart-match-rail') {
      el.selectors.set('[data-cart-match-heading]', heading);
      el.selectors.set('[data-cart-match-sub]', new Element());
      el.selectors.set('[data-cart-match-all]', new Element());
    }
    return { el, grid, status, retry, heading };
  };
  return {
    window, document, storage, timers, pending, replacements, api: window.PetPulseProductCards,
    matcher: window.PetPulseScenarioMatcher,
    recent: () => make('recently-viewed', 'recently-viewed'), cart: () => make('cart-match-rail', 'cart-match'),
    recommendations(source = product('current-cat')) {
      const result = make('product-recommendations', 'recommendation');
      result.empty = new Element();
      const current = new Element(); current.textContent = JSON.stringify(source);
      result.el.selectors.set('[data-current-product]', current);
      result.el.selectors.set('[data-recommendation-empty]', result.empty);
      result.el.dataset.limit = '2';
      return result;
    },
    reply(index, value, status = 200) { pending[index].resolve({ ok: status < 400, status, json: async () => value, text: async () => JSON.stringify(value) }); },
    card(index, handle, extra = {}) { this.reply(index, { kind: 'card', handle, ...extra }); },
    candidates(index, products, next = null) { this.reply(index, { kind: 'candidates', value: { products, next } }); },
    runTimers(ms) { [...timers].forEach(([id, timer]) => { if (timer.ms === ms) { timers.delete(id); timer.fn(); } }); },
    synced: () => synced
  };
}

const history = setup(['alpha', 'alpha', '../invalid', 'current', 'beta']);
const recent = history.recent(); recent.el.dataset = { current: 'current', limit: '4' }; recent.el.connectedCallback();
assert.equal(history.pending.length, 2, 'Recent history must deduplicate, validate and exclude the current product');
assert.match(history.pending[0].url, /^\/en\/products\/alpha\?section_id=recommendation-product-card$/);
history.card(0, 'alpha', { marker: 'Curated title, correct price and Choose options' });
history.card(1, 'beta', { available: false, marker: 'Unavailable listing with View product' }); await flush();
assert.equal(recent.el.hidden, false);
assert.deepEqual(recent.grid.children.map(card => card.dataset.productHandle), ['alpha', 'beta']);
assert.equal(recent.grid.children[0].marker, 'Curated title, correct price and Choose options', 'Recent cards must keep the shared server-rendered markup');
assert.equal(recent.grid.children[1].dataset.productAvailable, 'false', 'History may retain honest unavailable-product cards');
assert.equal(history.synced(), 1);
assert.equal(history.timers.size, 0);
console.log('PASS: recently viewed uses validated, ordered, localized shared product cards without dropping honest unavailable listings.');

const race = setup(['alpha']); const re = race.recent(); re.el.connectedCallback();
re.el.isConnected = false; re.el.disconnectedCallback();
assert.equal(race.pending[0].options.signal.aborted, true);
re.el.isConnected = true; re.el.connectedCallback();
race.card(1, 'alpha', { marker: 'fresh' }); await flush();
race.card(0, 'alpha', { marker: 'stale' }); await flush();
assert.equal(re.grid.children[0].marker, 'fresh');
assert.equal(race.window.listeners.get('storage').size, 1, 'Reconnect must not duplicate listeners');
race.storage.set('petpulse-recent-v1', JSON.stringify(['beta']));
race.window.dispatchEvent({ type: 'storage', key: 'petpulse-recent-v1' });
race.card(2, 'beta'); await flush();
assert.equal(re.grid.children[0].dataset.productHandle, 'beta');
console.log('PASS: recent-history disconnect/reconnect and storage updates reject old loads and retain one listener.');

const slow = setup(['alpha', 'beta']); const sr = slow.recent(); sr.el.connectedCallback();
slow.card(0, 'alpha'); await flush(); slow.runTimers(12000); await flush();
assert.equal(sr.grid.children.length, 1);
assert.equal(sr.retry.hidden, false);
assert.equal(sr.grid.getAttribute('aria-busy'), 'false');
assert.match(sr.status.textContent, /1 could not be loaded/);
slow.card(1, 'beta'); await flush();
assert.equal(sr.grid.children.length, 1, 'Late decoding after timeout must not change the shelf');
sr.retry.focus(); sr.retry.dispatchEvent({ type: 'click' });
assert.equal(slow.document.activeElement, sr.heading, 'Retry must not lose keyboard focus when the button hides');
slow.card(2, 'alpha'); slow.card(3, 'beta'); await flush();
assert.equal(sr.grid.children.length, 2);
assert.equal(sr.retry.hidden, true);
const mismatch = setup(['alpha']); const mr = mismatch.recent(); mr.el.connectedCallback();
mismatch.card(0, 'unrelated'); await flush();
assert.equal(mr.grid.children.length, 0);
assert.match(mr.status.textContent, /could not be loaded/);
console.log('PASS: partial timeout, late response, retry focus and mismatched fragments have recoverable recent-history states.');

const paging = setup(); const controller = new AbortController();
const loading = paging.api.candidates('tag:need-s11 AND tag:species-cat', controller.signal);
paging.candidates(0, [product('alpha')], '/en/search?page=2&q=old'); await flush();
assert.match(paging.pending[1].url, /page=2/);
assert.equal(new URL(paging.pending[1].url, 'https://example.test').searchParams.get('q'), 'tag:need-s11 AND tag:species-cat');
paging.candidates(1, [product('alpha'), product('beta')]);
assert.deepEqual(Array.from(await loading, item => item.handle), ['alpha', 'beta']);
const unsafe = setup(); const unsafeLoad = unsafe.api.candidates('tag:need-s11', new AbortController().signal);
unsafe.candidates(0, [], 'https://unrelated.test/en/search?page=2');
await assert.rejects(unsafeLoad, /Invalid next search page/);
assert.equal(unsafe.pending.length, 1, 'Pagination must stay on the store search endpoint');
const capped = setup();
const cappedLoad = capped.api.candidates('tag:need-s11', new AbortController().signal);
for (let i = 0; i < 8; i++) {
  capped.candidates(i, [product('same')], '/en/search?page=' + (i + 2));
  await flush();
}
await assert.rejects(cappedLoad, /complete-search limit/, 'A capped read must not be reported as a complete empty search');
const decoding = setup(['alpha']); const dr = decoding.recent(); dr.el.connectedCallback();
let finishDecode;
decoding.pending[0].resolve({ ok: true, text: () => new Promise(resolve => { finishDecode = resolve; }) });
await flush(); decoding.runTimers(12000); await flush();
assert.equal(dr.retry.hidden, false, 'The timeout must cover body decoding as well as network headers');
finishDecode(JSON.stringify({ kind: 'card', handle: 'alpha' })); await flush();
assert.equal(dr.grid.children.length, 0);
console.log('PASS: candidate pagination preserves need/species query, deduplicates products and rejects unrelated destinations.');

const cart = setup(); const cr = cart.cart();
cart.matcher.saveVote('rejected-cat', 's11', -1);
cr.el.connectedCallback();
assert.equal(cart.pending[0].url, '/en/cart.js');
cart.reply(0, { items: [{ handle: 'source-cat' }] }); await flush();
cart.reply(1, product('source-cat')); await flush();
const query = new URL(cart.pending[2].url, 'https://example.test').searchParams.get('q');
assert.equal(query, '(tag:need-s11 OR tag:bp-feeding) AND tag:species-cat');
const legacy = product('correct-cat'); legacy.tags = ['bp-feeding', 'species-cat'];
cart.candidates(2, [product('source-cat'), product('wrong-dog', 'dog'), product('out-of-stock', 'cat', false), product('rejected-cat'), legacy,
  { ...product('generic-bowl'), title: 'Plain Cat Bowl', tags: ['bp-feeding', 'species-cat'] }]);
await flush();
assert.equal(cart.pending.length, 4, 'Cart must fetch only the available, compatible, unvetoed alternative');
assert.match(cart.pending[3].url, /correct-cat\?section_id=recommendation-product-card/);
cart.card(3, 'correct-cat'); await flush();
assert.deepEqual(cr.grid.children.map(card => card.dataset.productHandle), ['correct-cat']);
assert.equal(cr.el.hidden, false);
assert.match(cr.heading.textContent, /Finishes every meal too quickly/);
assert.equal(cart.replacements.at(-1).replacement, cr.heading, 'Replacing cards must rebase active overlay return focus to a persistent heading');
const stock = setup(); const st = stock.cart(); st.el.connectedCallback();
stock.reply(0, { items: [{ handle: 'source' }] }); await flush();
stock.reply(1, product('source')); await flush();
stock.candidates(2, [product('was-available')]); await flush();
stock.card(3, 'was-available', { available: false }); await flush();
assert.equal(st.grid.children.length, 0, 'An option that becomes unavailable between candidate and card requests must not be recommended');
assert.equal(st.retry.hidden, false);
console.log('PASS: cart alternatives exclude existing cart items, wrong species, unavailable products and rejected votes before rendering.');

const birds = setup(); const br = birds.cart(); br.el.connectedCallback();
birds.reply(0, { items: [{ handle: 'garden-source' }] }); await flush();
const wild = { handle: 'garden-source', title: 'Outdoor Hummingbird Feeder', product_type: 'Bird Feeding', tags: ['bp-feeding', 'species-bird', 'need-w08'], variants: [{ available: true }] };
birds.reply(1, wild); await flush();
const birdQuery = new URL(birds.pending[2].url, 'https://example.test').searchParams.get('q');
const wildNeed = birdQuery.match(/tag:need-(w\d+)/)?.[1];
assert.ok(wildNeed && birdQuery.endsWith(' AND tag:species-bird'));
birds.candidates(2, [
  { ...wild, handle: 'wrong-companion', title: 'Parrot Hanging Feeder', tags: ['bp-feeding', 'species-bird', 'need-' + wildNeed] },
  { ...wild, handle: 'right-outdoor', tags: ['bp-feeding', 'species-bird', 'need-' + wildNeed] }
]); await flush();
assert.match(birds.pending[3].url, /right-outdoor/);
birds.card(3, 'right-outdoor'); await flush();
assert.deepEqual(br.grid.children.map(card => card.dataset.productHandle), ['right-outdoor']);
console.log('PASS: wild-bird carts cannot recommend companion-bird equipment even when an incorrect audited tag exists.');

const refresh = setup(); const rr = refresh.cart(); rr.el.connectedCallback();
refresh.reply(0, { items: [{ handle: 'old-source' }] }); await flush();
refresh.document.dispatchEvent({ type: 'petpulse:cart-refresh' });
assert.equal(refresh.pending[1].options.signal.aborted, true, 'Cart changes invalidate old work immediately, including during debounce');
refresh.reply(1, product('old-source')); await flush();
assert.equal(refresh.pending.length, 2, 'An old source response must not launch a new candidate search');
refresh.runTimers(100); refresh.reply(2, { items: [] }); await flush();
assert.equal(rr.el.hidden, true);
rr.el.isConnected = false; rr.el.disconnectedCallback();
assert.equal(refresh.document.listeners.get('petpulse:cart-refresh').size, 0);
const cartTimeout = setup(); const tr = cartTimeout.cart(); tr.el.connectedCallback();
cartTimeout.runTimers(12000); await flush();
assert.equal(tr.el.hidden, false);
assert.equal(tr.retry.hidden, false);
assert.match(tr.status.textContent, /Your cart is unchanged/);
assert.equal(tr.grid.getAttribute('aria-busy'), 'false');
cartTimeout.reply(0, { items: [{ handle: 'too-late' }] }); await flush();
assert.equal(cartTimeout.pending.length, 1, 'A timed-out cart response must not resume work');
console.log('PASS: cart refresh, debounce, teardown, timeout recovery and late responses cannot publish stale recommendations.');

const votes = setup();
votes.matcher.saveVote('already-in-search', 's11', 1);
votes.matcher.saveVote('source', 's11', 1);
for (let i = 1; i <= 6; i++) votes.matcher.saveVote('outside-' + i, 's11', 1);
votes.matcher.saveVote('no-fit', 's11', -1);
votes.matcher.saveVote('../invalid', 's11', 1);
assert.equal(votes.matcher.votedHandles(['s11']).includes('../invalid'), false);
assert.equal(votes.matcher.saveVote('__proto__', 's11', 1), false);
assert.equal(votes.matcher.saveVote('valid-handle', 'constructor', 1), false);
assert.equal(votes.matcher.saveVote('constructor', 's12', 1), true);
assert.equal(votes.matcher.voteFor('constructor', 's12'), 1, 'Valid handles that match Object property names still persist normally');
votes.matcher.saveVote('constructor', 's12', 0);
const votedPool = votes.api.situationPool(product('source'), [{ id: 's11' }], 'cat', new AbortController().signal);
votes.candidates(0, [product('already-in-search')]); await flush();
assert.equal(votes.pending.length, 5, 'Only four voted-product reads may be active at once');
for (let index = 1; index < 7; index++) {
  const handle = votes.pending[index].url.match(/products\/(.+)\.js/)?.[1];
  assert.ok(handle?.startsWith('outside-'));
  votes.reply(index, { ...product(handle), tags: ['bp-toys', 'species-cat'] }); await flush();
}
const votedResult = await votedPool;
assert.equal(votedResult.products.length, 7, 'Explicit fits outside the primary category must be discoverable');
assert.equal(votedResult.incomplete, false);
assert.equal(new Set(votedResult.products.map(item => item.handle)).size, 7);
assert.equal(votes.matcher.rank(votedResult.products, [{ id: 's11' }], 'cat', 24).length, 7);
const missingVote = setup(); missingVote.matcher.saveVote('missing-fit', 's11', 1);
const partialPool = missingVote.api.situationPool(product('source'), [{ id: 's11' }], 'cat', new AbortController().signal);
missingVote.candidates(0, [product('available-match')]); await flush();
missingVote.pending[1].reject(new Error('Deleted voted product'));
assert.equal((await partialPool).incomplete, true);
console.log('PASS: explicit cross-category fit votes are validated, deduplicated and fetched with bounded concurrency and honest partial failure.');

const pdp = setup(), pr = pdp.recommendations();
pdp.matcher.saveVote('rejected', 's11', -1);
pr.el.connectedCallback();
pdp.candidates(0, [product('current-cat'), product('wrong-dog', 'dog'), product('not-available', 'cat', false), product('rejected'), product('first'), product('second')]); await flush();
assert.equal(pdp.pending.length, 3, 'Product alternatives must exclude self, wrong species, rejected fits and unavailable products');
const requested = pdp.pending.slice(1).map(request => request.url.match(/products\/(.+)\?/)[1]);
assert.deepEqual(requested, ['first', 'second']);
pdp.card(1, 'first'); pdp.card(2, 'second'); await flush();
assert.deepEqual(pr.grid.children.map(card => card.dataset.productHandle), ['first', 'second']);
assert.equal(pr.retry.hidden, true);
assert.equal(pr.grid.getAttribute('aria-busy'), 'false');
assert.match(pr.status.textContent, /2 alternatives shown/);
pdp.matcher.saveVote('first', 's11', -1);
pdp.runTimers(80); pdp.candidates(3, [product('first'), product('second')]); await flush();
assert.match(pdp.pending[4].url, /second\?section_id/);
pdp.card(4, 'second'); await flush();
assert.deepEqual(pr.grid.children.map(card => card.dataset.productHandle), ['second']);
assert.match(pr.status.textContent, /Updated using your situation votes/);
console.log('PASS: product-page alternatives use real cards, species/availability/evidence and votes on any candidate.');

const refill = setup(), rf = refill.recommendations(); rf.el.connectedCallback();
refill.candidates(0, [product('first'), product('second'), product('third')]); await flush();
refill.card(1, 'first', { available: false }); refill.pending[2].reject(new Error('Card failed')); await flush();
assert.match(refill.pending[3].url, /third\?section_id/);
refill.card(3, 'third'); await flush();
assert.deepEqual(rf.grid.children.map(card => card.dataset.productHandle), ['third']);
assert.equal(rf.retry.hidden, false);
assert.match(rf.status.textContent, /no longer available/);
console.log('PASS: live card availability is rechecked and failed slots are backfilled without caching stale stock.');

const stalePdp = setup(), sp = stalePdp.recommendations(); sp.el.connectedCallback();
stalePdp.matcher.saveVote('current-cat', 's11', -1);
assert.equal(stalePdp.pending[0].options.signal.aborted, true);
stalePdp.candidates(0, [product('late')]); await flush();
stalePdp.runTimers(80); await flush();
assert.equal(sp.grid.children.length, 0);
assert.match(sp.empty.textContent, /No situation fit is verified/);
assert.equal(stalePdp.pending.length, 1, 'A source veto must not issue speculative category-only requests');
stalePdp.matcher.saveVote('current-cat', 's11', 0); stalePdp.runTimers(80);
stalePdp.candidates(1, [product('current')]); await flush(); stalePdp.card(2, 'current'); await flush();
sp.el.isConnected = false; sp.el.disconnectedCallback();
assert.equal(stalePdp.document.listeners.get('petpulse:situation-vote').size, 0);
sp.el.isConnected = true; sp.el.connectedCallback(); sp.el.connectedCallback();
assert.equal(stalePdp.document.listeners.get('petpulse:situation-vote').size, 1);
assert.equal(stalePdp.pending.length, 4, 'A reconnected section must reload, with one set of listeners');
stalePdp.candidates(3, []); await flush();
stalePdp.window.dispatchEvent({ type: 'storage', key: stalePdp.matcher.feedbackStorageKey });
stalePdp.runTimers(80); assert.equal(stalePdp.pending.length, 5);
sp.el.disconnectedCallback();
const detachedRequestCount = stalePdp.pending.length;
await sp.el.load();
assert.equal(stalePdp.pending.length, detachedRequestCount, 'A queued observer callback cannot start work after section removal');
console.log('PASS: source-vote cancellation, undo, section reconnection and cross-tab vote updates reject stale product results.');

const slowPdp = setup(), sl = slowPdp.recommendations(); sl.el.connectedCallback();
slowPdp.candidates(0, [product('slow-card')]); await flush();
let decodeCard;
slowPdp.pending[1].resolve({ ok: true, text: () => new Promise(resolve => { decodeCard = resolve; }) }); await flush();
slowPdp.runTimers(12000); await flush();
assert.equal(sl.retry.hidden, false);
decodeCard(JSON.stringify({ kind: 'card', handle: 'slow-card' })); await flush();
assert.equal(sl.grid.children.length, 0);
slowPdp.document.activeElement = sl.retry;
const retryPdp = sl.el.onRetry();
assert.equal(slowPdp.document.activeElement, sl.heading);
slowPdp.candidates(2, [product('recovered')]); await flush(); slowPdp.card(3, 'recovered'); await retryPdp;
assert.equal(sl.retry.hidden, true);
assert.equal(slowPdp.document.activeElement, sl.heading);
console.log('PASS: product-card timeout includes body decoding, late work stays discarded and retry keeps keyboard focus.');

const birdPdp = setup(), bp = birdPdp.recommendations(wild); bp.el.connectedCallback();
const sourceBirdQuery = new URL(birdPdp.pending[0].url, 'https://example.test').searchParams.get('q');
const sourceBirdNeed = sourceBirdQuery.match(/tag:need-(w\d+)/)[1];
birdPdp.candidates(0, [
  { ...wild, handle: 'companion', title: 'Parrot Hanging Feeder', tags: ['bp-feeding', 'species-bird', 'need-' + sourceBirdNeed] },
  { ...wild, handle: 'garden-alternative' }
]); await flush();
assert.match(birdPdp.pending[1].url, /garden-alternative/);
birdPdp.card(1, 'garden-alternative'); await flush();
assert.deepEqual(bp.grid.children.map(card => card.dataset.productHandle), ['garden-alternative']);
console.log('PASS: product-page alternatives preserve companion/wild-bird context despite incorrect need tags.');

const allAffirmed = setup(), aa = allAffirmed.recommendations();
['s11', 's12', 's13', 's14'].forEach(id => allAffirmed.matcher.saveVote('current-cat', id, 1));
aa.el.connectedCallback();
const affirmedQuery = new URL(allAffirmed.pending[0].url, 'https://example.test').searchParams.get('q');
['s11', 's12', 's13', 's14'].forEach(id => assert.ok(affirmedQuery.includes('tag:need-' + id), 'Never hide an explicit fit behind the default three-reason limit'));
allAffirmed.candidates(0, []); await flush(); aa.el.disconnectedCallback();
const badFeedback = setup(); badFeedback.storage.set(badFeedback.matcher.feedbackStorageKey, '[{"s11":1}]');
assert.equal(badFeedback.matcher.votedHandles(['s11']).length, 0, 'An array-shaped feedback record must not create product handles');
assert.equal(badFeedback.matcher.saveVote('normal-product', 's11', 1), true);
assert.equal(badFeedback.matcher.voteFor('normal-product', 's11'), 1);
