import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const apiKey = process.env.CJ_API_KEY;
const limit = Math.max(1, Number.parseInt(process.argv[2] || '1', 10));
const mode = String(process.argv[3] || 'dry-run').toLowerCase();
const importStatePath = resolve(process.argv[4] || '.agents/cj-cat-500-import-state.json');
const syncStatePath = resolve(process.argv[5] || '.agents/cj-cat-500-inventory-state.json');
const store = 'j0qyeq-un.myshopify.com';
const batchTag = 'petpulse-cat-20260828';
const locationId = 'gid://shopify/Location/85249196200';
const shopifyScript = 'C:\\Users\\jhernandez\\AppData\\Roaming\\npm\\shopify.ps1';
const base = 'https://developers.cjdropshipping.com/api2.0/v1';
const runtime = resolve('.agents/cj-inventory-sync-runtime');
const allowedWarehouseCountries = new Set(['CN', 'US']);

if (!apiKey) throw new Error('CJ_API_KEY is required');
if (!['dry-run', 'apply'].includes(mode)) throw new Error('Mode must be dry-run or apply');
mkdirSync(runtime, { recursive: true });
mkdirSync(dirname(syncStatePath), { recursive: true });

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
const numericId = (gid) => String(gid || '').split('/').pop();

function runShopify(query, variables, allowMutations = false, label = 'Shopify operation') {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const queryPath = join(runtime, `${stamp}.graphql`);
  const variablesPath = join(runtime, `${stamp}.json`);
  writeFileSync(queryPath, query, 'utf8');
  writeFileSync(variablesPath, JSON.stringify(variables), 'utf8');
  const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', shopifyScript,
    'store', 'execute', '--store', store, '--version', '2026-07', '--json',
    '--query-file', queryPath, '--variable-file', variablesPath];
  if (allowMutations) args.push('--allow-mutations');
  const result = spawnSync('powershell.exe', args, {
    cwd: process.cwd(), encoding: 'utf8', maxBuffer: 30 * 1024 * 1024,
  });
  const raw = `${result.stdout || ''}\n${result.stderr || ''}`.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (result.status !== 0 || start < 0 || end < start) throw new Error(`${label} failed: ${raw.slice(-1800)}`);
  const parsed = JSON.parse(raw.slice(start, end + 1));
  if (parsed.errors?.length) throw new Error(`${label} GraphQL errors: ${JSON.stringify(parsed.errors)}`);
  return parsed;
}

function getShopifyProducts() {
  const products = [];
  let after = null;
  do {
    const data = runShopify(`query InventoryCatalog($after:String,$query:String!){
      products(first:50,after:$after,query:$query,sortKey:ID){
        nodes{
          id title handle status tags
          variants(first:100){nodes{
            id sku inventoryItem{
              id tracked
              inventoryLevels(first:5){nodes{
                location{id}
                quantities(names:["available"]){name quantity}
              }}
            }
          }}
        }
        pageInfo{hasNextPage endCursor}
      }
    }`, { after, query: `tag:${batchTag}` }, false, 'inventory catalog query');
    products.push(...data.products.nodes);
    after = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
  } while (after);
  return products;
}

let accessToken = '';
let nextCjRequestAt = 0;
async function authenticate() {
  const response = await fetch(`${base}/authentication/getAccessToken`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ apiKey }),
  });
  const payload = await response.json();
  if (!response.ok || !payload.result || !payload.data?.accessToken) throw new Error(payload.message || 'CJ authentication failed');
  accessToken = payload.data.accessToken;
}

async function cjRequest(path, attempts = 4) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const wait = Math.max(0, nextCjRequestAt - Date.now());
    if (wait) await sleep(wait);
    nextCjRequestAt = Date.now() + 1050;
    const response = await fetch(`${base}${path}`, { headers: { 'CJ-Access-Token': accessToken } });
    let payload;
    try { payload = await response.json(); } catch { payload = { message: `HTTP ${response.status}` }; }
    if (response.ok && (payload.result === true || payload.success === true)) return payload.data;
    if (attempt === attempts) throw new Error(payload.message || `CJ request failed: ${path}`);
    await sleep(800 * attempt);
  }
  return null;
}

function availableQuantity(variantInventory) {
  return Math.max(0, Math.floor((variantInventory?.inventory || [])
    .filter((item) => allowedWarehouseCountries.has(String(item.countryCode || '').toUpperCase()))
    .reduce((sum, item) => sum + Math.max(0, Number(item.totalInventory) || 0), 0)));
}

async function prepareProduct(product, importRecord) {
  const detail = await cjRequest(`/product/query?pid=${encodeURIComponent(importRecord.pid)}`);
  const stock = await cjRequest(`/product/stock/getInventoryByPid?pid=${encodeURIComponent(importRecord.pid)}`);
  const vidBySku = new Map((detail?.variants || []).map((variant) => [String(variant.variantSku || '').toUpperCase(), String(variant.vid)]));
  const stockByVid = new Map((stock?.variantInventories || []).map((entry) => [String(entry.vid), availableQuantity(entry)]));
  const variants = [];
  const missing = [];
  for (const variant of product.variants.nodes) {
    const sku = String(variant.sku || '').trim().toUpperCase();
    const vid = vidBySku.get(sku);
    if (!sku || !vid || !stockByVid.has(vid)) {
      missing.push(sku || numericId(variant.id));
      continue;
    }
    const currentLevel = variant.inventoryItem.inventoryLevels.nodes.find((level) => level.location.id === locationId);
    variants.push({
      productId: product.id,
      productHandle: product.handle,
      variantId: variant.id,
      inventoryItemId: variant.inventoryItem.id,
      tracked: variant.inventoryItem.tracked,
      sku,
      cjVariantId: vid,
      currentQuantity: currentLevel?.quantities?.find((quantity) => quantity.name === 'available')?.quantity ?? 0,
      quantity: stockByVid.get(vid),
    });
  }
  if (missing.length) throw new Error(`No verified CJ inventory for ${missing.length} Shopify variant(s): ${missing.slice(0, 5).join(', ')}`);
  if (!variants.length) throw new Error('No Shopify variants could be mapped to CJ inventory');
  return variants;
}

