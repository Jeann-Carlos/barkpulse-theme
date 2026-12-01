import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
// Isolated test dependency, never a storefront or theme dependency:
// npm install --prefix <temp>/petpulse-dom-tests --ignore-scripts --save-exact jsdom@27.0.1
const require = createRequire(path.join(process.env.PETPULSE_TEST_RUNTIME || path.join(os.tmpdir(), 'petpulse-dom-tests'), 'package.json'));
const { JSDOM } = require('jsdom');
const sources = ['product-shelf', 'scenario-matcher', 'scenario-cart', 'scenario-builder'].map(name => [name, fs.readFileSync(new URL('../assets/' + name + '.js', import.meta.url), 'utf8')]);
const bureau = fs.readFileSync(new URL('../assets/bureau.js', import.meta.url), 'utf8');
const cartSource = bureau.slice(bureau.indexOf('  var Cart = {'), bureau.indexOf('  /* Delegated cart line controls */'));
const flush = async () => { for (let i = 0; i < 100; i++) await Promise.resolve(); };
const categories = [['bowls-feeding', 'bp-feeding'], ['grooming-care', 'bp-grooming'], ['toys-play', 'bp-toys'], ['carriers-travel', 'bp-travel'], ['birds', 'species-bird']];
const scenarios = [
  ['s11', 'both', 'meals', 'bowls-feeding', 'Finishes every meal too quickly'],
  ['s31', 'both', 'grooming', 'grooming-care', 'Shedding reaches every room'],
  ['s14', 'both', 'travel', 'carriers-travel', 'Meals need to travel too'],
  ['b01', 'bird', 'meals', 'birds', 'Feeder is hard to refill']
];
const fixture = `<petpulse-scenario-builder data-scenario-builder="test" data-max-selected="2" data-page-size="6">
  ${['dog','cat','bird','both'].map(species => `<button data-species-choice="${species}">${species}</button>`).join('')}
  <div data-scenario-explorer hidden><input type="search" data-scenario-search>
    <button data-scenario-filter="all">All</button><button data-scenario-filter="meals">Meals</button>
    ${scenarios.map(([id,species,group,collection,title]) => `<button data-scenario data-id="${id}" data-species="${species}" data-group="${group}" data-collection="${collection}" data-title="${title}" data-search-text="${title}">${title}</button>`).join('')}
    <button data-scenario-more>More</button><p data-scenario-more-count></p><p data-scenario-empty hidden>None</p>
    <div data-scenario-chosen></div><p data-scenario-count></p><p data-scenario-status></p><button data-scenario-build disabled>Show matches</button>
  </div>
  <div data-scenario-results tabindex="-1" hidden><h3 tabindex="-1">Your everyday setup</h3><p data-scenario-summary></p>
    <button data-scenario-reset>Start over</button><p data-scenario-results-status></p><button data-scenario-retry hidden>Try matches again</button>
    <button data-setup-all>Select all</button><button data-setup-clear>Clear products</button>
    ${categories.map(([handle,tag]) => `<article data-result-category="${handle}" data-category-tag="${tag}" hidden><p data-result-reasons></p><div data-result-products></div><p data-result-status hidden></p></article>`).join('')}
    <div data-setup-cart data-currency="USD"><strong data-setup-total></strong><p data-setup-coverage></p><p data-setup-message></p><button data-setup-add disabled>Add selected to cart</button></div>
  </div>
</petpulse-scenario-builder><button data-cart-open></button><span data-cart-count></span>`;
const product = (handle, title, category, species = 'cat', available = true) => ({ handle, title, tags: [category, 'species-' + species], variants: [{ available }], body_html: '' });
const feeder = product('cat-slow', 'Cat Slow Feeder Bowl', 'bp-feeding');
const brush = product('cat-brush', 'Cat Deshedding Brush', 'bp-grooming');
const votedToy = product('cat-puzzle', 'Cat Puzzle Toy', 'bp-toys');
const card = (handle, options = {}) => {
  const variants = options.variants || (handle === 'cat-slow' ? [['124','Large',2199],['125','Small',1099]] : [[handle === 'cat-brush' ? '222' : '333','Standard',1299]]);
  return `<div data-scenario-product-card><article class="rt-card" data-product-handle="${handle}" data-product-available="${options.available !== false}">${handle}</article><p data-setup-match></p><p data-setup-role hidden></p>
    <input type="checkbox" data-setup-include><select required data-setup-variant>${variants.length > 1 ? '<option value="" disabled selected>Choose an option</option>' : ''}${variants.map(([id,title,price])=>`<option value="${id}" data-price="${price}">${title}</option>`).join('')}</select><input type="number" min="1" max="99" step="1" value="1" data-setup-quantity></div>`;
};
function setup(stored = {}) {
  const dom = new JSDOM(fixture, { url: 'https://preview.example.test/', runScripts: 'outside-only', pretendToBeVisual: true });
  const { window } = dom, pending = [], timers = new Map(); let timerId = 0;
  Object.entries(stored).forEach(([key,value]) => window.localStorage.setItem(key,value));
  window.Shopify = { routes: { root: '/en/' } };
  window.matchMedia = query => ({ matches: query.includes('reduced-motion') || query.includes('max-width: 640px') });
  window.HTMLElement.prototype.scrollIntoView = function(options) { this.scrollRequest = options; };
  window.setTimeout = (fn, ms) => { timers.set(++timerId,{fn,ms}); return timerId; };
  window.clearTimeout = id => timers.delete(id);
  window.fetch = (url, options) => new Promise((resolve,reject) => pending.push({url,options,resolve,reject,done:false}));
  window.$ = (selector, scope = window.document) => scope.querySelector(selector);
  window.$$ = (selector, scope = window.document) => [...scope.querySelectorAll(selector)];
  window.eval(cartSource + '\nwindow.PetPulseCart = Cart;');
  const rebases = []; window.PetPulseUI = { replaceReturnFocus: (old,next) => rebases.push({old,next}) };
  sources.forEach(([name,source]) => window.eval(source + '\n//# sourceURL=' + name + '.js'));
  const root = window.document.querySelector('petpulse-scenario-builder');
  const q = selector => root.querySelector(selector), all = selector => [...root.querySelectorAll(selector)];
  const reply = (index, body, ok = true) => { assert.ok(pending[index], 'Expected request ' + index); pending[index].done=true; pending[index].resolve({ok,status:ok?200:422,text:async()=>typeof body==='string'?body:JSON.stringify(body),json:async()=>body}); };
  return {
    dom,window,root,q,all,pending,rebases,matcher:window.PetPulseScenarioMatcher,
    click:selector=>q(selector).click(),
    input(selector,value) { const input=q(selector); input.value=value; input.dispatchEvent(new window.Event('input',{bubbles:true})); input.dispatchEvent(new window.Event('change',{bubbles:true})); },
    reply,
    candidates(index,products,next=null) { reply(index,`<script type="application/json" data-situation-candidates>${JSON.stringify({products,next}).replace(/</g,'\\u003c')}</script>`); },
    timer(ms) { [...timers].forEach(([id,timer])=>{if(timer.ms===ms){timers.delete(id);timer.fn();}}); },
    async finish(index,products,overrides={}) {
      this.candidates(index,products); await flush();
      for(let pass=0;pass<30;pass++) {
        const requests=pending.map((request,index)=>({request,index})).filter(({request})=>!request.done && request.url.includes('section_id=scenario-product-card'));
        if(!requests.length) break;
        requests.forEach(({request,index})=>{const handle=request.url.match(/products\/([^?]+)/)[1];reply(index,card(handle,overrides[handle]));}); await flush();
      }
    },
    close() { root.remove(); dom.window.close(); }
  };
}
const begin = env => {env.click('[data-species-choice="cat"]');env.click('[data-id="s11"]');env.click('[data-id="s31"]');env.click('[data-scenario-build]');};
const e=setup();
assert.equal(e.q('[data-scenario-explorer]').hidden,true);
e.click('[data-id="s11"]');assert.equal(e.root.selected.size,0,'A hidden situation cannot bypass choosing a pet');
e.click('[data-species-choice="cat"]');e.input('[data-scenario-search]','fast meals');
assert.equal(e.q('[data-id="s11"]').hidden,false,'The search example in the UI must find the fast-eating situation');
e.input('[data-scenario-search]','');
begin(e);await e.finish(0,[feeder,brush]);
assert.equal(e.all('[data-scenario-product-card]').length,2);
assert.equal(e.all('[data-setup-include]:checked').length,2,'The smallest useful starting set should cover both needs');
assert.equal(e.q('[data-setup-add]').disabled,true,'Multi-option products require an explicit variant choice');
assert.match(e.q('[data-setup-total]').textContent,/1 need an option/);
assert.match(e.q('[data-setup-coverage]').textContent,/1 of 2/);
e.input('[data-setup-handle="cat-slow"] [data-setup-variant]','124');
assert.equal(e.q('[data-setup-add]').disabled,false);
assert.match(e.q('[data-setup-total]').textContent,/\$34.98/);
assert.match(e.q('[data-setup-coverage]').textContent,/2 of 2/);
e.input('[data-setup-handle="cat-slow"] [data-setup-quantity]','');
assert.equal(e.q('[data-setup-add]').disabled,true,'Blank quantity fields cannot enable the combined purchase action');
e.input('[data-setup-handle="cat-slow"] [data-setup-quantity]','1');
e.q('[data-setup-handle="cat-brush"] [data-setup-include]').click();
assert.match(e.q('[data-setup-coverage]').textContent,/1 of 2/);
assert.equal(e.q('[data-setup-add]').disabled,false,'A shopper can deliberately buy only part of a setup');
e.click('[data-setup-all]');e.input('[data-setup-handle="cat-slow"] [data-setup-quantity]','2');
assert.match(e.q('[data-setup-total]').textContent,/\$56.97/);
console.log('PASS setup DOM: species-first, multi-need starting picks, variant gates, prices, quantities and live selected coverage.');

