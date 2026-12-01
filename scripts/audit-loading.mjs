// Read-only, compiled-theme resource audit. This does not measure real-user Web Vitals.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
const require=createRequire(path.join(process.env.PETPULSE_TEST_RUNTIME || path.join(os.tmpdir(),'petpulse-dom-tests'),'package.json'));
const {JSDOM}=require('jsdom');
const base=process.env.PETPULSE_AUDIT_URL || 'http://127.0.0.1:9292';
const manifest=JSON.parse(fs.readFileSync(new URL('../.impeccable/font-assets-2026-11-05.json',import.meta.url),'utf8'));
const routes=['/','/collections/all','/products/combs-grooming-brush-deshedding-tool-pet-hair-remover-edge-trimming-dog-cat-rake-furmine-cjy-1024412','/password'];
const pages=[];let fontUrls=[];
for(const route of routes) {
  const response=await fetch(new URL(route,base),{signal:AbortSignal.timeout(20000)});
  assert.equal(response.status,200,route);
  const html=await response.text(), dom=new JSDOM(html,{url:new URL(route,base).href}), document=dom.window.document;
  const externalFonts=[...document.querySelectorAll('link')].filter(link=>/fonts\.(googleapis|gstatic)\.com/.test(link.href));
  assert.equal(externalFonts.length,0,'Theme font rendering must not depend on an external stylesheet');
  const heroScripts=[...document.scripts].filter(script=>script.src.includes('/home-hero.js'));
  assert.equal(heroScripts.length,route==='/'?1:0,'Hero script must stay on the home route');
  const preload=[...document.querySelectorAll('link[rel=preload][as=font]')];
  assert.equal(preload.length,1);assert.equal(preload[0].crossOrigin,'anonymous');
  const faces=[...html.matchAll(/url\(([^)]+petpulse-[^)]+\.woff2[^)]*)\)/g)].map(match=>match[1]);
  assert.equal(faces.length,6,'Preserve both families and all three original character subsets');
  const hero=[...document.querySelectorAll('[data-hero-visual]')];
  if(route==='/') {
    assert.equal(hero.filter(image=>image.getAttribute('src')).length,1);
    assert.equal(hero.filter(image=>image.getAttribute('data-hero-src')).length,3);
    assert.equal(document.querySelector('[data-hero-motion]').hidden,true,'No inactive pause control before enhancement');
    fontUrls=faces;
  }
  pages.push({route,status:response.status,htmlBytes:Buffer.byteLength(html),externalThemeFontLinks:externalFonts.length,fontPreloads:preload.length,heroScripts:heroScripts.length,initialHeroImageSources:hero.filter(image=>image.getAttribute('src')).length,deferredHeroSources:hero.filter(image=>image.getAttribute('data-hero-src')).length});
  dom.window.close();
}
const fonts=await Promise.all(manifest.files.map(async file=>{
  const source=fontUrls.find(url=>url.includes('/'+file.name));assert.ok(source,file.name);
  const url=new URL(source.replaceAll('&amp;','&'),base);
  // Inspect the already-rendered asset URL; no storefront cookies or auth tokens.
  const response=await fetch(url,{signal:AbortSignal.timeout(20000)});
  assert.equal(response.status,200,file.name);
  const bytes=Buffer.from(await response.arrayBuffer());assert.equal(bytes.toString('ascii',0,4),'wOF2');
  const sha256=crypto.createHash('sha256').update(bytes).digest('hex');assert.equal(sha256,file.sha256,file.name);
  return {name:file.name,bytes:bytes.length,status:response.status,sha256};
}));
const output={date:new Date().toISOString(),scope:'Compiled resources and binary integrity; no LCP/INP/CLS or total browser-transfer claim.',pages,fonts};
fs.writeFileSync(new URL('../.impeccable/home-loading-audit-2026-11-05.json',import.meta.url),JSON.stringify(output,null,2));
console.log(JSON.stringify({routes:pages.length,fontAssets:fonts.length,initialHeroSources:pages[0].initialHeroImageSources,deferredHeroSources:pages[0].deferredHeroSources,externalThemeFontLinks:0,issues:0}));
