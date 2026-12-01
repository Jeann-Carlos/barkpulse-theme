import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
const require = createRequire(path.join(process.env.PETPULSE_TEST_RUNTIME || path.join(os.tmpdir(), 'petpulse-dom-tests'), 'package.json'));
const { JSDOM } = require('jsdom');
const code = fs.readFileSync(new URL('../assets/home-hero.js', import.meta.url),'utf8');

function setup({stored='',paused=false,reduced=false,saveData=false,storageBroken=false,merchant=false}={}) {
  const dom = new JSDOM(`<petpulse-home-hero><section>${merchant?'<img src="/merchant.jpg">':['dog','cat','bird','both'].map((pet,i)=>`<img data-hero-visual="${pet}" ${i?'aria-hidden="true" data-hero-src':'class="is-active" src'}="/${pet}.webp">`).join('')}<p data-hero-photo-fallback hidden>Pet essentials for everyday life.</p><a href="#scenario-builder" data-hero-situation data-query="muddy paws"><strong data-hero-situation-label>Muddy paws at the door</strong></a><button type="button" data-hero-motion hidden>Pause examples</button></section></petpulse-home-hero><div id="scenario-builder">${['dog','cat','bird','both'].map(pet=>`<button type="button" data-species-choice="${pet}">${pet}</button>`).join('')}<button data-scenario-filter="all">All</button><input data-scenario-search></div>`,{url:'https://preview.example.test/?keep=yes',runScripts:'outside-only',pretendToBeVisual:true});
  const {window}=dom, document=window.document, timers=new Map(), observers=[];let next=0;
  const q=selector=>document.querySelector(selector), all=selector=>[...document.querySelectorAll(selector)], root=q('petpulse-home-hero');
  const preference=new window.EventTarget();preference.matches=reduced;
  window.matchMedia=()=>preference;
  Object.defineProperty(window.navigator,'connection',{value:{saveData}});
  Object.defineProperty(document,'hidden',{value:false,writable:true,configurable:true});
  window.setTimeout=(fn,ms)=>{timers.set(++next,{fn,ms});return next;};window.clearTimeout=id=>timers.delete(id);
  window.IntersectionObserver=class {constructor(fn){this.fn=fn;observers.push(this);}observe(node){this.node=node;}disconnect(){this.stopped=true;}};
  window.HTMLElement.prototype.scrollIntoView=function(options){this.lastScroll=options;};
  if(stored)window.localStorage.setItem('petpulse-species-v1',stored);
  if(paused)window.localStorage.setItem('petpulse-hero-paused-v1','true');
  if(storageBroken)Object.defineProperty(window,'localStorage',{get(){throw Error('Storage unavailable');}});
  for(const photo of all('[data-hero-visual]')) {
    Object.defineProperty(photo,'complete',{value:photo.dataset.heroVisual==='dog',writable:true,configurable:true});
    Object.defineProperty(photo,'naturalWidth',{value:photo.dataset.heroVisual==='dog'?1200:0,writable:true,configurable:true});
  }
  const chosen=[];let inputs=0;
  all('[data-species-choice]').forEach(button=>button.addEventListener('click',()=>{chosen.push(button.dataset.speciesChoice);document.dispatchEvent(new window.CustomEvent('petpulse:species-change',{detail:{species:button.dataset.speciesChoice}}));}));
  q('[data-scenario-search]').addEventListener('input',()=>inputs++);
  window.eval(code);
  return {dom,window,document,q,all,root,timers,observers,preference,chosen,get inputs(){return inputs;},
    species(pet){document.dispatchEvent(new window.CustomEvent('petpulse:species-change',{detail:{species:pet}}));},
    view(visible){observers.at(-1).fn([{isIntersecting:visible}]);},
    timer(ms){[...timers].forEach(([id,job])=>{if(job.ms===ms){timers.delete(id);job.fn();}});},
    pending(ms){return [...timers.values()].filter(job=>job.ms===ms).length;},
    load(pet,success=true){const image=q(`[data-hero-visual="${pet}"]`);image.complete=true;image.naturalWidth=success?1200:0;image.dispatchEvent(new window.Event(success?'load':'error'));},
    close(){root.remove();dom.window.close();}
  };
}

const lazy=setup({stored:'cat'});
assert.equal(lazy.q('[data-hero-situation]').dataset.species,'cat');
assert.equal(lazy.q('[data-hero-visual="cat"]').getAttribute('src'),'/cat.webp');
assert.equal(lazy.q('[data-hero-visual="bird"]').getAttribute('src'),null);
assert.equal(lazy.q('[data-hero-visual="both"]').getAttribute('src'),null);
assert.equal(lazy.q('[data-hero-visual="dog"]').getAttribute('aria-hidden'),'true');
assert.equal(lazy.q('[data-hero-motion]').hidden,false);assert.equal(lazy.pending(3600),0);
lazy.view(true);assert.equal(lazy.pending(3600),1);
lazy.timer(3600);assert.equal(lazy.q('[data-hero-situation]').dataset.query,'meal too quickly');
assert.equal(lazy.q('[data-hero-visual="bird"]').getAttribute('src'),null);
console.log('PASS hero loading: only the chosen pet photo receives a deferred source; initial/offscreen work is bounded and active image alternatives stay isolated.');

