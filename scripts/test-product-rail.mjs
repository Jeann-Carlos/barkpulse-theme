import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor() { this.listeners = new Map(); this.attrs = new Map(); this.isConnected = true; }
  addEventListener(name, fn) { this.listeners.set(name, fn); }
  removeAttribute(name) { this.attrs.delete(name); }
  set tabIndex(value) { this.attrs.set('tabindex', value); }
}
const registry = new Map();
const frames = new Map(); let nextFrame = 0;
const observers = [], mutations = [];
const context = vm.createContext({
  HTMLElement: Element, AbortController, queueMicrotask,
  customElements: { get: name => registry.get(name), define: (name, cls) => registry.set(name, cls) },
  requestAnimationFrame(fn) { frames.set(++nextFrame, fn); return nextFrame; },
  cancelAnimationFrame: id => frames.delete(id),
  getComputedStyle: () => ({ paddingInlineStart: '0' }),
  matchMedia: () => ({ matches: true }),
  window: { addEventListener() {}, ResizeObserver: true, MutationObserver: true },
  ResizeObserver: class { constructor(fn) { this.fn = fn; this.targets = []; observers.push(this); } observe(el) { this.targets.push(el); } disconnect() { this.targets = []; this.disconnected = true; } },
  MutationObserver: class { constructor(fn) { this.fn = fn; mutations.push(this); } observe(el) { this.target = el; } disconnect() { this.disconnected = true; } }
});
vm.runInContext(fs.readFileSync(new URL('../assets/product-rail.js', import.meta.url), 'utf8'), context);
const rail = new (registry.get('petpulse-product-rail'))();
const track = new Element(); track.children = []; track.clientWidth = 300; track.scrollWidth = 0; track.scrollLeft = 0;
track.getBoundingClientRect = () => ({ left: 0, right: 300 });
track.scrollTo = options => { track.scrollLeft = Math.max(0, Math.min(track.scrollWidth - track.clientWidth, options.left)); track.behavior = options.behavior; track.listeners.get('scroll')(); };
const controls = new Element(), previous = new Element(), next = new Element(), position = new Element();
const mapping = { '[data-product-rail-track]': track, '[data-product-rail-controls]': controls, '[data-product-rail-previous]': previous, '[data-product-rail-next]': next, '[data-product-rail-position]': position };
rail.querySelector = selector => mapping[selector];
const updateFrames = () => { [...frames].forEach(([id, fn]) => { frames.delete(id); fn(); }); };
rail.mount();
assert.equal(controls.hidden, true, 'An initially empty dynamic rail must not expose unusable controls');
track.children = Array.from({ length: 4 }, (_, i) => ({ getBoundingClientRect: () => ({ left: i * 256 - track.scrollLeft, right: i * 256 + 240 - track.scrollLeft, width: 240 }) }));
track.scrollWidth = 1008;
mutations[0].fn(); updateFrames();
assert.equal(rail.cards.length, 4, 'Asynchronously loaded cards must replace the initial empty card cache');
assert.equal(observers[0].targets.length, 5, 'Resize observation must cover the new track and cards');
assert.equal(controls.hidden, false);
assert.equal(position.textContent, '1 of 4 products');
assert.equal(previous.disabled, true);
next.listeners.get('click')(); updateFrames();
assert.equal(position.textContent, '2 of 4 products');
assert.equal(track.behavior, 'instant', 'Reduced-motion navigation must be immediate');
let prevented = 0;
track.listeners.get('keydown')({ target: track, key: 'End', preventDefault() { prevented++; } }); updateFrames();
assert.equal(position.textContent, '4 of 4 products');
assert.equal(next.disabled, true);
track.listeners.get('keydown')({ target: track.children[0], key: 'Home', preventDefault() { prevented++; } });
assert.equal(prevented, 1, 'Rail navigation must not intercept keys from a product control');
track.listeners.get('keydown')({ target: track, key: 'Home', preventDefault() { prevented++; } }); updateFrames();
assert.equal(position.textContent, '1 of 4 products');
track.children = track.children.slice(0, 1); track.scrollWidth = 240;
mutations[0].fn(); updateFrames();
assert.equal(controls.hidden, true, 'Controls must disappear when refreshed results fit');
assert.equal(track.attrs.has('tabindex'), false);
const controller = rail.controller;
rail.disconnectedCallback();
assert.equal(controller.signal.aborted, true);
assert.equal(mutations[0].disconnected, true);
assert.equal(observers[0].disconnected, true);
assert.equal(frames.size, 0);
console.log('PASS: dynamic rail loading/replacement, position feedback, click/keyboard boundaries, reduced motion and observer cleanup.');
