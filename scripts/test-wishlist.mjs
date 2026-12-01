import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../assets/wishlist.js', import.meta.url), 'utf8');
const bureau = fs.readFileSync(new URL('../assets/bureau.js', import.meta.url), 'utf8');
const flush = async () => { for (let i = 0; i < 35; i++) await Promise.resolve(); };
const product = (handle, extra = {}) => ({
  handle, title: handle, available: true, price: 123456, compare_at_price: null,
  featured_image: 'https://cdn.example.test/pet.jpg',
  variants: [{ id: 123, available: true }], ...extra
});

function setup(initial = [], raw) {
  let document;
  class Element {
    constructor(attrs = {}) {
      this.attrs = new Map(Object.entries(attrs)); this.listeners = new Map();
      this.children = []; this.isConnected = true; this.hidden = false;
      this.style = { setProperty() {} }; this.offsetParent = {};
      const classes = new Set();
      this.classList = { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c), toggle(c, on) { if (on) classes.add(c); else classes.delete(c); } };
    }
    getAttribute(name) { return this.attrs.get(name) ?? null; }
    setAttribute(name, value) { this.attrs.set(name, String(value)); }
    hasAttribute(name) { return this.attrs.has(name); }
    addEventListener(name, fn) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(fn); }
    dispatchEvent(event) { this.listeners.get(event.type)?.forEach(fn => fn(event)); }
    append(el) { this.children.push(el); el.parent = this; return el; }
    contains(el) { for (let node = el; node; node = node.parent) if (node === this) return true; return false; }
    closest(selector) {
      for (let node = this; node; node = node.parent) {
        if (selector === '[inert]' && node.inert) return node;
        const name = selector.match(/^\[([^\]]+)\]$/)?.[1];
        if (name && node.hasAttribute(name)) return node;
      }
      return null;
    }
    querySelectorAll(selector) {
      const all = this.children.flatMap(child => [child, ...child.querySelectorAll('*')]);
      if (selector === '*') return all;
      return all.filter(el => selector.split(',').some(part => {
        const name = part.trim().match(/^\[([^\]=]+)\]$/)?.[1];
        return name ? el.hasAttribute(name) : part.trim() === 'button' && el.button;
      }));
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    focus() { document.activeElement = this; }
    set innerHTML(html) {
      if (this.contains(document.activeElement)) document.activeElement = document.body;
      this.children.forEach(child => { child.isConnected = false; });
      this.children = []; this.html = html;
      for (const match of html.matchAll(/<li[^>]*data-wishlist-item="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)) {
        const row = this.append(new Element({ 'data-wishlist-item': match[1] }));
        for (const button of match[2].matchAll(/<button([^>]+)>/g)) {
          const attrs = Object.fromEntries([...button[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(value => [value[1], value[2]]));
          const control = row.append(new Element(attrs)); control.button = true;
        }
      }
    }
    get innerHTML() { return this.html || ''; }
  }
  const body = new Element();
  const root = new Element(); root.clientWidth = 1280;
  document = new Element(); document.body = body; document.documentElement = root;
  document.readyState = 'complete'; document.activeElement = body;
  const drawer = body.append(new Element());
  const close = drawer.append(new Element({ 'data-autofocus': '' })); close.button = true;
  const list = drawer.append(new Element({ 'data-wishlist-list': '' }));
  const empty = drawer.append(new Element({ 'data-wishlist-empty': '' }));
  const status = drawer.append(new Element({ 'data-wishlist-status': '' }));
  const retry = drawer.append(new Element({ 'data-wishlist-retry': '' })); retry.button = true;
  const opener = body.append(new Element({ 'data-wishlist-open': '' })); opener.button = true;
  const live = new Element();
  const cartEl = body.append(new Element());
  const cartClose = cartEl.append(new Element({ 'data-autofocus': '' })); cartClose.button = true;
  document.getElementById = id => ({ RtWishlistDrawer: drawer, RtLiveRegion: live, RtCartDrawer: cartEl })[id];
  document.querySelectorAll = selector => body.querySelectorAll(selector);
  const values = new Map([['petpulse-wishlist-v1', raw ?? JSON.stringify(initial)]]);
  const timers = new Map(); let timerId = 0;
  const windowListeners = new Map();
  const window = {
    innerWidth: 1280, Shopify: { routes: { root: '/en/' } },
    localStorage: {
      getItem(key) { if (this.failRead) throw new Error('Storage blocked'); return values.get(key); },
      setItem(key, value) { if (this.failWrite) throw new Error('Storage full'); values.set(key, value); }
    },
    setTimeout(fn, ms) { timers.set(++timerId, { fn, ms }); return timerId; },
    clearTimeout(id) { timers.delete(id); },
    addEventListener(name, fn) { windowListeners.set(name, fn); }
  };
  const pending = [];
  const errors = [];
  const context = vm.createContext({
    window, document, root, AbortController, FormData, console,
    CustomEvent: class { constructor(type) { this.type = type; } },
    $: (selector, el = document) => el.querySelector(selector),
    $$: (selector, el = document) => el.querySelectorAll(selector),
    announce() {},
    fetch: (url, options) => new Promise((resolve, reject) => pending.push({ url, options, resolve, reject }))
  });
  vm.runInContext(bureau.slice(bureau.indexOf('  var moneyFormat ='), bureau.indexOf('  /* --- Cart ---')), context);
  vm.runInContext(bureau.slice(bureau.indexOf('  var Cart = {'), bureau.indexOf('  /* Delegated cart line controls */')), context);
  context.QuickView = { session: 0, overlay: { isOpen: () => false } };
  const cart = context.Cart;
  cart.drawer = context.Overlay(cartEl);
  cart.refresh = async () => ({});
  cart.showError = (_, message) => errors.push(message);
  window.PetPulseUI = { createOverlay: context.Overlay, formatMoney: context.formatMoney };
  window.PetPulseCart = cart;
  vm.runInContext(source, context);
  document.activeElement = opener;
  const click = target => document.dispatchEvent({ type: 'click', target, preventDefault() {} });
  return {
    window, document, context, drawer, list, empty, status, retry, opener, live, cart, cartEl, cartClose, close,
    pending, errors, values, click, windowListeners,
    api: window.PetPulseWishlist,
    stored: () => JSON.parse(values.get('petpulse-wishlist-v1')),
    reply(index, data, status = 200) { pending[index].resolve({ ok: status < 400, status, json: async () => data }); },
    runTimers(ms) { [...timers].forEach(([id, timer]) => { if (timer.ms === ms) { timers.delete(id); timer.fn(); } }); }
  };
}

const normalized = setup([], JSON.stringify(['alpha', 'alpha', null, '../invalid', 'beta']));
assert.equal(normalized.drawer.inert, true, 'Closed saved items must be removed from keyboard navigation');
normalized.api.open(normalized.opener);
assert.equal(normalized.pending.length, 2, 'Invalid/duplicate handles must not create repeated requests');
assert.match(normalized.pending[0].url, /^\/en\/products\//, 'Saved product fetches retain the locale root');
normalized.reply(0, product('alpha', { price_varies: true, variants: [{ id: 1, available: false }, { id: 2, available: true }] }));
normalized.reply(1, product('beta'));
await flush();
assert.match(normalized.list.innerHTML, /Choose options/, 'Multiple variants must preserve choice even if only one is in stock');
assert.match(normalized.list.innerHTML, /From \$1,234\.56/, 'A varied price must be labelled From and use the shared formatter');
assert.match(normalized.list.innerHTML, /href="\/en\/products\/alpha"/);
assert.equal(normalized.list.querySelectorAll('[data-wishlist-add]').length, 1);
assert.equal(normalized.retry.hidden, true);
assert.equal(normalized.window.PetPulseUI.formatMoney(123456, '{{amount_no_decimals}}'), '1,235');
assert.equal(normalized.window.PetPulseUI.formatMoney(123456, '€{{amount_with_comma_separator}}'), '€1.234,56');
console.log('PASS: normalized saved handles, locale routes, genuine variant choice and shared money formatting.');

const quota = setup(['alpha']);
quota.window.localStorage.failWrite = true;
assert.equal(quota.api.toggle('beta'), false);
assert.deepEqual(quota.stored(), ['alpha'], 'Failed storage writes must not pretend to save a product');
assert.match(quota.live.textContent, /could not save/);
const full = setup(Array.from({ length: 24 }, (_, i) => `saved-${i}`));
assert.equal(full.api.toggle('overflow'), false);
assert.equal(full.stored().length, 24);
assert.equal(full.stored().includes('saved-23'), true, 'Saving past the limit must not silently evict an existing item');
const malformed = setup([], '{bad json');
assert.equal(malformed.api.toggle('valid-product'), true);
assert.deepEqual(malformed.stored(), ['valid-product']);
const blocked = setup(['alpha']);
blocked.window.localStorage.failRead = true;
blocked.api.open(blocked.opener);
assert.equal(blocked.empty.hidden, true, 'Blocked storage is not an empty wishlist');
assert.match(blocked.status.textContent, /could not read/);
assert.equal(blocked.retry.hidden, false);
console.log('PASS: storage failures, malformed data and the save limit have honest behavior without silent eviction.');

const race = setup(['alpha']);
race.api.open(race.opener);
race.api.toggle('beta');
assert.equal(race.pending[0].options.signal.aborted, true);
race.reply(1, product('beta')); race.reply(2, product('alpha', { title: 'Fresh alpha' }));
await flush();
const latest = race.list.innerHTML;
race.reply(0, product('alpha', { title: 'Stale alpha' }));
await flush();
assert.equal(race.list.innerHTML, latest, 'An older request must not replace the current saved list');
const removedControl = race.list.querySelector('[data-wishlist-remove]');
race.click(removedControl); race.click(removedControl);
assert.equal(race.stored().includes('beta'), false, 'Repeated removal must not toggle an already removed item back on');
race.api.close();
race.reply(3, product('alpha'));
await flush();
assert.equal(race.drawer.classList.contains('is-open'), false);
console.log('PASS: overlapping loads, repeated removal and late completion after dismissal cannot restore stale items.');

const timeout = setup(['alpha', 'beta']);
timeout.api.open(timeout.opener);
timeout.reply(0, product('alpha'));
await flush(); timeout.runTimers(10000); await flush();
assert.match(timeout.list.innerHTML, /data-wishlist-item="alpha"/);
assert.match(timeout.list.innerHTML, /data-wishlist-item="beta"/);
assert.match(timeout.list.innerHTML, /Product details could not be loaded/);
assert.equal(timeout.retry.hidden, false);
assert.equal(timeout.list.getAttribute('aria-busy'), 'false');
const failedState = timeout.list.innerHTML;
timeout.reply(1, product('beta')); await flush();
assert.equal(timeout.list.innerHTML, failedState, 'A product decoded after timeout must not silently replace the retry state');
timeout.click(timeout.retry);
timeout.reply(2, product('alpha')); timeout.reply(3, product('beta')); await flush();
assert.equal(timeout.retry.hidden, true, 'Retry must recover without losing saved handles');
const missing = setup(['deleted']); missing.api.open(missing.opener);
missing.reply(0, {}, 404); await flush();
assert.match(missing.list.innerHTML, /Listing could not be found/);
assert.equal(missing.empty.hidden, true);
assert.deepEqual(missing.stored(), ['deleted'], 'A server failure must not delete a saved item');
console.log('PASS: partial timeout, late decoding, retry and missing-product recovery preserve saved items.');

const focus = setup(['alpha', 'beta']); focus.api.open(focus.opener);
focus.reply(0, product('alpha')); focus.reply(1, product('beta')); await flush();
const firstRemove = focus.list.querySelector('[data-wishlist-remove]');
firstRemove.focus(); focus.click(firstRemove);
focus.reply(2, product('beta')); await flush();
assert.equal(focus.document.activeElement.getAttribute('data-wishlist-remove'), 'beta', 'Removing a row must focus the next surviving control');
focus.click(focus.document.activeElement);
assert.equal(focus.document.activeElement, focus.close, 'Removing the last row must move focus to the persistent close button');
console.log('PASS: saved-row replacement and removal preserve usable keyboard focus.');

const handoff = setup(['alpha']); handoff.api.open(handoff.opener);
handoff.reply(0, product('alpha')); await flush();
const add = handoff.list.querySelector('[data-wishlist-add]'); add.focus(); handoff.click(add);
handoff.reply(1, product('alpha')); await flush(); handoff.runTimers(60);
assert.equal(handoff.drawer.classList.contains('is-open'), false);
assert.equal(handoff.cart.drawer.isOpen(), true);
assert.equal(handoff.document.body.style.overflow, 'hidden', 'Closing saved items underneath cart must retain the scroll lock');
assert.equal(handoff.document.activeElement, handoff.cartClose, 'Saved-items closure must not steal focus from the cart confirmation');
handoff.cart.drawer.close();
assert.equal(handoff.document.activeElement, handoff.opener, 'Closing confirmation returns to the stable saved-items opener');
assert.equal(handoff.document.body.style.overflow, '');

const delayed = setup(['alpha']); delayed.api.open(delayed.opener);
delayed.reply(0, product('alpha')); await flush();
delayed.click(delayed.list.querySelector('[data-wishlist-add]'));
delayed.api.close(); delayed.api.open(delayed.opener);
delayed.reply(2, product('alpha')); await flush();
delayed.reply(1, product('alpha')); await flush();
assert.equal(delayed.drawer.classList.contains('is-open'), true, 'An old add must leave a newly opened saved-items session alone');
assert.equal(delayed.cart.drawer.isOpen(), false, 'An old add must not cover a newer task');
const departing = setup(['alpha']); departing.api.open(departing.opener);
departing.reply(0, product('alpha')); await flush();
departing.click(departing.list.querySelector('[data-wishlist-add]'));
departing.windowListeners.get('pagehide')();
departing.reply(1, product('alpha')); await flush();
assert.equal(departing.cart.drawer.isOpen(), false, 'A confirmation must not open after leaving the page');
departing.windowListeners.get('pageshow')({ persisted: true });
assert.equal(departing.pending.length, 3, 'Restoring a cached open drawer must refresh product details');
departing.reply(2, product('alpha', { title: 'Updated after return' })); await flush();
assert.match(departing.list.innerHTML, /Updated after return/);
console.log('PASS: real shared overlay/cart integration preserves scroll lock, focus, and newer sessions during delayed adds.');
