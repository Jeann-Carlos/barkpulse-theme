/* Read-only CJ comparison. Credentials stay in process memory; no stock or
   connection mutation is issued, and no account email/token is written. */
import fs from 'node:fs';
import path from 'node:path';
const base = 'https://developers.cjdropshipping.com/api2.0/v1';
const output = '.impeccable/cj-bird-inventory-audit-2026-11-02.json';
const raw = JSON.parse(fs.readFileSync('.impeccable/inventory-overview-2026-11-02.json', 'utf8'));
const overview = raw.data || raw;
if (raw.errors || !Array.isArray(overview.products?.nodes)) throw new Error('Shopify overview is incomplete');
const imported = new Map();
for (const file of ['.agents/cj-bird-500-state.json', '.agents/cj-bird-clean-166-state.json']) {
  const state = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const record of state.completed || []) imported.set(String(record.productId).split('/').at(-1), record);
}
const apiKey = process.env.CJ_API_KEY?.trim();
if (!apiKey) throw new Error('CJ credential is unavailable in this process');
const authResponse = await fetch(base + '/authentication/getAccessToken', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apiKey }), signal: AbortSignal.timeout(20000)
});
const auth = await authResponse.json();
if (!authResponse.ok || !auth.result || !auth.data?.accessToken) throw new Error('CJ authentication failed (HTTP ' + authResponse.status + ', code ' + auth.code + ')');
const accessToken = auth.data.accessToken;
let nextAt = Date.now() + 1100;
async function get(route) {
  const wait = Math.max(0, nextAt - Date.now());
  if (wait) await new Promise(resolve => setTimeout(resolve, wait));
  nextAt = Date.now() + 1100;
  const response = await fetch(base + route, { headers: { 'CJ-Access-Token': accessToken }, signal: AbortSignal.timeout(20000) });
  const payload = await response.json();
  if (!response.ok || !(payload.result === true || payload.success === true)) throw new Error('CJ read failed (HTTP ' + response.status + ', code ' + payload.code + ')');
  return payload.data;
}
const shops = await get('/shop/getShops');
if (!Array.isArray(shops)) throw new Error('CJ shop list is incomplete');
const shop = shops.find(shop => String(shop.id) === '2608072135503536900' && String(shop.type).toLowerCase() === 'shopify');
const result = {
  checkedAt: new Date().toISOString(), readOnly: true,
  shops: shops.map(shop => ({ id: shop.id, name: shop.name, type: shop.type, status: shop.status, syncInventory: shop.syncInventory, syncInventoryRate: shop.syncInventoryRate, fulfillmentStatus: shop.fulfillmentStatus })),
  shopMatched: Boolean(shop), samples: [], errors: []
};
fs.mkdirSync(path.dirname(output), { recursive: true });
const save = () => fs.writeFileSync(output, JSON.stringify(result, null, 2));
save();
console.log(JSON.stringify({ phase: 'shops', shopMatched: Boolean(shop), shops: result.shops }));
if (!shop) throw new Error('The previously configured Shopify shop is not in this CJ account');
const ids = overview.products.nodes.map(product => product.id.split('/').at(-1));
const params = new URLSearchParams({ shopId: String(shop.id) });
ids.forEach(id => params.append('platformProductIds', id));
let cjProducts = [];
try { cjProducts = await get('/shop/product/queryDetail?' + params); }
catch (error) { result.errors.push({ phase: 'shop-products', message: error.message }); }
for (const product of overview.products.nodes) {
  const id = product.id.split('/').at(-1), record = imported.get(id);
  const sample = { id: product.id, handle: product.handle, importMappingPresent: Boolean(record), importConnected: record?.connected, pid: record?.pid, shopifyVariants: product.variants.nodes.length };
  const cjProduct = Array.isArray(cjProducts) ? cjProducts.find(item => String(item.platformProductId) === id) : null;
  sample.inCjShop = Boolean(cjProduct);
  sample.cjRelevanceStatus = cjProduct?.relevanceStatus;
  sample.cjInventoryItemStatuses = [...new Set((cjProduct?.variants || []).map(variant => String(variant.inventoryItemStatus)))];
  try {
    const connections = await get('/product/conn/connection?' + new URLSearchParams({ shopId: String(shop.id), platformProductId: id, page: '1', pageSize: '100' }));
    sample.connectionCount = connections?.total ?? connections?.list?.length ?? null;
  } catch (error) { sample.connectionError = error.message; }
  if (record?.pid) {
    try {
      const detail = await get('/product/query?pid=' + encodeURIComponent(record.pid));
      const stock = await get('/product/stock/getInventoryByPid?pid=' + encodeURIComponent(record.pid));
      const skuMap = new Map((detail?.variants || []).map(variant => [String(variant.variantSku).toUpperCase(), variant.vid]));
      const stockMap = new Map((stock?.variantInventories || []).map(item => [String(item.vid), item.inventory]));
      sample.stockByVariant = product.variants.nodes.map(variant => {
        const vid = skuMap.get(String(variant.sku || '').toUpperCase());
        return { variantId: variant.id, sku: variant.sku, cjVariantId: vid || null, tracked: variant.inventoryItem.tracked,
          shopifyAvailable: variant.inventoryQuantity, shopifyOnline: variant.sellableOnlineQuantity,
          warehouses: (stockMap.get(String(vid)) || []).map(item => ({ country: item.countryCode, total: item.totalInventory, cj: item.cjInventory, factory: item.factoryInventory })) };
      });
    } catch (error) { sample.stockError = error.message; }
  }
  result.samples.push(sample); save();
  console.log(JSON.stringify({ phase: 'sample', handle: sample.handle, inCjShop: sample.inCjShop, connectionCount: sample.connectionCount, mappedVariants: sample.stockByVariant?.filter(variant => variant.cjVariantId).length, positiveSupplierVariants: sample.stockByVariant?.filter(variant => variant.warehouses.some(warehouse => warehouse.total > 0)).length, error: sample.stockError || sample.connectionError }));
}
result.completedAt = new Date().toISOString(); save();
console.log(JSON.stringify({ phase: 'complete', samples: result.samples.length, output, readOnly: true }));