lazy.species('bird');lazy.species('dog');lazy.load('cat');lazy.load('bird');lazy.timer(140);
assert.equal(lazy.q('[data-hero-situation]').dataset.species,'dog');
assert.equal(lazy.q('[data-hero-situation-label]').textContent,'Muddy paws at the door');
assert.equal(lazy.q('[data-hero-visual="dog"]').classList.contains('is-active'),true);
assert.equal(lazy.q('[data-hero-visual="bird"]').getAttribute('aria-hidden'),'true');
lazy.species('both');lazy.timer(10000);assert.equal(lazy.q('[data-hero-photo-fallback]').hidden,false);
assert.equal(lazy.q('[data-hero-situation]').dataset.species,'both');
assert.equal(lazy.q('[data-hero-visual="both"]').classList.contains('is-active'),false);
lazy.load('both');assert.equal(lazy.q('[data-hero-photo-fallback]').hidden,false,'A late image must not undo the settled timeout');
lazy.species('both');assert.equal(lazy.q('[data-hero-photo-fallback]').hidden,true);
console.log('PASS hero races: rapid species changes reject late photos, settle a bounded fallback and retain the current pet destination.');

const motion=setup({stored:'dog'});motion.view(true);
motion.root.dispatchEvent(new motion.window.MouseEvent('mouseenter'));assert.equal(motion.pending(3600),0);
motion.root.dispatchEvent(new motion.window.MouseEvent('mouseleave'));assert.equal(motion.pending(3600),1);
motion.q('[data-hero-situation]').focus();assert.equal(motion.pending(3600),0);
motion.q('[data-scenario-search]').focus();assert.equal(motion.pending(3600),1);
motion.document.hidden=true;motion.document.dispatchEvent(new motion.window.Event('visibilitychange'));assert.equal(motion.pending(3600),0);
motion.document.hidden=false;motion.document.dispatchEvent(new motion.window.Event('visibilitychange'));assert.equal(motion.pending(3600),1);
motion.view(false);assert.equal(motion.pending(3600),0);motion.view(true);
motion.window.dispatchEvent(new motion.window.PageTransitionEvent('pagehide'));assert.equal(motion.pending(3600),0);
motion.window.dispatchEvent(new motion.window.PageTransitionEvent('pageshow',{persisted:true}));assert.equal(motion.pending(3600),1);
console.log('PASS hero motion: rotation sleeps outside the viewport, in hidden documents, while hovered/focused and across page-history suspension.');

motion.q('[data-hero-motion]').click();assert.equal(motion.pending(3600),0);
assert.equal(motion.window.localStorage.getItem('petpulse-hero-paused-v1'),'true');
motion.q('[data-hero-motion]').click();motion.q('[data-scenario-search]').focus();assert.equal(motion.pending(3600),1);
motion.preference.matches=true;motion.preference.dispatchEvent(new motion.window.Event('change'));
assert.equal(motion.q('[data-hero-motion]').textContent,'Play examples');assert.equal(motion.pending(3600),0);
for(const options of [{paused:true},{reduced:true},{saveData:true}]) {
 const paused=setup(options);paused.view(true);assert.equal(paused.pending(3600),0);assert.equal(paused.q('[data-hero-motion]').getAttribute('aria-pressed'),'true');paused.close();
}
const denied=setup({storageBroken:true});denied.view(true);denied.q('[data-hero-motion]').click();assert.equal(denied.pending(3600),0);
console.log('PASS hero preferences: persisted pause, reduced-motion changes, data-saving defaults and inaccessible storage keep usable explicit controls.');

const handoff=setup({stored:'cat',reduced:true});handoff.view(true);
handoff.q('[data-hero-motion]').click();handoff.q('[data-scenario-search]').focus();handoff.timer(3600);
const clicked=handoff.q('[data-hero-situation]').dataset.query;
handoff.q('[data-hero-situation]').click();
assert.equal(handoff.chosen.at(-1),'cat');assert.equal(handoff.q('[data-scenario-search]').value,clicked);
assert.equal(handoff.inputs,1);assert.equal(handoff.document.activeElement,handoff.q('[data-scenario-search]'));
assert.equal(handoff.q('[data-scenario-search]').lastScroll.behavior,'auto');
assert.equal(handoff.window.location.hash,'#scenario-builder');assert.equal(new URL(handoff.window.location.href).searchParams.get('keep'),'yes');
console.log('PASS hero handoff: the clicked pet/query survives synchronous builder updates, reaches the focused search and preserves the page URL.');

const library=setup();library.window.eval(fs.readFileSync(new URL('../assets/scenario-matcher.js', import.meta.url),'utf8'));library.view(true);
for(const pet of ['dog','cat','bird','both']) {
  library.species(pet);
  for(let i=0;i<4;i++) {
    const query=library.q('[data-hero-situation]').dataset.query;
    const matches=library.window.PetPulseScenarioMatcher.matchQuery(query,100);
    assert.ok(matches.some(item=>pet==='bird'?/^[bw]/.test(item.id):item.id.startsWith('s')),`${pet} hero query must reach a real compatible situation: ${query}`);
    library.timer(3600);
  }
}
console.log('PASS hero/library integration: every rotating example resolves to a real situation in the current pet catalogue.');

const lifecycle=setup({stored:'dog'});lifecycle.view(true);const old=lifecycle.observers.at(-1);
lifecycle.root.remove();assert.equal(old.stopped,true);assert.equal(lifecycle.timers.size,0);assert.equal(lifecycle.q('[data-hero-motion]'),null);
lifecycle.document.body.prepend(lifecycle.root);lifecycle.view(true);assert.equal(lifecycle.pending(3600),1);
lifecycle.q('[data-hero-situation]').click();assert.equal(lifecycle.inputs,1,'Reconnect must retain one click binding');
const custom=setup({merchant:true,stored:'bird'});custom.view(true);custom.timer(3600);assert.equal(custom.q('[data-hero-photo-fallback]').hidden,true);assert.equal(custom.pending(10000),0);
console.log('PASS hero lifecycle: disconnect cancels observers/listeners/timers, reconnect binds once, and merchant-provided static images remain intact.');

for(const fixture of [lazy,motion,denied,handoff,lifecycle,custom,library])fixture.close();
