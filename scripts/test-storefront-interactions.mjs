import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Controllable network responses intentionally ignore AbortSignal. Cancellation
// alone cannot prevent a response already being decoded from replacing new UI.
const pending = [];
const timers = new Map();
let timerId = 0;
const timeout = (fn, ms) => { timers.set(++timerId, { fn, ms }); return timerId; };
const clearTimeout = id => timers.delete(id);
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
const reply = (index, value) => pending[index].resolve({
  ok: true, text: async () => value, json: async () => value
});
const runTimers = ms => {
  [...timers].forEach(([id, timer]) => {
    if (timer.ms !== ms) return;
    timers.delete(id);
    timer.fn();
  });
};

class Element {
  constructor() {
    this.attrs = new Map();
    this.listeners = new Map();
    this.html = '';
    this.value = '';
    this.isConnected = true;
    this.hidden = true;
    this.childrenBySelector = new Map();
    this.allBySelector = new Map();
    const classes = new Set();
    this.classList = {
      add: value => classes.add(value), remove: value => classes.delete(value),
      contains: value => classes.has(value),
      toggle(value, enabled) { if (enabled) classes.add(value); else classes.delete(value); }
    };
  }
  set innerHTML(value) { this.html = value; }
  get innerHTML() { return this.html; }
  setAttribute(name, value) { this.attrs.set(name, String(value)); }
  getAttribute(name) { return this.attrs.get(name) ?? null; }
  hasAttribute(name) { return this.attrs.has(name); }
  removeAttribute(name) { this.attrs.delete(name); }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
  }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { this.listeners.get(event.type)?.forEach(fn => fn(event)); }
  querySelector(selector) { return this.childrenBySelector.get(selector) || null; }
  querySelectorAll(selector) { return this.allBySelector.get(selector) || []; }
  contains(el) { return el === this || el?.parent === this; }
  closest(selector) {
    for (let el = this; el; el = el.parent) {
      if (selector === '[inert]' && el.inert) return el;
      if (selector === '#RtCartDrawer' && el.id === 'RtCartDrawer') return el;
    }
    return null;
  }
  focus() { document.activeElement = this; }
}
const document = new Element();
document.documentElement = new Element();
document.body = { style: {} };
document.createElement = () => new Element();
const customElements = new Map();
const window = { setTimeout: timeout, clearTimeout, Shopify: { routes: { root: '/en/' } } };
const sandbox = vm.createContext({
  window, document, HTMLElement: Element, AbortController, URLSearchParams,
  customElements: { get: name => customElements.get(name), define: (name, cls) => customElements.set(name, cls) },
  DOMParser: class {
    parseFromString(html) {
      return {
        body: { textContent: html },
        querySelector: () => ({ outerHTML: html, prepend() {} })
      };
    }
  },
  fetch: (url, options) => new Promise((resolve, reject) => pending.push({ url, options, resolve, reject })),
  CustomEvent: class { constructor(type) { this.type = type; } },
  console
});
const predictiveSource = fs.readFileSync(new URL('../assets/predictive-search.js', import.meta.url), 'utf8');
vm.runInContext(predictiveSource, sandbox);
const Search = customElements.get('petpulse-search');
Element.prototype.querySelector = function (selector) {
  if (this instanceof Search) {
    if (selector === 'input[type="search"]') return this.input ||= new Element();
    if (selector === '[data-predictive-results]') return this.results ||= new Element();
  }
  return this.childrenBySelector.get(selector) || null;
};
const search = new Search();
search.connectedCallback();
search.input.value = 'dog';
const dogRequest = search.fetch('dog');
search.input.value = 'cat';
search.schedule();
reply(0, '<p>Outdated dog results</p>');
await dogRequest;
assert.equal(search.results.innerHTML, '', 'A previous query must not render during the next debounce');
assert.equal(search.results.hidden, true);
const catRequest = search.fetch('cat');
reply(1, '<p>Current cat results</p>');
await catRequest;
assert.match(search.results.innerHTML, /Current cat/);

search.input.value = 'bird';
const birdRequest = search.fetch('bird');
search.input.value = '';
search.schedule();
reply(2, '<p>Late bird response</p>');
await birdRequest;
assert.equal(search.results.innerHTML, '', 'Clearing the input must stay clear when a response arrives');
assert.equal(search.input.getAttribute('aria-expanded'), 'false');

search.input.value = 'bowl';
const dismissedRequest = search.fetch('bowl');
search.onKeydown({ key: 'Escape' });
reply(3, '<p>Dismissed results</p>');
await dismissedRequest;
assert.equal(search.results.hidden, true, 'Escape must prevent a pending request from reopening search');

