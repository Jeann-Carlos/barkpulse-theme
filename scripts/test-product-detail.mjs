import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
const require = createRequire(path.join(process.env.PETPULSE_TEST_RUNTIME || path.join(os.tmpdir(), 'petpulse-dom-tests'), 'package.json'));
const { JSDOM } = require('jsdom');
const source = name => fs.readFileSync(new URL('../assets/' + name + '.js', import.meta.url), 'utf8');
const flush = async () => { for (let i = 0; i < 25; i++) await Promise.resolve(); };
const base = {
  selected_variant_id: 101, requires_selling_plan: false, featured_media_id: 1, featured_image_url: '/base.jpg',
  variants: [
    { id: 101, title: 'Red / S', options: ['Red','S'], price: 1000, compare_at_price: 1200, available: true, featured_media_id: 1, featured_image_url: '/red.jpg', quantity_rule: {min:1,increment:1,max:8}, selling_plan_allocations: [{id:11,price:800,compare_at_price:1000}] },
    { id: 202, title: 'Blue / M', options: ['Blue','M'], price: 2000, compare_at_price: 0, available: true, featured_media_id: null, featured_image_url: null, unit_price: 200, unit_price_reference:'100g', quantity_rule: {min:2,increment:2,max:10}, selling_plan_allocations: [{id:22,price:1800,compare_at_price:2000,unit_price:180}] },
    { id: 303, title: 'Red / M', options: ['Red','M'], price: 3000, compare_at_price: 0, available: false, featured_media_id: 3, featured_image_url:'/red-m.jpg', selling_plan_allocations: [] }
  ]
};
const group = (index,label,values) => `<div class="rt-opt" data-option-index="${index}" role="radiogroup" aria-label="${label}" hidden><span data-option-value></span>${values.map(value=>`<button type="button" role="radio" data-value="${value}" aria-checked="false">${value}</button>`).join('')}</div>`;
function setup({ product = structuredClone(base), enhance = true, badJson = false, reduced = true, rtl = false, url = 'https://preview.example.test/products/example?keep=yes#details', plans = false } = {}) {
  product.variants[0].sku = 'RED-S'; product.variants[0].shipping_weight = '0.2 kg'; product.variants[0].barcode = '123456';
  product.variants[1].sku = 'BLUE-M';
  const html = `<petpulse-product-detail><div class="rt-pdp">
    <div data-gallery><div class="rt-gallery__thumbs">${[1,2,3].map(id=>`<button type="button" data-gallery-thumb data-media-id="${id}">${id}</button>`).join('')}</div>
      <div data-gallery-slides tabindex="0" style="direction:${rtl?'rtl':'ltr'}"><div data-media-id="1"><img src="/one.jpg"></div><div data-media-id="2"><video controls></video></div><div data-media-id="3"><img src="/three.jpg" srcset="/three-big.jpg 2x"></div></div>
      <div data-gallery-controls hidden><button data-gallery-prev type="button">Previous</button><span data-gallery-position></span><button data-gallery-next type="button">Next</button></div>
      <div data-gallery-message hidden><p data-gallery-status></p><button type="button" data-gallery-retry hidden>Retry</button></div><span data-gallery-sale hidden></span>
    </div><span data-price-now></span><s data-price-was hidden></s><span data-price-save hidden></span><p data-unit-price hidden></p><p data-stock></p>
    <form id="ProductForm" action="/en/cart/add" method="post"><input type="hidden" name="id" value="101" data-product-variant-id disabled>
      <div data-variant-fallback><select name="id" required data-native-variant>${product.variants.map(v=>`<option value="${v.id}"${v.id===101?' selected':''}${v.available?'':' disabled'}>${v.title}</option>`).join('')}</select></div>
      ${group(0,'Color',['Red','Blue'])}${group(1,'Size',['S','M'])}<strong data-variant-summary-value></strong><span data-variant-summary-price></span>
      ${plans?`<div class="rt-modes">${product.requires_selling_plan?'':`<label class="rt-mode"><input type="radio" name="selling_plan" value="" checked><span data-plan-price></span></label>`}${[11,22].map(id=>`<label class="rt-mode"><input type="radio" name="selling_plan" value="${id}"${product.requires_selling_plan?' required':''}><span data-plan-price></span></label>`).join('')}</div><p data-plan-status hidden></p>`:''}
      <div data-atc-anchor><div class="rt-qty"><button type="button" data-qty-step="-1">Less</button><input name="quantity" type="number" min="1" step="1" value="1" required><button type="button" data-qty-step="1">More</button></div><button type="submit" data-atc data-label-available="Add to cart">Add to cart</button></div><div data-product-payment hidden>Native accelerated checkout</div><p data-atc-error hidden></p><button type="button" data-size-guide>Size guide</button>
    </form><table class="rt-spec"><tbody>${['sku','shipping_weight','barcode'].map(key=>`<tr data-variant-spec="${key}"><th>${key}</th><td></td></tr>`).join('')}</tbody></table><button id="AccSizingBtn" aria-expanded="false">Sizing</button><div id="AccSizing" data-open="false"></div>
    <div data-product-json="app-owned"></div><script type="application/json" data-product-json>{"variants":[]}</script>
    <div data-sticky-atc inert aria-hidden="true"><img class="rt-sticky-atc__thumb" src="/base.jpg" srcset="/base-2x.jpg 2x"><p data-sticky-option></p><span data-sticky-price></span><button type="button" data-sticky-submit data-label-available="Add to cart"><span data-sticky-submit-label>Add</span></button></div>
    <script type="application/json" data-product-detail-json>${badJson ? '{' : JSON.stringify(product).replaceAll('<','\\u003c')}</script>
    </div></petpulse-product-detail><footer class="rt-footer"><a href="#">Footer link</a></footer>`;
  const dom = new JSDOM(html, { url, runScripts:'outside-only', pretendToBeVisual:true });
  const { window } = dom, document = window.document, timers = new Map(), frames = new Map(), ios = [], ros = [], adds = [];
  let timerId=0, frameId=0, width=300;
  window.setTimeout=(fn,ms)=>{timers.set(++timerId,{fn,ms});return timerId;}; window.clearTimeout=id=>timers.delete(id);
  window.requestAnimationFrame=fn=>{frames.set(++frameId,fn);return frameId;};window.cancelAnimationFrame=id=>frames.delete(id);
  window.matchMedia=()=>({matches:reduced});
  window.HTMLElement.prototype.scrollIntoView=function(options){this.lastScroll=options;};
  window.ResizeObserver=class {constructor(callback){this.callback=callback;ros.push(this);}observe(target){this.target=target;}disconnect(){this.disconnected=true;}};
  window.IntersectionObserver=class {constructor(callback){this.callback=callback;ios.push(this);}observe(target){this.target=target;}disconnect(){this.disconnected=true;}};
  const q=selector=>document.querySelector(selector), all=selector=>[...document.querySelectorAll(selector)], root=q('petpulse-product-detail'), track=q('[data-gallery-slides]');
  Object.defineProperty(track,'clientWidth',{get:()=>width});
  Object.defineProperty(track,'clientLeft',{get:()=>0});
  track.getBoundingClientRect=()=>({left:80,width});
  [...track.children].forEach((slide,i)=>{slide.getBoundingClientRect=()=>({left:80+(rtl?-1:1)*i*width-track.scrollLeft,width});});
  track.scrollBy=function(options){this.lastScroll=options;this.scrollLeft+=options.left;};
  const rail=q('.rt-gallery__thumbs');Object.defineProperty(rail,'scrollHeight',{value:300});Object.defineProperty(rail,'clientHeight',{value:100});rail.scrollTo=options=>{rail.lastScroll=options;};
  for(const image of all('[data-gallery] img')){Object.defineProperty(image,'complete',{value:true,writable:true,configurable:true});Object.defineProperty(image,'naturalWidth',{value:100,writable:true,configurable:true});}
  const video=q('video');video.pause=()=>{video.pauses=(video.pauses||0)+1;};
  window.eval(source('bureau'));
  window.PetPulseCart.add=(data,button)=>{adds.push({data,button});return Promise.resolve();};
  if(enhance) window.eval(source('product-detail'));
  return {dom,window,document,root,q,all,adds,ios,ros,track,
    load(){window.eval(source('product-detail'));},
    key(selector,key){q(selector).dispatchEvent(new window.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));},
    choose(index,value){q(`.rt-opt[data-option-index="${index}"] [data-value="${value}"]`).click();},
    change(selector,value){const field=q(selector);field.value=value;field.dispatchEvent(new window.Event('change',{bubbles:true}));},
    plan(value){q(`[name="selling_plan"][value="${value}"]`).click();},
    timer(ms){[...timers].forEach(([id,item])=>{if(item.ms===ms){timers.delete(id);item.fn();}});},
    resize(value){width=value;ros.forEach(observer=>observer.callback());[...frames].forEach(([id,fn])=>{frames.delete(id);fn();});},
    submit(){return q('#ProductForm').dispatchEvent(new window.SubmitEvent('submit',{bubbles:true,cancelable:true,submitter:q('[data-atc]')}));},
    close(){root.remove();timers.clear();dom.window.close();}
  };
}