const before=e.pending.length;e.click('[data-scenario-build]');
e.input('[data-setup-handle="cat-slow"] [data-setup-quantity]','3');
e.q('[data-setup-handle="cat-slow"] [data-setup-quantity]').focus();
await e.finish(before,[feeder,brush],{'cat-slow':{variants:[['124','Large',2299],['125','Small',1099]]}});
assert.equal(e.q('[data-setup-handle="cat-slow"] [data-setup-variant]').value,'124');
assert.equal(e.q('[data-setup-handle="cat-slow"] [data-setup-quantity]').value,'3','Edits made while loading must survive the commit');
assert.equal(e.window.document.activeElement,e.q('[data-setup-handle="cat-slow"] [data-setup-quantity]'),'Rebuilding must preserve the active quantity field');
assert.match(e.q('[data-setup-total]').textContent,/\$81.96/,'Use fresh server prices while keeping the chosen variant');
console.log('PASS setup DOM: rebuilding preserves pending edits and uses newly rendered variant prices.');

e.matcher.saveVote('cat-puzzle','s11',1);e.timer(100);
const queryIndex=e.pending.length-1;e.candidates(queryIndex,[feeder,brush]);await flush();
const voteIndex=e.pending.length-1;assert.match(e.pending[voteIndex].url,/products\/cat-puzzle\.js$/);e.reply(voteIndex,votedToy);await flush();
for(const [index,request] of e.pending.entries())if(!request.done&&request.url.includes('section_id=scenario-product-card')){const handle=request.url.match(/products\/([^?]+)/)[1];e.reply(index,card(handle));}
await flush();
assert.equal(e.q('[data-setup-handle="cat-puzzle"]').closest('[data-result-category]').dataset.resultCategory,'toys-play','A voted fit must appear under its own primary category');
assert.equal(e.q('[data-setup-handle="cat-puzzle"] [data-setup-include]').checked,false,'An automatic refresh must not silently add a new product to the shopper selection');
assert.equal(new Set(e.all('[data-scenario-product-card]').map(card=>card.dataset.setupHandle)).size,e.all('[data-scenario-product-card]').length);
assert.match(e.q('[data-scenario-results-status]').textContent,/2 of 2/);
console.log('PASS setup DOM: cross-category votes affect one combined plan without duplicate cards or silently expanding selected purchases.');

