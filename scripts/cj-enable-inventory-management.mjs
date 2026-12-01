import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const apiKey = process.env.CJ_API_KEY;
if (!apiKey) throw new Error('CJ_API_KEY is required');

const statePath = resolve(process.argv[2] || '.agents/cj-cat-500-import-state.json');
const outputPath = resolve(process.argv[3] || '.agents/cj-cat-500-fulfillment-state.json');
const shopId = '2608072135503536900';
const locationId = '85251096744';
const deliveryProfileId = '105470525608';
const deliveryProfileName = 'General profile';
const publicBase = 'https://developers.cjdropshipping.com/api2.0/v1';
const privateBase = 'https://api.cjdropshipping.com/cj-platform-web';
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

const importState = JSON.parse(readFileSync(statePath, 'utf8'));
const sourceProducts = importState.completed || (importState.products || [])
  .filter((item) => item.tags?.includes('cj-ready') && item.trackedVariants < item.variants)
  .map((item) => ({
    connected: true,
    productId: item.id,
    sku: item.tags?.find((tag) => tag.startsWith('cj-spu-'))?.slice(7) || '',
  }));
const products = [...new Map(sourceProducts
  .filter((item) => item.connected && item.productId)
  .map((item) => [String(item.productId).split('/').at(-1), item])).entries()];
if (!products.length) throw new Error('No connected Shopify products found in import state');

const authResponse = await fetch(`${publicBase}/authentication/getAccessToken`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ apiKey }),
});
const auth = await authResponse.json();
if (!authResponse.ok || !auth.result) throw new Error(auth.message || `CJ auth failed: ${authResponse.status}`);
const headers = {
  'content-type': 'application/json',
  'CJ-Access-Token': auth.data.accessToken,
  token: auth.data.accessToken,
};

async function cjRequest(path, data) {
  const response = await fetch(`${privateBase}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || `CJ request failed: ${response.status} ${path}`);
  }
  return payload;
}

async function progress() {
  try {
    return (await cjRequest('/platform/product/fulfillment/settingAsyncProgress', { shopId })).data;
  } catch (error) {
    if (String(error).includes('No products are currently being synchronized')) return null;
    throw error;
  }
}

async function waitForCurrentJob() {
  let current = await progress();
  while (current && !current.finished) {
    process.stdout.write(`${JSON.stringify({ phase: 'waiting-existing-job', ...current })}\n`);
    await sleep(10_000);
    current = await progress();
  }
  return current;
}

async function auditProductSettings() {
  let audited = 0;
  let enabled = 0;
  const failures = [];
  for (let offset = 0; offset < products.length; offset += 10) {
    const chunk = products.slice(offset, offset + 10);
    const results = await Promise.all(chunk.map(async ([platformProductId, item]) => {
      try {
        const setting = (await cjRequest('/platform/product/fulfillment/querySetting', {
          shopId,
          platformProductId,
        })).data;
        const variants = setting?.variants || [];
        return {
          platformProductId,
          sku: item.sku,
          enabled: variants.length > 0 && variants.every((variant) => variant.openCjInventory === true),
          variantCount: variants.length,
        };
      } catch (error) {
        return { platformProductId, sku: item.sku, enabled: false, error: String(error) };
      }
    }));
    audited += results.length;
    enabled += results.filter((item) => item.enabled).length;
    failures.push(...results.filter((item) => !item.enabled));
    process.stdout.write(`${JSON.stringify({ phase: 'audit', audited, enabled, total: products.length })}\n`);
    if (offset + 10 < products.length) await sleep(1_100);
  }
  return { audited, enabled, failures };
}

await waitForCurrentJob();

const platformProductIds = products.map(([id]) => id);
const submittedAt = new Date().toISOString();
const submit = await cjRequest('/platform/product/fulfillment/settingAsync', {
  shopId,
  platformProductIds,
  setting: {
    openCjInventory: true,
    locationIds: [locationId],
    deliveryProfileId,
    deliveryProfileName,
  },
});
process.stdout.write(`${JSON.stringify({ phase: 'submitted', productCount: platformProductIds.length, code: submit.code })}\n`);

let current = await progress();
for (let attempt = 0; !current && attempt < 12; attempt += 1) {
  process.stdout.write(`${JSON.stringify({ phase: 'waiting-for-job', attempt: attempt + 1 })}\n`);
  await sleep(5_000);
  current = await progress();
}
if (!current) throw new Error('CJ accepted the request but did not start an inventory synchronization job');
while (!current?.finished) {
  process.stdout.write(`${JSON.stringify({ phase: 'progress', ...current })}\n`);
  writeFileSync(outputPath, JSON.stringify({
    shopId,
    productCount: platformProductIds.length,
    submittedAt,
    progress: current,
    complete: false,
  }, null, 2));
  await sleep(10_000);
  current = await progress();
}

const audit = await auditProductSettings();
const result = {
  shopId,
  productCount: platformProductIds.length,
  submittedAt,
  completedAt: new Date().toISOString(),
  progress: current,
  audit: {
    audited: audit.audited,
    enabled: audit.enabled,
    failed: audit.failures.length,
    failureSamples: audit.failures.slice(0, 20),
  },
  complete: audit.enabled === platformProductIds.length,
};
writeFileSync(outputPath, JSON.stringify(result, null, 2));
process.stdout.write(`${JSON.stringify({ phase: 'complete', ...result.audit, complete: result.complete })}\n`);
if (!result.complete) process.exitCode = 1;
