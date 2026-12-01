import assert from 'node:assert/strict';
import { downloadCatalogue, validateCatalogue } from './lib/catalogue-source.mjs';

const item = handle => ({ id: handle, handle, title: handle });
const response = products => ({ ok: true, json: async () => ({ products }) });
const calls = [];
const complete = await downloadCatalogue('http://localhost:9292/', {
  pageSize: 2,
  fetcher: async url => {
    calls.push(url.href);
    return response(url.searchParams.get('page') === '1' ? [item('a'), item('b')] : [item('c')]);
  }
});
assert.equal(complete.products.length, 3);
assert.equal(calls.length, 2);
assert.match(calls[1], /page=2/);
await assert.rejects(downloadCatalogue('http://localhost:9292/', {
  fetcher: async () => ({ ok: false, status: 500 })
}), /HTTP 500/, 'An HTTP failure must fail the audit');
await assert.rejects(downloadCatalogue('http://localhost:9292/', {
  fetcher: async () => ({ ok: true, json: async () => ({ error: 'missing products' }) })
}), /no products array/, 'An error-shaped response must not count as the final empty page');
await assert.rejects(downloadCatalogue('http://localhost:9292/', {
  pageSize: 1, maxPages: 3, fetcher: async () => response([item('same')])
}), /Repeated product/, 'A repeated page must not masquerade as catalogue coverage');
await assert.rejects(downloadCatalogue('http://localhost:9292/', {
  pageSize: 1, maxPages: 1, fetcher: async () => response([item('one')])
}), /page cap/, 'Hitting the page cap must not report completeness');
await assert.rejects(downloadCatalogue('http://localhost:9292/', {
  fetcher: async () => { throw new Error('connection failed'); }
}), /connection failed/, 'A connection failure must propagate rather than become a skipped passing check');
assert.throws(() => validateCatalogue({ complete: false, products: [item('one')] }), /proven complete/);
assert.throws(() => validateCatalogue({ complete: true, products: [] }), /nonempty/);
console.log('Catalogue audit integrity checks passed (pagination, HTTP/schema failures, duplicate pages, cap and connection failures).');