const fallback=setup({enhance:false});
fallback.change('[data-native-variant]','202');
assert.deepEqual([...new fallback.window.FormData(fallback.q('#ProductForm')).getAll('id')],['202']);
fallback.submit();assert.equal(fallback.adds.length,0,'Unenhanced native variant forms must retain native submission');
assert.equal(fallback.q('[data-variant-fallback]').hidden,false);
const malformed=setup({badJson:true});
assert.equal(malformed.q('[data-native-variant]').disabled,false);
assert.equal(malformed.q('[data-variant-fallback]').hidden,false);
assert.equal(malformed.q('[data-product-variant-id]').disabled,true);
console.log('PASS product fallback: one native variant ID, native submit while enhancement is absent, malformed JSON recovery, app JSON isolation.');

const variants=setup();
assert.equal(variants.q('[data-native-variant]').disabled,true);
assert.deepEqual([...new variants.window.FormData(variants.q('#ProductForm')).getAll('id')],['101']);
assert.equal(variants.q('[data-price-now]').textContent,'$10.00');
assert.equal(variants.q('[data-product-payment]').hidden,false);
assert.equal(variants.q('[data-variant-spec="sku"] td').textContent,'RED-S');
assert.equal(variants.q('[data-variant-spec="shipping_weight"] td').textContent,'0.2 kg');
variants.choose(0,'Blue');
assert.equal(variants.q('[data-product-variant-id]').value,'');
assert.equal(variants.q('[data-product-variant-id]').disabled,true);
assert.equal(variants.q('[data-atc]').disabled,true);
assert.equal(variants.q('[data-product-payment]').hidden,true);
assert.equal(variants.q('[data-price-now]').textContent,'—');
assert.equal(new variants.window.FormData(variants.q('#ProductForm')).has('id'),false);
assert.equal(variants.q('[data-variant-spec="sku"]').hidden,true,'An impossible combination must not retain another variant’s specification');
assert.equal(variants.submit(),false);assert.equal(variants.adds.length,0);
variants.key('.rt-opt[data-option-index="1"] [data-value="S"]','ArrowRight');
assert.equal(variants.q('[data-product-variant-id]').value,'202');
assert.equal(variants.q('[data-price-now]').textContent,'$20.00');
assert.equal(variants.q('[data-variant-spec="sku"] td').textContent,'BLUE-M');
assert.equal(variants.q('[data-variant-spec="shipping_weight"]').hidden,true);
assert.equal(variants.q('[data-variant-spec="barcode"]').hidden,true);
assert.equal(variants.q('[data-price-save]').hidden,true);
assert.equal(variants.q('[data-sticky-price]').textContent,'$20.00');
assert.equal(variants.q('.rt-sticky-atc__thumb').getAttribute('src'),'/base.jpg');
assert.equal(variants.q('.rt-sticky-atc__thumb').hasAttribute('srcset'),false);
assert.equal(variants.q('[data-unit-price]').textContent,'$2.00 per 100g');
assert.equal(variants.q('[name="quantity"]').min,'2');assert.equal(variants.q('[name="quantity"]').step,'2');
assert.equal(variants.q('[name="quantity"]').validity.valid,false);
variants.change('[name="quantity"]','2');variants.submit();
assert.equal(variants.adds[0].data.get('id'),'202');assert.equal(variants.adds[0].data.get('quantity'),'2');
assert.equal(new URL(variants.window.location.href).searchParams.get('keep'),'yes');assert.equal(variants.window.location.hash,'#details');
assert.equal(variants.q('.rt-opt[data-option-index="1"] [data-value="M"]').tabIndex,0);
console.log('PASS variants: impossible combinations cannot submit a stale ID or accelerated checkout; keyboard restores exact IDs, prices, units, images and quantity rules.');