search.input.value = 'leash';
search.schedule();
search.disconnectedCallback();
runTimers(220);
assert.equal(pending.length, 4, 'Removing a search section must cancel its scheduled fetch');
search.connectedCallback();
assert.equal(search.input.listeners.get('input').size, 1, 'Reconnecting must not duplicate listeners');
search.disconnectedCallback();
console.log('PASS search: replacement, clearing, dismissal, disconnection, reconnection');

search.connectedCallback();
search.input.value = 'slow feeder';
const timeoutSearch = search.fetch('slow feeder');
runTimers(10000);
pending[4].reject(Object.assign(new Error('Timed out'), { name: 'AbortError' }));
await timeoutSearch;
assert.match(search.results.innerHTML, /Press Enter/, 'A search timeout must offer the full-catalogue fallback');
assert.equal(search.results.getAttribute('aria-busy'), null);
search.disconnectedCallback();
console.log('PASS search: timeout recovery');

// Run the production overlay and Quick View code with deterministic DOM state.
const bureauSource = fs.readFileSync(new URL('../assets/bureau.js', import.meta.url), 'utf8');
const modal = new Element();
const body = new Element();
const selectors = ['[data-qv-id]', '[data-display-title]', '#RtQvVariant', '[data-qv-price]',
  '[data-qv-compare]', '[data-qv-image]', '[data-qv-details]', '[data-qv-retry]'];
selectors.forEach(selector => body.childrenBySelector.set(selector, new Element()));
modal.childrenBySelector.set('[data-quickview-body]', body);
document.getElementById = () => modal;
Object.assign(sandbox, {
  $: (selector, context = document) => context.querySelector(selector),
  $$: (selector, context = document) => context.querySelectorAll(selector),
  escapeHtml: value => String(value).replaceAll('"', '&quot;'),
  cleanSupplierText: value => value,
  cartOptionLabel: value => value,
  formatMoney: value => `$${(value / 100).toFixed(2)}`,
  lockScroll() {}, FOCUSABLE: 'button',
  overlayStack: []
});
vm.runInContext(bureauSource.slice(bureauSource.indexOf('  function Overlay(el)'),
  bureauSource.indexOf('  /* --- Cart ---')), sandbox);
vm.runInContext(bureauSource.slice(bureauSource.indexOf('  var QuickView = {'),
  bureauSource.indexOf('  /* --- Carousels ---')), sandbox);
const qv = sandbox.QuickView;
qv.init();
const fixture = handle => ({
  handle, title: handle, description: '', featured_image: '/default.jpg', tags: [], options: [],
  variants: [
    { id: 101, title: 'Blue', available: true, price: 1500, featured_image: { src: '/blue.jpg' } },
    { id: 202, title: 'Red', available: true, price: 2500 }
  ]
});
const oldLoad = qv.load('old-product');
const newLoad = qv.load('new-product');
reply(6, fixture('new-product'));
await newLoad;
reply(5, fixture('old-product'));
await oldLoad;
assert.match(body.innerHTML, /new-product/);
assert.doesNotMatch(body.innerHTML, /old-product/, 'A late product must not replace a newer Quick View');
assert.match(body.innerHTML, /\/en\/products\/new-product\?variant=101/);
const variantSelect = body.querySelector('#RtQvVariant');
variantSelect.value = '202';
variantSelect.dispatchEvent({ type: 'change' });
assert.equal(body.querySelector('[data-qv-id]').value, 202);
assert.equal(body.querySelector('[data-qv-details]').href, '/en/products/new-product?variant=202',
  'Full details must preserve the option selected in Quick View');
assert.equal(body.querySelector('[data-qv-image]').src, '/default.jpg',
  'A variant without its own image must reset to the product image');
assert.equal(body.querySelector('[data-qv-price]').textContent, '$25.00');

const closedLoad = qv.load('closed-product');
qv.overlay.close();
const closedHtml = body.innerHTML;
reply(7, fixture('closed-product'));
await closedLoad;
assert.equal(body.innerHTML, closedHtml, 'A response after dismissal must not mutate the closed modal');
console.log('PASS quick view: late product, closed response, localized URL, variant handoff, image reset');

const failedLoad = qv.load('retry-product');
pending[8].reject(new Error('Offline'));
await failedLoad;
assert.match(body.innerHTML, /Try again/);
assert.match(body.innerHTML, /\/en\/products\/retry-product/);
assert.equal(modal.getAttribute('aria-busy'), null);
qv.overlay.close();
console.log('PASS quick view: connection failure recovery');

const closeControl = new Element();
modal.childrenBySelector.set('[data-autofocus]', closeControl);
qv.overlay.open();
for (const outcome of ['failure', 'success']) {
  const retryControl = body.querySelector('[data-qv-retry]');
  retryControl.parent = body;
  document.activeElement = retryControl;
  const index = pending.length;
  const retriedLoad = qv.load('retry-product');
  assert.equal(document.activeElement, closeControl, 'Retry must hand focus to the persistent close button');
  if (outcome === 'failure') pending[index].reject(new Error('Still offline'));
  else reply(index, fixture('retry-product'));
  await retriedLoad;
  assert.equal(document.activeElement, closeControl, 'Repeated failure and eventual success must preserve keyboard position');
}
qv.overlay.close();
console.log('PASS quick view: retry focus through repeated failure and eventual success');