function setTracked(items) {
  const pending = items.filter((item) => !item.tracked);
  for (let offset = 0; offset < pending.length; offset += 40) {
    const batch = pending.slice(offset, offset + 40);
    const definitions = batch.map((_, index) => `$id${index}:ID!`).join(',');
    const fields = batch.map((_, index) => `u${index}:inventoryItemUpdate(id:$id${index},input:{tracked:true}){inventoryItem{id tracked}userErrors{field message}}`).join('\n');
    const variables = Object.fromEntries(batch.map((item, index) => [`id${index}`, item.inventoryItemId]));
    const payload = runShopify(`mutation Track(${definitions}){${fields}}`, variables, true, 'track inventory items');
    const errors = batch.flatMap((_, index) => payload[`u${index}`]?.userErrors || []);
    if (errors.length) throw new Error(`Tracking inventory failed: ${JSON.stringify(errors.slice(0, 10))}`);
    process.stdout.write(`${JSON.stringify({ phase: 'track', processed: Math.min(offset + batch.length, pending.length), total: pending.length })}\n`);
  }
}

function setQuantities(items, runId) {
  for (let offset = 0; offset < items.length; offset += 200) {
    const batch = items.slice(offset, offset + 200);
    const input = {
      name: 'available',
      reason: 'correction',
      referenceDocumentUri: `cj://petpulse/inventory-sync/${runId}`,
      quantities: batch.map((item) => ({
        inventoryItemId: item.inventoryItemId,
        locationId,
        quantity: item.quantity,
        changeFromQuantity: item.currentQuantity,
      })),
    };
    const payload = runShopify(`mutation SetInventory($input:InventorySetQuantitiesInput!,$key:String!){
      inventorySetQuantities(input:$input) @idempotent(key:$key){
        inventoryAdjustmentGroup{createdAt reason referenceDocumentUri changes{name delta quantityAfterChange}}
        userErrors{code field message}
      }
    }`, { input, key: randomUUID() }, true, 'set inventory quantities');
    const errors = payload.inventorySetQuantities?.userErrors || [];
    if (errors.length) throw new Error(`Setting inventory failed: ${JSON.stringify(errors.slice(0, 10))}`);
    process.stdout.write(`${JSON.stringify({ phase: 'quantity', processed: Math.min(offset + batch.length, items.length), total: items.length })}\n`);
  }
}

async function main() {
  const runId = `${new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14)}-${randomUUID()}`;
  const importState = JSON.parse(readFileSync(importStatePath, 'utf8'));
  const importByProductId = new Map((importState.completed || []).map((item) => [numericId(item.productId), item]));
  const products = getShopifyProducts().slice(0, limit);
  if (!products.length) throw new Error(`No Shopify products found for tag ${batchTag}`);
  await authenticate();

  const syncState = { runId, mode, batchTag, locationId, startedAt: new Date().toISOString(), products: [], errors: [] };
  const allVariants = [];
  for (let index = 0; index < products.length; index += 1) {
    const product = products[index];
    const importRecord = importByProductId.get(numericId(product.id));
    if (!importRecord?.pid) {
      syncState.errors.push({ productId: product.id, title: product.title, error: 'Missing CJ import record or pid' });
    } else {
      try {
        const variants = await prepareProduct(product, importRecord);
        allVariants.push(...variants);
        syncState.products.push({
          productId: product.id,
          handle: product.handle,
          pid: importRecord.pid,
          variantCount: variants.length,
          availableVariantCount: variants.filter((item) => item.quantity > 0).length,
          totalQuantity: variants.reduce((sum, item) => sum + item.quantity, 0),
        });
      } catch (error) {
        syncState.errors.push({ productId: product.id, title: product.title, pid: importRecord.pid, error: String(error) });
      }
    }
    writeFileSync(syncStatePath, JSON.stringify(syncState, null, 2), 'utf8');
    process.stdout.write(`${JSON.stringify({ phase: 'prepare', processed: index + 1, total: products.length, variants: allVariants.length, errors: syncState.errors.length })}\n`);
  }

  if (syncState.errors.length) throw new Error(`Inventory preparation failed for ${syncState.errors.length} product(s); no Shopify inventory was changed`);
  if (mode === 'apply') {
    setTracked(allVariants);
    setQuantities(allVariants, runId);
  }
  syncState.completedAt = new Date().toISOString();
  syncState.variantCount = allVariants.length;
  syncState.availableVariantCount = allVariants.filter((item) => item.quantity > 0).length;
  syncState.totalQuantity = allVariants.reduce((sum, item) => sum + item.quantity, 0);
  syncState.applied = mode === 'apply';
  writeFileSync(syncStatePath, JSON.stringify(syncState, null, 2), 'utf8');
  process.stdout.write(`${JSON.stringify({ phase: 'complete', products: products.length, variants: allVariants.length, availableVariants: syncState.availableVariantCount, errors: 0, applied: syncState.applied })}\n`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : String(error));
  process.exitCode = 1;
});