const purchase=setup();begin(purchase);await purchase.finish(0,[feeder,brush]);
purchase.input('[data-setup-handle="cat-slow"] [data-setup-variant]','124');purchase.input('[data-setup-handle="cat-slow"] [data-setup-quantity]','2');
let index=purchase.pending.length;purchase.click('[data-setup-add]');
assert.equal(purchase.root.dataset.setupBusy,'true');
purchase.reply(index,{item_count:4,items:[{variant_id:124,quantity:3},{variant_id:124,quantity:1}]});await flush();
const payload=JSON.parse(purchase.pending[index+1].options.body);
assert.deepEqual(payload.items.map(item=>[item.id,item.quantity]).sort(),[['124',2],['222',1]]);
purchase.reply(index+1,{items:[{}]});await flush();
purchase.reply(index+2,{item_count:7,items:[{variant_id:124,quantity:3},{variant_id:124,quantity:1},{variant_id:124,quantity:2},{variant_id:222,quantity:1}]});await flush();
assert.equal(purchase.pending.length,index+3,'Existing same-variant property lines must be summed; never duplicate a confirmed addition');
assert.equal(purchase.root.dataset.setupBusy,'false');
assert.equal(purchase.all('[data-setup-include]:checked').length,0);
assert.match(purchase.q('[data-setup-message]').textContent,/were added/);
console.log('PASS setup DOM: combined add sends exact variant quantities, reconciles split existing lines, and clears only confirmed selections.');