vm.runInContext(bureauSource.slice(bureauSource.indexOf('  var Cart = {'),
  bureauSource.indexOf('  /* Delegated cart line controls */')), sandbox);
const cart = sandbox.Cart;
const drawerOpens = [];
cart.drawer = { open: target => drawerOpens.push(target), isOpen: () => true };
cart.refresh = async () => ({});
sandbox.announce = () => {};
const originalTrigger = new Element();
let requestIndex = pending.length;
let loadA = qv.load('product-a', '', originalTrigger);
reply(requestIndex, fixture('product-a'));
await loadA;
const originA = { quickViewSession: qv.session, returnFocus: originalTrigger };
requestIndex = pending.length;
const addA = cart.add({}, new Element(), 'A', originA);
qv.overlay.close();
const nextIndex = pending.length;
const loadB = qv.load('product-b', '', new Element());
reply(nextIndex, fixture('product-b'));
await loadB;
reply(requestIndex, { handle: 'product-a' });
await addA;
assert.equal(qv.overlay.isOpen(), true, 'A delayed add for A must leave a newer product B open');
assert.equal(drawerOpens.length, 0, 'A delayed add must not cover a newer product with cart confirmation');
assert.match(body.innerHTML, /product-b/);
qv.overlay.close();

requestIndex = pending.length;
loadA = qv.load('product-a', '', originalTrigger);
reply(requestIndex, fixture('product-a'));
await loadA;
const dismissedOrigin = { quickViewSession: qv.session, returnFocus: originalTrigger };
requestIndex = pending.length;
const dismissedAdd = cart.add({}, new Element(), 'A', dismissedOrigin);
qv.overlay.close();
reply(requestIndex, { handle: 'product-a' });
await dismissedAdd;
assert.equal(drawerOpens.at(-1), originalTrigger,
  'A delayed add after dismissal must return to the stable card, not a hidden submit button');
console.log('PASS cart: delayed add after Quick View replacement and dismissal');

const drawerElement = new Element();
drawerElement.id = 'RtCartDrawer';
const row = new Element();
row.parent = drawerElement;
row.setAttribute('data-line-key', 'item-key');
const stepper = new Element();
stepper.parent = row;
stepper.setAttribute('data-line-step', '1');
const replacementStepper = new Element();
replacementStepper.parent = row;
row.childrenBySelector.set('[data-line-step="1"]', replacementStepper);
drawerElement.allBySelector.set('[data-line]', [row]);
cart.render = () => {};
cart.renderPage = () => {};
document.activeElement = stepper;
requestIndex = pending.length;
const quantityChange = cart.change('item-key', 2, row);
document.activeElement = document.body;
reply(requestIndex, { item_count: 2, items: [] });
await quantityChange;
assert.equal(document.activeElement, replacementStepper, 'A quantity render must restore focus lost through disabling');

document.activeElement = stepper;
requestIndex = pending.length;
const movedChange = cart.change('item-key', 3, row);
const deliberateLink = new Element();
document.activeElement = deliberateLink;
document.dispatchEvent({ type: 'focusin', target: deliberateLink });
reply(requestIndex, { item_count: 3, items: [] });
await movedChange;
assert.equal(document.activeElement, deliberateLink, 'A pending quantity update must respect a later deliberate focus move');
console.log('PASS cart: restores lost focus and preserves deliberate focus movement');

const trigger = new Element();
document.activeElement = trigger;
const below = new Element();
const above = new Element();
const belowControl = new Element();
belowControl.parent = below;
const lowerOverlay = sandbox.Overlay(below);
const upperOverlay = sandbox.Overlay(above);
lowerOverlay.open(trigger);
document.activeElement = belowControl;
upperOverlay.open();
lowerOverlay.close();
assert.equal(above.inert, false, 'Closing an underlying overlay must preserve the active overlay');
upperOverlay.close();
assert.equal(document.activeElement, trigger, 'Closing cart after Quick View must restore focus to the original card');
lowerOverlay.open();
upperOverlay.open();
const escape = { type: 'keydown', key: 'Escape', defaultPrevented: false,
  preventDefault() { this.defaultPrevented = true; } };
document.dispatchEvent(escape);
assert.equal(upperOverlay.isOpen(), false);
assert.equal(lowerOverlay.isOpen(), true, 'One Escape press must close only the top overlay');
lowerOverlay.close();
await flush();
timers.clear();
console.log('PASS overlays: focus restoration, underlying dismissal, one Escape per overlay');
