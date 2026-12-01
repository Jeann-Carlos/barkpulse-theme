import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(path.join(process.env.PETPULSE_TEST_RUNTIME || path.join(os.tmpdir(), 'petpulse-dom-tests'), 'package.json'));
const { JSDOM } = require('jsdom');
const source = name => fs.readFileSync(new URL('../assets/' + name + '.js', import.meta.url), 'utf8');
const bureau = source('bureau');
const commerce = bureau.slice(bureau.indexOf('  function cartOptionLabel'), bureau.indexOf('  /* Delegated cart line controls */'));
const flush = async () => { for (let i = 0; i < 100; i++) await Promise.resolve(); };
const fixture = `
  <button data-cart-open></button><span data-cart-count>0</span>
  <div id="RtCartDrawer"><p data-cart-recovery hidden></p><div data-cart-body></div><div data-cart-foot><span data-cart-subtotal></span><button data-cart-drawer-checkout>Checkout</button></div></div>
  <div data-scenario-builder data-setup-situation-ids='["s11","s31"]'>
    <div data-scenario-results><div data-result-category="feeding">
      ${[['124',2],['222',1]].map(([id,quantity]) => `<div data-scenario-product-card data-setup-reason-ids='["${id === '124' ? 's11' : 's31'}"]'><input data-setup-include type="checkbox" checked><select data-setup-variant><option value="${id}" data-price="1000">Standard</option></select><input data-setup-quantity type="number" min="1" max="99" step="1" value="${quantity}"></div>`).join('')}
    </div></div><div data-setup-cart data-currency="USD"></div><strong data-setup-total></strong><p data-setup-message></p><p data-setup-coverage></p><button data-setup-all>All</button><button data-setup-clear>Clear</button><button data-setup-add>Add</button>
  </div>
  <div data-cart-page-extras><details data-cart-extras data-cart-update-url="/en/cart/update" data-cart-url="/en/cart"><input data-discount-input><button data-discount-apply>Apply</button><p data-discount-status></p></details><textarea id="CartNote" name="note"></textarea><p data-note-status></p><button data-note-retry hidden>Save note</button></div>`;

