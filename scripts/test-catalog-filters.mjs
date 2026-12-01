import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
const require=createRequire(path.join(process.env.PETPULSE_TEST_RUNTIME || path.join(os.tmpdir(),'petpulse-dom-tests'),'package.json'));
const {JSDOM}=require('jsdom');
const source=fs.readFileSync(new URL('../assets/catalog-filters.js',import.meta.url),'utf8');
const fixtures=[];
function setup(url='https://example.test/collections/all',reduced=false,filters=true) {
 const dom=new JSDOM(`<button id="outside">Outside</button><petpulse-catalog-controls><h1>Products</h1><select data-catalog-sort><option value="relevance">Most relevant</option><option value="price-ascending">Price low to high</option></select>${filters?'<button data-facet-toggle aria-controls="Filters" aria-expanded="false"><span data-facet-toggle-label>Filters</span></button><aside class="rt-facets" id="Filters"><a href="/collections">Category</a><button data-facet-close>Done</button><input aria-label="Minimum price"></aside>':''}</petpulse-catalog-controls>`,{url,runScripts:'outside-only',pretendToBeVisual:true});
 const {window}=dom,document=window.document,desktop=new window.EventTarget();desktop.matches=false;
 window.matchMedia=query=>query.includes('reduced-motion')?{matches:reduced}:desktop;
 window.HTMLElement.prototype.scrollIntoView=function(options){this.scrollOptions=options;};
 window.eval(source);
 const root=document.querySelector('petpulse-catalog-controls'),q=selector=>root.querySelector(selector),assigned=[];
 root.navigate=url=>assigned.push(url.toString());
 const fixture={dom,window,document,root,q,desktop,assigned,change(){q('[data-catalog-sort]').value='price-ascending';q('[data-catalog-sort]').dispatchEvent(new window.Event('change',{bubbles:true}));},resize(value){desktop.matches=value;desktop.dispatchEvent(new window.Event('change'));},close(){document.querySelectorAll('petpulse-catalog-controls').forEach(node=>node.remove());dom.window.close();}};
 fixtures.push(fixture);return fixture;
}
for(const url of ['https://example.test/en/search?q=tag%3Abp-feeding&intent=s11&filter.v.price.lte=25&filter.p.vendor=A&filter.p.vendor=B&page=3#products','https://example.test/en/collections/toys-play?filter.v.availability=1&page=4#products']) {
 const page=setup(url);page.change();const before=new URL(url),after=new URL(page.assigned[0]);
 assert.equal(after.pathname,before.pathname);assert.equal(after.hash,before.hash);assert.equal(after.searchParams.has('page'),false);assert.equal(after.searchParams.get('sort_by'),'price-ascending');
 for(const key of before.searchParams.keys())if(!['page','sort_by'].includes(key))assert.deepEqual(after.searchParams.getAll(key),before.searchParams.getAll(key));
}
const noPanel=setup('https://example.test/search?q=toy',false,false);noPanel.change();assert.equal(noPanel.assigned.length,1);
console.log('PASS catalogue sorting: native changes preserve locale, repeated facets, intent and hash, reset pagination, and work without a filter panel.');
for(const reduced of [false,true]) {
 const page=setup(undefined,reduced),toggle=page.q('[data-facet-toggle]'),panel=page.q('.rt-facets');toggle.click();
 assert.equal(panel.hasAttribute('data-open'),true);assert.equal(toggle.getAttribute('aria-expanded'),'true');assert.equal(page.q('[data-facet-toggle-label]').textContent,'Hide filters');assert.ok(panel.contains(page.document.activeElement));assert.equal(panel.scrollOptions.behavior,reduced?'auto':'smooth');
 page.q('input').dispatchEvent(new page.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(panel.hasAttribute('data-open'),false);assert.equal(page.document.activeElement,toggle);
 toggle.click();page.q('[data-facet-close]').click();assert.equal(panel.hasAttribute('data-open'),false);assert.equal(page.document.activeElement,toggle);
}
console.log('PASS catalogue disclosure: mobile opening enters the panel; Escape/Done close and return focus; scroll honors reduced motion.');
const resize=setup(),panel=resize.q('.rt-facets'),toggle=resize.q('[data-facet-toggle]');toggle.click();resize.q('input').focus();resize.resize(true);assert.equal(panel.hasAttribute('data-open'),false);resize.resize(false);assert.equal(panel.hasAttribute('data-open'),true,'A focused desktop facet must not disappear on phone reflow');
resize.resize(true);resize.q('[data-facet-close]').click();assert.equal(resize.document.activeElement,resize.q('h1'),'Never return focus to a desktop-hidden filter trigger');
console.log('PASS catalogue reflow: focused facets remain visible when the rail collapses, with a visible desktop focus fallback.');
const life=setup();life.q('[data-facet-toggle]').click();life.q('[data-facet-close]').click();life.root.remove();assert.equal(life.root.dataset.catalogReady,undefined);life.q('[data-facet-toggle]').click();assert.equal(life.q('.rt-facets').hasAttribute('data-open'),false);
life.document.body.append(life.root);assert.equal(life.root.dataset.catalogReady,'true');life.q('[data-facet-toggle]').click();assert.equal(life.q('.rt-facets').hasAttribute('data-open'),true,'Reconnection must install one binding, not toggle twice');life.change();assert.equal(life.assigned.length,1);
console.log('PASS catalogue lifecycle: detached controls are inert; reconnect binds filters and sorting exactly once.');
const inserted=life.root.cloneNode(true);inserted.querySelector('.rt-facets').id='OtherFilters';inserted.querySelector('[data-facet-toggle]').setAttribute('aria-controls','OtherFilters');inserted.querySelector('.rt-facets').removeAttribute('data-open');life.document.body.append(inserted);
life.q('[data-facet-close]').click();inserted.querySelector('[data-facet-toggle]').click();assert.equal(inserted.querySelector('.rt-facets').hasAttribute('data-open'),true);assert.equal(life.q('.rt-facets').hasAttribute('data-open'),false);
console.log('PASS catalogue insertion: a section added after script registration gets working controls confined to its own facets.');
for(const fixture of fixtures)fixture.close();
