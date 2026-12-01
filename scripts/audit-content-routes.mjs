/* Read-only public route checks; do not submit forms or follow account redirects. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
const require = createRequire(path.join(process.env.PETPULSE_TEST_RUNTIME || path.join(os.tmpdir(), 'petpulse-dom-tests'), 'package.json'));
const { JSDOM } = require('jsdom');
const base = process.env.PETPULSE_PREVIEW_URL || 'http://127.0.0.1:9292';
const paths = ['/', '/pages/contact', '/policies/refund-policy', '/policies/shipping-policy', '/policies/privacy-policy', '/policies/terms-of-service', '/account/login', '/account/register', '/account/addresses', '/blogs/news', '/password', '/petpulse-qa-missing-page'];
const results = [];
for (let offset = 0; offset < paths.length; offset += 3) {
  const group = await Promise.all(paths.slice(offset, offset + 3).map(async route => {
    try {
      const response = await fetch(base + route, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
      const location = response.headers.get('location');
      const destination = location ? new URL(location, base) : null;
      const result = { route, status: response.status, redirect: destination?.pathname || null,
        redirectParameters: destination ? [...destination.searchParams.keys()] : [] };
      if (response.status >= 300 && response.status < 400) return result;
      const dom = new JSDOM(await response.text());
      const doc = dom.window.document, main = doc.querySelector('main') || doc;
      const ids = [...doc.querySelectorAll('[id]')].map(el => el.id);
      result.headings = [...main.querySelectorAll('h1')].map(el => el.textContent.trim());
      result.mainTextLength = main.textContent.trim().length;
      result.duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
      result.shoppingScripts = [...doc.scripts].map(el => el.getAttribute('src') || '').filter(src => /\/assets\/(product-rail|product-shelf|bureau|scenario-matcher|predictive-search|wishlist|cart-awareness)\.js/.test(src)).map(src => src.split('/').at(-1).split('?')[0]);
      result.forms = [...main.querySelectorAll('form')].map(form => ({
        id: form.id, method: form.method, action: new URL(form.getAttribute('action') || route, base).pathname,
        fields: [...form.querySelectorAll('input:not([type="hidden"]),select,textarea')].map(field => ({
          name: field.name, id: field.id, type: field.type, required: field.required,
          labelled: Boolean(field.labels?.length || field.getAttribute('aria-label') || field.getAttribute('aria-labelledby'))
        }))
      }));
      dom.window.close();
      return result;
    } catch (error) { return { route, error: error.name }; }
  }));
  results.push(...group);
}
const output = '.impeccable/content-route-audit-2026-11-02.json';
const issues = [];
for (const result of results) {
  const expected = result.route.startsWith('/account/') ? [302, 303] : result.route === '/petpulse-qa-missing-page' ? [404] : [200];
  if (!expected.includes(result.status)) issues.push({ route: result.route, problem: 'Unexpected response', status: result.status });
  if (result.redirect) continue; // This is not an authenticated-account test.
  if (result.headings?.length !== 1) issues.push({ route: result.route, problem: 'Expected one main heading' });
  if (result.duplicateIds?.length) issues.push({ route: result.route, problem: 'Duplicate element ids', ids: result.duplicateIds });
  if (result.forms?.some(form => form.fields.some(field => !field.labelled))) issues.push({ route: result.route, problem: 'An input has no accessible label' });
  if (result.route === '/password' && result.shoppingScripts?.length) issues.push({ route: result.route, problem: 'Password gate loads shopping-only JavaScript' });
  if (result.route === '/' && !result.shoppingScripts?.includes('bureau.js')) issues.push({ route: result.route, problem: 'Homepage cart enhancement is missing' });
}
fs.writeFileSync(output, JSON.stringify({ checkedAt: new Date().toISOString(), readOnly: true, results, issues }, null, 2));
for (const result of results) console.log(JSON.stringify(result));
console.log(JSON.stringify({ routes: results.length, issues: issues.length, readOnly: true }));
if (issues.length) process.exitCode = 1;