function cart(lines = [], note = '') {
  return { item_count: lines.reduce((n, line) => n + line[1], 0), total_price: lines.reduce((n, line) => n + line[1] * 1000, 0), note,
    items: lines.map(([id, quantity], index) => ({ id, variant_id: id, key: id + ':' + index, quantity, handle: 'product-' + id, product_title: 'Product ' + id, url: '/en/products/product-' + id, final_price: 1000, final_line_price: quantity * 1000, options_with_values: [] })) };
}
function env() {
  const dom = new JSDOM(fixture, { url: 'https://preview.example.test/' });
  const document = dom.window.document, pending = [], timers = new Map(), alerts = [], announcements = [];
  let timerId = 0;
  const window = { Shopify: { routes: { root: '/en/' } }, location: { href: '' }, alert: message => alerts.push(message),
    setTimeout(fn, ms) { timers.set(++timerId, { fn, ms }); return timerId; }, clearTimeout(id) { timers.delete(id); } };
  const context = vm.createContext({ window, document, AbortController, Intl, Map, Set, Promise,
    CustomEvent: dom.window.CustomEvent,
    fetch: (url, options) => new Promise((resolve, reject) => pending.push({ url, options, resolve, reject })),
    $: (selector, scope = document) => scope.querySelector(selector), $$: (selector, scope = document) => [...scope.querySelectorAll(selector)],
    announce: text => announcements.push(text), escapeHtml: text => String(text ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;'),
    formatMoney: cents => '$' + (cents / 100).toFixed(2), FOCUSABLE: 'button', QuickView: { session: 0 }, console
  });
  vm.runInContext(commerce + '\nwindow.PetPulseCart = Cart;', context);
  vm.runInContext(source('scenario-cart'), context);
  vm.runInContext(source('cart-extras'), context);
  const q = selector => document.querySelector(selector), all = selector => [...document.querySelectorAll(selector)];
  return { dom, context, window, document, pending, alerts, announcements, api: window.PetPulseCart, q, all,
    reply(index, body, status = 200) { assert.ok(pending[index], 'Expected request ' + index); pending[index].resolve({ ok: status >= 200 && status < 300, status, json: async () => body }); },
    fail(index) { pending[index].reject(new TypeError('Network unavailable')); },
    timer() { [...timers].forEach(([id, timer]) => { if (timer.ms === 12000) { timers.delete(id); timer.fn(); } }); },
    edit(selector, value, change = true) { const field = q(selector); field.value = value; field.dispatchEvent(new dom.window.Event('input', { bubbles: true })); if (change) field.dispatchEvent(new dom.window.Event('change', { bubbles: true })); },
    close() { timers.clear(); dom.window.close(); }
  };
}

const bounded = env();
let index = 0, task = bounded.api.request('/en/cart/add.js', { method: 'POST' });
bounded.timer(); await assert.rejects(task, error => error.uncertain === true);
assert.equal(bounded.pending[0].options.signal.aborted, true);
bounded.reply(0, { items: [] }); await flush();
task = bounded.api.request('/en/cart.js');
bounded.pending[1].resolve({ ok: true, json: () => new Promise(() => {}) }); await flush();
bounded.timer(); await assert.rejects(task, error => error.uncertain === false);
console.log('PASS cart transport: deadlines cover headers and JSON decoding; late replies cannot settle twice.');

const partial = env();
let release; const blocker = partial.api.enqueue(() => new Promise(resolve => { release = resolve; }));
partial.q('[data-setup-add]').click(); partial.q('[data-setup-add]').click();
assert.equal(partial.pending.length, 0, 'Bulk additions must wait for the existing native cart mutation');
release(); await blocker; await flush();
partial.reply(0, cart([[124,1],[124,1]])); await flush();
assert.deepEqual(JSON.parse(partial.pending[1].options.body).items, [{ id: '124', quantity: 2 }, { id: '222', quantity: 1 }]);
partial.reply(1, { description: 'Only one remains.' }, 422); await flush();
partial.reply(2, cart([[124,1],[124,2],[222,1]])); await flush();
assert.equal(partial.pending.length, 3, 'Do not automatically retry a mixed or partially accepted setup');
assert.equal(partial.all('[data-setup-quantity]')[0].value, '1', 'Retry only the still-missing quantity after a confirmed rejection');
assert.equal(partial.all('[data-setup-include]')[1].checked, false);
assert.match(partial.q('[data-setup-message]').textContent, /1 of 2/);
partial.q('[data-setup-add]').click(); partial.reply(3, cart([[124,3],[222,1]])); await flush();
assert.deepEqual(JSON.parse(partial.pending[4].options.body).items, [{ id: '124', quantity: 1 }]);
partial.reply(4, { items: [{}] }); await flush(); partial.reply(5, cart([[124,4],[222,1]])); await flush();
assert.equal(partial.all('[data-setup-include]:checked').length, 0);
console.log('PASS setup cart: shared queue, double-click prevention, partial stock reconciliation and exact explicit remaining quantities.');

const uncertain = env();
uncertain.q('[data-setup-add]').click(); uncertain.reply(0, cart()); await flush();
uncertain.fail(1); await flush(); uncertain.reply(2, cart()); await flush();
assert.equal(uncertain.q('[data-setup-add]').textContent, 'Check cart status');
assert.match(uncertain.q('[data-setup-message]').textContent, /uncertain/);
uncertain.q('[data-setup-add]').click();
assert.match(uncertain.pending[3].url, /cart\.js$/);
uncertain.reply(3, cart([[124,2],[222,1]])); await flush();
assert.equal(uncertain.pending.filter(request => request.options.method === 'POST').length, 1, 'Checking an uncertain add cannot resend it');
assert.equal(uncertain.all('[data-setup-include]:checked').length, 0);
assert.match(uncertain.q('[data-setup-message]').textContent, /were added/);
console.log('PASS setup cart: lost response switches to read-only reconciliation and confirms a late-applied addition without duplication.');

const slow = env();
slow.q('[data-setup-add]').click(); slow.reply(0, cart()); await flush();
slow.timer(); await flush(); assert.match(slow.pending[2].url, /cart\.js$/);
slow.timer(); await flush();
assert.equal(slow.q('[data-scenario-builder]').dataset.setupBusy, 'false');
assert.equal(slow.q('[data-setup-add]').disabled, false);
assert.equal(slow.q('[data-setup-add]').textContent, 'Check cart status');
const message = slow.q('[data-setup-message]').textContent;
slow.reply(1, { items: [{}] }); slow.reply(2, cart([[124,2],[222,1]])); await flush();
assert.equal(slow.q('[data-setup-message]').textContent, message, 'Late results must not overwrite recovery UI');
slow.q('[data-setup-add]').click(); slow.reply(3, cart([[124,2],[222,1]])); await flush();
assert.match(slow.q('[data-setup-message]').textContent, /were added/);
console.log('PASS setup cart: timed-out writes and reads release busy controls, preserve selections and recover through an explicit check.');

const native = env();
task = native.api.add({}, native.q('[data-setup-all]'), 'Example product');
native.timer(); await flush(); native.reply(1, cart([[124,1]])); await task;
assert.match(native.alerts.at(-1), /could not confirm/);
assert.equal(native.q('[data-setup-all]').disabled, false);
native.api.render(cart([[124,1]]));
const row = native.q('#RtCartDrawer [data-line]');
task = native.api.change(row.dataset.lineKey, 2, row); native.fail(2); await flush(); native.timer(); await task;
assert.equal(native.q('#RtCartDrawer').hasAttribute('data-cart-stale'), true);
assert.equal(native.q('[data-cart-drawer-checkout]').disabled, true);
assert.equal(native.q('#RtCartDrawer [data-line-qty]').disabled, true);
assert.equal(native.q('[data-cart-recovery]').hidden, false);
task = native.api.refresh(); native.reply(4, cart([[124,2]])); await task;
assert.equal(native.q('[data-cart-drawer-checkout]').disabled, false);
assert.equal(native.q('[data-cart-recovery]').hidden, true);
assert.equal(native.q('#RtCartDrawer [data-line-qty]').value, '2');
console.log('PASS native cart: uncertain addition is never replayed; failed reconciliation locks stale checkout and fresh reads restore actual quantities.');

const notes = env();
notes.edit('#CartNote', 'First draft');
notes.edit('#CartNote', 'Latest draft'); notes.edit('[data-discount-input]', 'SAVE 10', false);
notes.q('[data-discount-apply]').click(); notes.q('[data-discount-apply]').click();
assert.equal(notes.pending.length, 1); assert.equal(notes.window.location.href, '');
notes.reply(0, cart([], 'First draft')); await flush();
assert.equal(JSON.parse(notes.pending[1].options.body).note, 'Latest draft');
assert.equal(notes.window.location.href, '');
notes.reply(1, cart([], 'Latest draft')); await flush();
assert.equal(notes.pending.length, 2); assert.match(notes.window.location.href, /^\/en\/discount\/SAVE%2010\?redirect=%2Fen%2Fcart$/);
assert.equal(notes.q('[data-note-status]').textContent, 'Note saved.');
assert.equal(notes.q('[data-note-retry]').hidden, true);
console.log('PASS order notes: edits coalesce in cart mutation order and discount navigation waits for the latest confirmed note.');

const reverted = env();
reverted.edit('#CartNote', 'Changed'); reverted.edit('#CartNote', '', false); reverted.edit('[data-discount-input]', 'CODE', false);
reverted.q('[data-discount-apply]').click(); assert.equal(reverted.window.location.href, '');
reverted.reply(0, cart([], 'Changed')); await flush();
assert.equal(JSON.parse(reverted.pending[1].options.body).note, '', 'Reverting to the initial value must still wait for the in-flight older write');
reverted.reply(1, cart()); await flush(); assert.match(reverted.window.location.href, /discount/);
console.log('PASS order notes: reverting a draft cannot let an older pending note overwrite the discount handoff.');

const failed = env();
failed.edit('#CartNote', 'Keep this note'); failed.edit('[data-discount-input]', 'CODE', false); failed.q('[data-discount-apply]').click();
failed.fail(0); await flush(); failed.reply(1, cart()); await flush();
assert.equal(failed.window.location.href, ''); assert.equal(failed.q('#CartNote').value, 'Keep this note');
assert.match(failed.q('[data-note-status]').textContent, /has not been saved/);
assert.equal(failed.q('[data-note-retry]').hidden, false); assert.equal(failed.q('[data-note-retry]').disabled, false);
assert.equal(failed.document.activeElement, failed.q('[data-note-retry]'));
failed.q('[data-note-retry]').click(); failed.timer(); await flush(); failed.reply(3, cart([], 'Keep this note')); await flush();
assert.equal(failed.pending.length, 4, 'A timed-out note write is checked once without automatic replay');
assert.equal(failed.q('[data-note-status]').textContent, 'Note saved.');
failed.q('[data-discount-apply]').click(); await flush(); assert.match(failed.window.location.href, /discount/);
assert.equal(failed.pending.length, 4);
console.log('PASS order notes: failed saves preserve drafts and block redirects; explicit retry can confirm an accepted write after timeout.');

for (const item of [bounded, partial, uncertain, slow, native, notes, reverted, failed]) item.close();
