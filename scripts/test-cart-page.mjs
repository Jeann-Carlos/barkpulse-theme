import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Exercise the production cart synchronizer with controlled network responses,
// including responses that ignore cancellation and focus lost on node moves.
const pending = [], timers = new Map(), registry = new Map();
let timerId = 0, document;
class Element {
  constructor(match = '') {
    this.match = match; this.dataset = {}; this.attrs = new Map(); this.children = [];
    this.listeners = new Map(); this.isConnected = true; this.hidden = false;
    const classes = new Set();
    this.classList = { add: x => classes.add(x), remove: x => classes.delete(x), contains: x => classes.has(x) };
  }
  addEventListener(name, fn) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(fn); }
  removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); }
  dispatchEvent(event) { this.listeners.get(event.type)?.forEach(fn => fn(event)); }
  getAttribute(name) { return this.attrs.get(name) ?? null; }
  hasAttribute(name) { return this.attrs.has(name); }
  setAttribute(name, value) { this.attrs.set(name, String(value)); }
  removeAttribute(name) { this.attrs.delete(name); }
  contains(node) { for (let el = node; el; el = el.parent) if (el === this) return true; return false; }
  closest(selector) {
    for (let el = this; el; el = el.parent) {
      if (el.match === selector || (selector === '[inert]' && el.inert) || el.hasAttribute(selector.slice(1, -1))) return el;
    }
    return null;
  }
  append(...nodes) { nodes.forEach(node => { node.parent = this; this.children.push(node); }); }
  querySelectorAll(selector) {
    const matches = node => node.match === selector || (selector.startsWith('[') && !selector.includes(',') && node.hasAttribute(selector.slice(1, -1)))
      || (selector.includes('[data-line] button') && ['[data-line-qty]', '[data-cart-page-checkout]'].includes(node.match));
    return this.children.flatMap(node => [...(matches(node) ? [node] : []), ...node.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  replaceWith(node) {
    const parent = this.parent;
    if (node.parent) {
      if (node.contains(document.activeElement)) document.activeElement = document.body;
      node.parent.children = node.parent.children.filter(child => child !== node);
    }
    if (this.contains(document.activeElement)) document.activeElement = document.body;
    parent.children[parent.children.indexOf(this)] = node;
    node.parent = parent; this.parent = null; this.isConnected = false;
  }
  focus() { document.activeElement = this; }
}
document = new Element(); document.body = new Element(); document.activeElement = document.body;
document.importNode = node => node; // Parsed fixtures already have independent trees.
const window = new Element();
Object.assign(window, {
  Shopify: { routes: { root: '/en/' } }, location: { origin: 'https://example.test' },
  setTimeout(fn, ms) { timers.set(++timerId, { fn, ms }); return timerId; }, clearTimeout: id => timers.delete(id)
});
const focusRebases = [], errors = [];
window.PetPulseUI = { replaceReturnFocus: (old, next) => focusRebases.push({ old, next }) };
const fragments = new Map();
const context = vm.createContext({
  window, document, HTMLElement: Element, AbortController, URL, URLSearchParams,
  CustomEvent: class { constructor(type) { this.type = type; } },
  customElements: { get: name => registry.get(name), define: (name, cls) => registry.set(name, cls) },
  fetch: (url, options) => new Promise((resolve, reject) => pending.push({ url, options, resolve, reject })),
  DOMParser: class { parseFromString(html) { return { querySelector: () => fragments.get(html) || null }; } },
  $: (selector, scope = document) => scope.querySelector(selector),
  $$: (selector, scope = document) => scope.querySelectorAll(selector),
  QuickView: { session: 0 }, announce() {}, FOCUSABLE: 'button', console
});
const source = name => fs.readFileSync(new URL('../assets/' + name + '.js', import.meta.url), 'utf8');
vm.runInContext(source('product-shelf'), context);
vm.runInContext(source('cart-page'), context);
const Page = registry.get('petpulse-cart-page'), page = new Page();
page.match = 'petpulse-cart-page'; page.dataset = { cartUrl: '/en/cart', cartSection: 'template__main' };
const status = new Element('[data-cart-page-status]'), recovery = new Element('[data-cart-page-recovery]');
page.append(status, recovery); document.append(page); page.connectedCallback();
const cart = (quantity = 1) => ({ item_count: quantity, items: quantity ? [{ key: 'variant:key', quantity }] : [] });
function fragment(value, marker = '') {
  const content = new Element('[data-cart-page-content]'); content.marker = marker;
  content.append(new Element('h1'));
  value.items.forEach(item => {
    const row = new Element('[data-line]'); row.dataset = { lineKey: item.key, lineQuantity: String(item.quantity) };
    const qty = new Element('[data-line-qty]'); qty.setAttribute('data-line-qty', ''); row.append(qty); content.append(row);
  });
  if (value.items.length) content.append(new Element('[data-cart-page-extras]'), new Element('[data-cart-page-accelerated]'), new Element('[data-cart-page-checkout]'));
  return content;
}
const flush = async () => { for (let i = 0; i < 45; i++) await Promise.resolve(); };
const reply = (index, value, marker = '') => {
  const token = 'html-' + index; const el = fragment(value, marker); fragments.set(token, el);
  pending[index].resolve({ ok: true, text: async () => token }); return el;
};

page.append(fragment(cart(0)));
let index = pending.length, task = page.sync(cart());
assert.equal(pending[index].url, '/en/cart?section_id=template__main');
reply(index, cart(), 'Shopify rows, real discounts and app markup');
assert.equal(await task, true);
assert.equal(page.querySelectorAll('[data-line]').length, 1, 'An empty cart must gain actual server rows');
assert.equal(page.querySelector('[data-cart-page-content]').marker, 'Shopify rows, real discounts and app markup');
console.log('PASS cart page: empty-to-filled uses localized server-rendered content.');

const extras = page.querySelector('[data-cart-page-extras]'), app = page.querySelector('[data-cart-page-accelerated]');
const note = new Element('#CartNote'); extras.append(note); note.value = 'Draft at request start'; note.focus();
index = pending.length; task = page.sync(cart(2));
note.value = 'Typing continued while the response was pending';
reply(index, cart(2)); await task;
assert.equal(page.querySelector('[data-cart-page-extras]'), extras);
assert.equal(page.querySelector('[data-cart-page-accelerated]'), app, 'Keep initialized checkout app nodes');
assert.equal(note.value, 'Typing continued while the response was pending');
assert.equal(document.activeElement, note, 'Moving live controls must restore their lost focus');
assert.ok(focusRebases.length, 'Overlay return targets must be rebased before structural removal');
console.log('PASS cart page: live drafts, focus, listeners and checkout app nodes survive replacement.');

index = pending.length; const old = page.sync(cart(2));
const newest = page.sync(cart(3)); reply(index + 1, cart(3), 'newest'); await newest;
reply(index, cart(2), 'stale'); await old;
assert.equal(page.querySelector('[data-cart-page-content]').marker, 'newest');
console.log('PASS cart page: an older response cannot replace a newer cart.');

index = pending.length; task = page.sync(cart(4));
for (const [id, timer] of [...timers]) { if (timer.ms === 12000) { timers.delete(id); timer.fn(); } }
assert.equal(await task, false);
assert.equal(recovery.hidden, false);
assert.equal(page.hasAttribute('data-cart-page-stale'), true);
assert.equal(page.querySelector('[data-cart-page-checkout]').disabled, true, 'Do not submit stale updates[] quantities');
reply(index, cart(4), 'late after timeout'); await flush();
assert.equal(page.querySelector('[data-cart-page-content]').marker, 'newest');
index = pending.length; task = page.sync(cart(4)); reply(index, cart(3));
assert.equal(await task, false, 'Reject a server fragment from a different cart state');
index = pending.length; task = page.sync(cart(0)); reply(index, cart(0)); await task;
assert.equal(page.querySelectorAll('[data-line]').length, 0);
assert.equal(page.hasAttribute('data-cart-page-stale'), false);
console.log('PASS cart page: timeout, mismatched snapshots, late decoding and empty recovery.');

const bureau = source('bureau');
vm.runInContext(bureau.slice(bureau.indexOf('  var Cart = {'), bureau.indexOf('  /* Delegated cart line controls */')), context);
const commerce = context.Cart;
const outcomes = [];
commerce.render = value => outcomes.push(value.marker);
commerce.renderPage = async () => true;
index = pending.length; const readA = commerce.refresh(), readB = commerce.refresh();
pending[index + 1].resolve({ ok: true, json: async () => ({ marker: 'new' }) }); await readB;
pending[index].resolve({ ok: true, json: async () => ({ marker: 'old' }) }); await readA;
assert.deepEqual(outcomes, ['new']);
console.log('PASS cart refresh: an older JSON response cannot overwrite a newer snapshot.');

commerce.refresh = async () => ({}); commerce.showError = (_button, message) => errors.push(message);
const buttonA = new Element(), buttonB = new Element();
index = pending.length; const addA = commerce.add({}, buttonA, 'A'), addB = commerce.add({}, buttonB, 'B');
assert.equal(pending.length, index + 1, 'Only one mutation may reach Shopify at a time');
pending[index].resolve({ ok: true, json: async () => ({ handle: 'a' }) }); await addA; await flush();
assert.equal(pending.length, index + 2);
pending[index + 1].resolve({ ok: true, json: async () => ({ handle: 'b' }) }); await addB;
assert.match(pending[index].url, /^\/en\/cart\/add.js$/);
const stableHeading = new Element('petpulse-cart-page h1'); document.append(stableHeading);
const detachedButton = new Element(); detachedButton.isConnected = false;
let returnTarget;
commerce.drawer = { open: target => { returnTarget = target; } };
index = pending.length; task = commerce.add({}, detachedButton, 'Cart alternative');
pending[index].resolve({ ok: true, json: async () => ({ handle: 'alternative' }) }); await task;
assert.equal(returnTarget, stableHeading, 'A removed alternative card needs a connected return-focus target');
commerce.refresh = async () => null;
index = pending.length; task = commerce.add({}, new Element(), 'Confirmed');
pending[index].resolve({ ok: true, json: async () => ({ handle: 'confirmed' }) });
assert.equal((await task).handle, 'confirmed');
assert.match(errors.at(-1), /was added/);
console.log('PASS cart mutations: serialized additions and honest confirmation when follow-up reads fail.');
page.disconnectedCallback(); timers.clear();