variants.q('[data-atc]').classList.add('is-loading');await flush();
assert.equal(variants.q('[data-sticky-submit]').disabled,true);assert.equal(variants.q('[data-sticky-submit-label]').textContent,'Adding…');
variants.choose(0,'Red');variants.q('[data-atc]').classList.remove('is-loading');await flush();
assert.equal(variants.q('[data-product-variant-id]').value,'303');assert.equal(variants.q('[data-atc]').disabled,true);assert.equal(variants.q('[data-sticky-submit]').disabled,true);
variants.change('[data-product-variant-id]','101');await flush();
assert.equal(variants.q('[data-variant-summary-value]').textContent,'Red / S');assert.equal(variants.q('[data-atc]').disabled,false);
variants.change('[data-product-variant-id]','999');assert.equal(variants.q('[data-product-variant-id]').value,'999','Do not replace an app-created unknown variant ID with a base variant');
const appHandled=event=>event.preventDefault();variants.q('#ProductForm').addEventListener('submit',appHandled);
const count=variants.adds.length;variants.submit();assert.equal(variants.adds.length,count,'The shared cart handler must respect an app-owned prevented submission');
variants.q('#ProductForm').removeEventListener('submit',appHandled);
console.log('PASS product commerce: busy state follows the current variant, unavailable variants stay disabled, known app changes sync, unknown app IDs and prevented submits are respected.');