const cancelled=setup();begin(cancelled);cancelled.click('[data-species-choice="bird"]');
assert.equal(cancelled.pending[0].options.signal.aborted,true);
assert.equal(cancelled.root.selected.size,0);assert.equal(cancelled.q('[data-scenario-results]').hidden,true);
cancelled.candidates(0,[feeder]);await flush();assert.equal(cancelled.pending.length,1,'A late cat response cannot launch cards after switching to birds');
cancelled.click('[data-id="b01"]');cancelled.click('[data-scenario-build]');await cancelled.finish(1,[]);
assert.match(cancelled.q('[data-scenario-results-status]').textContent,/0 of 1/);
assert.match(cancelled.q('[data-scenario-results-status]').textContent,/No confirmed match yet/);
assert.equal(cancelled.q('[data-setup-add]').disabled,true);
console.log('PASS setup DOM: species switches cancel old work and unmatched needs remain honestly uncovered.');

const timeout=setup();begin(timeout);let decode;
timeout.pending[0].done=true;timeout.pending[0].resolve({ok:true,text:()=>new Promise(resolve=>{decode=resolve;})});await flush();timeout.timer(20000);await flush();
assert.equal(timeout.q('[data-scenario-retry]').hidden,false);
assert.equal(timeout.q('[data-scenario-build]').disabled,false);
assert.equal(timeout.q('[data-setup-add]').disabled,true);
decode('<script data-situation-candidates>'+JSON.stringify({products:[feeder],next:null})+'</script>');await flush();
assert.equal(timeout.all('[data-scenario-product-card]').length,0);
timeout.click('[data-scenario-retry]');await timeout.finish(1,[feeder,brush]);
assert.equal(timeout.q('[data-scenario-retry]').hidden,true);
const control=timeout.q('[data-setup-clear]');control.click();assert.equal(timeout.all('[data-setup-include]:checked').length,0);
timeout.root.remove();timeout.window.document.body.append(timeout.root);await flush();
assert.equal(timeout.q('[data-scenario-explorer]').hidden,false);
timeout.click('[data-scenario-build]');await timeout.finish(timeout.pending.length-1,[]);
assert.equal(timeout.q('[data-setup-add]').disabled,true);
console.log('PASS setup DOM: overall timeout includes decoding, retry recovers, and reconnect retains one working commerce binding.');

const restored=setup({'petpulse-species-v1':'cat','petpulse-scenarios-v3':'["s11","s11","b01","invalid","s31","s14"]'});
assert.deepEqual([...restored.root.selected],['s11','s31']);restored.click('[data-id="s14"]');assert.equal(restored.root.selected.size,2);
assert.match(restored.q('[data-scenario-status]').textContent,/Remove one situation/);
restored.click('[data-scenario-build]');await restored.finish(0,[feeder,{...feeder,handle:'wrong-dog',title:'Dog Slow Feeder Bowl',tags:['species-cat','bp-feeding']},brush,{...brush,handle:'ambiguous',tags:['species-cat','bp-grooming','bp-toys']}]);
assert.equal(restored.q('[data-setup-handle="wrong-dog"]'),null);
assert.equal(restored.q('[data-setup-handle="ambiguous"]'),null);
console.log('PASS setup DOM: saved selections validate pet, identity and limits; contradictory species and ambiguous categories are excluded.');
restored.click('[data-scenario-reset]');
assert.equal(restored.root.species,'');assert.equal(restored.root.selected.size,0);
assert.equal(restored.root.choices.size,0,'Starting over must not retain old unchecked product choices');
assert.equal(restored.q('[data-scenario-explorer]').hidden,true);
assert.equal(restored.window.document.activeElement,restored.q('[data-species-choice]'));
restored.click('[data-species-choice="cat"]');restored.click('[data-id="s11"]');restored.click('[data-remove-scenario="s11"]');
assert.equal(restored.window.document.activeElement,restored.q('[data-scenario-search]'),'Removing the last chip needs a visible enabled focus target');
for(const env of [e,purchase,cancelled,timeout,restored])env.close();