const purchase=setup({plans:true});purchase.plan('11');
assert.equal(purchase.q('[data-price-now]').textContent,'$8.00');assert.equal(purchase.q('[data-gallery-sale]').textContent,'Save 20%');
purchase.choose(0,'Blue');purchase.choose(1,'M');
assert.equal(purchase.q('[name="selling_plan"][value="11"]').disabled,true);
assert.equal(purchase.q('[data-plan-status]').hidden,false);assert.equal(purchase.q('[data-atc]').disabled,true);assert.equal(purchase.q('[data-price-now]').textContent,'—');
purchase.plan('22');assert.equal(purchase.q('[data-price-now]').textContent,'$18.00');assert.equal(purchase.q('[data-sticky-price]').textContent,'$18.00');
assert.equal(purchase.q('[data-unit-price]').textContent,'$1.80 per 100g');
assert.equal(new URL(purchase.window.location.href).searchParams.get('selling_plan'),'22');
purchase.window.history.pushState({},'', '/products/example?variant=101&selling_plan=11&keep=yes#details');
purchase.window.dispatchEvent(new purchase.window.PopStateEvent('popstate'));
assert.equal(purchase.q('[data-product-variant-id]').value,'101');assert.equal(purchase.q('[data-price-now]').textContent,'$8.00');
const required=setup({product:{...structuredClone(base),requires_selling_plan:true},plans:true});
assert.equal(required.q('[data-atc]').disabled,true,'Do not silently choose a paid plan');required.plan('11');assert.equal(required.q('[data-atc]').disabled,false);
console.log('PASS purchase options: allocation prices follow variants, unsupported plans cannot be submitted, URL restoration works and required plans require an explicit choice.');

const gallery=setup(), track=gallery.track;
assert.equal(gallery.q('[data-gallery-position]').textContent,'1 of 3');assert.equal(gallery.q('[data-gallery-prev]').disabled,true);
gallery.key('[data-gallery-slides]','End');
assert.equal(gallery.q('[data-gallery-position]').textContent,'3 of 3');assert.equal(gallery.q('[data-gallery-next]').disabled,true);
assert.equal(track.lastScroll.behavior,'auto');assert.equal(track.scrollLeft,600);
assert.equal(track.children[0].inert,true);assert.equal(track.children[2].inert,false);
gallery.resize(400);assert.equal(track.scrollLeft,800,'Resize must keep the selected media centered');
track.scrollLeft=400;track.dispatchEvent(new gallery.window.Event('scroll'));gallery.timer(100);assert.equal(gallery.q('[data-gallery-position]').textContent,'2 of 3');
const before=gallery.q('[data-gallery-position]').textContent;gallery.key('video','ArrowRight');assert.equal(gallery.q('[data-gallery-position]').textContent,before,'Leave native video keyboard controls alone');
gallery.key('[data-gallery-slides]','Home');assert.ok(gallery.q('video').pauses>0);
gallery.q('[data-gallery-thumb][data-media-id="1"]').focus();gallery.key('[data-gallery-thumb][data-media-id="1"]','ArrowDown');
assert.equal(gallery.document.activeElement,gallery.q('[data-gallery-thumb][data-media-id="2"]'));
const reverse=setup({rtl:true,reduced:false});reverse.key('[data-gallery-slides]','ArrowLeft');assert.equal(reverse.track.scrollLeft,-300);assert.equal(reverse.track.lastScroll.behavior,'smooth');
console.log('PASS media gallery: keyboard/roving focus, swipe geometry, resize retention, RTL, reduced motion and inactive-media pause/focus isolation.');

const image=gallery.q('[data-media-id="3"] img');image.complete=false;image.naturalWidth=0;
gallery.q('[data-gallery]').selectMedia(3);gallery.timer(12000);
assert.equal(gallery.q('[data-gallery-retry]').hidden,false);gallery.q('[data-gallery-retry]').click();
assert.equal(image.hasAttribute('srcset'),false);assert.match(image.src,/_petpulse_retry=/);
gallery.q('[data-gallery]').selectMedia(1);image.complete=true;image.naturalWidth=120;image.dispatchEvent(new gallery.window.Event('load'));
assert.equal(gallery.q('[data-gallery-position]').textContent,'1 of 3');assert.equal(gallery.q('[data-gallery-message]').hidden,true);
gallery.q('[data-size-guide]').click();assert.equal(gallery.q('#AccSizing').dataset.open,'true');assert.equal(gallery.document.activeElement,gallery.q('#AccSizingBtn'));assert.equal(gallery.q('#AccSizingBtn').lastScroll.behavior,'auto');
console.log('PASS media recovery: timeout and explicit retry preserve selection; late images cannot replace another item, and sizing links honor focus/reduced motion.');

const sticky=setup(), bar=sticky.q('[data-sticky-atc]');
const main=sticky.ios.find(observer=>observer.target.hasAttribute('data-atc-anchor')), footer=sticky.ios.find(observer=>observer.target.classList.contains('rt-footer'));
main.callback([{isIntersecting:false,boundingClientRect:{bottom:1400},rootBounds:{top:0}}]);assert.equal(bar.inert,true,'An anchor below the viewport has not been passed');
main.callback([{isIntersecting:false,boundingClientRect:{bottom:-10},rootBounds:{top:0}}]);assert.equal(bar.inert,false);
sticky.q('[data-sticky-submit]').click();assert.equal(sticky.adds.length,1);assert.equal(sticky.adds[0].data.get('id'),'101');
sticky.change('[name="quantity"]','');sticky.q('[data-sticky-submit]').click();assert.equal(sticky.adds.length,1,'Sticky purchase must retain native required quantity validation');sticky.change('[name="quantity"]','1');
sticky.q('[data-sticky-submit]').focus();footer.callback([{isIntersecting:true}]);assert.equal(bar.inert,false,'Do not remove the focused sticky control');
sticky.q('footer a').focus();await flush();assert.equal(bar.inert,true);assert.equal(bar.getAttribute('aria-hidden'),'true');
const oldObservers=sticky.ios.slice();sticky.root.remove();assert.ok(oldObservers.every(observer=>observer.disconnected));
sticky.document.body.prepend(sticky.root);sticky.q('[data-gallery-next]').click();assert.equal(sticky.q('[data-gallery-position]').textContent,'2 of 3','Reconnect must create one set of listeners');
console.log('PASS sticky/lifecycle: shows only after passing purchase controls, submits the main form, yields to footer/focus and cleans up/reconnects once.');

for(const item of [fallback,malformed,variants,purchase,required,gallery,reverse,sticky])item.close();
