import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const store = 'j0qyeq-un.myshopify.com';
const batchTag = process.argv[2] || 'petpulse-cat-20260828';
const statePath = resolve(process.argv[3] || '.agents/cj-cat-500-import-state.json');
const shopifyScript = 'C:\\Users\\jhernandez\\AppData\\Roaming\\npm\\shopify.ps1';
const runtime = resolve('.agents/cat-batch-audit-runtime');
const categoryTags = ['bp-walk', 'bp-comfort', 'bp-toys', 'bp-grooming', 'bp-health', 'bp-travel', 'bp-feeding', 'bp-apparel', 'bp-waste'];
mkdirSync(runtime, { recursive: true });

function run(query, variables) {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const queryPath = join(runtime, `${stamp}.graphql`);
  const variablesPath = join(runtime, `${stamp}.json`);
  writeFileSync(queryPath, query, 'utf8');
  writeFileSync(variablesPath, JSON.stringify(variables), 'utf8');
  const result = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', shopifyScript,
    'store', 'execute', '--store', store, '--json', '--query-file', queryPath, '--variable-file', variablesPath],
  { encoding: 'utf8', maxBuffer: 30 * 1024 * 1024 });
  const raw = `${result.stdout || ''}\n${result.stderr || ''}`.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (result.status !== 0 || start < 0 || end < start) throw new Error(raw.slice(-1600));
  const parsed = JSON.parse(raw.slice(start, end + 1));
  if (parsed.errors?.length) throw new Error(JSON.stringify(parsed.errors));
  return parsed;
}

const products = [];
let after = null;
do {
  const data = run(`query Batch($after:String,$query:String!){
    products(first:250,after:$after,query:$query){
      nodes{id title handle status vendor tags variants(first:100){nodes{sku inventoryQuantity inventoryItem{tracked}}}}
      pageInfo{hasNextPage endCursor}
    }
  }`, { after, query: `tag:${batchTag}` });
  products.push(...data.products.nodes);
  after = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
} while (after);

const skuCounts = new Map();
for (const product of products) for (const variant of product.variants.nodes) {
  const sku = String(variant.sku || '').trim().toUpperCase();
  if (sku) skuCounts.set(sku, (skuCounts.get(sku) || 0) + 1);
}

const categories = Object.fromEntries(categoryTags.map((tag) => [tag, 0]));
const needCounts = {};
const violations = [];
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { completed: [] };
const stateByProductId = new Map((state.completed || []).map((item) => [String(item.productId || '').split('/').pop(), item]));
for (const product of products) {
  const productCategories = categoryTags.filter((tag) => product.tags.includes(tag));
  for (const tag of productCategories) categories[tag] += 1;
  const needs = product.tags.filter((tag) => /^need-s\d{2}$/.test(tag));
  for (const tag of needs) needCounts[tag] = (needCounts[tag] || 0) + 1;
  if (productCategories.length !== 1) violations.push({ id: product.id, type: 'category-count', value: productCategories });
  if (!product.tags.includes('species-cat')) violations.push({ id: product.id, type: 'missing-species-cat' });
  if (!product.tags.includes('needs-audited-v1')) violations.push({ id: product.id, type: 'missing-needs-audit' });
  if (product.status !== 'ACTIVE') violations.push({ id: product.id, type: 'status', value: product.status });

  const record = stateByProductId.get(String(product.id).split('/').pop());
  if (!record) {
    violations.push({ id: product.id, type: 'missing-import-audit-record' });
    continue;
  }
  if (record.needAudit?.evaluatedCount !== 50 || record.needAudit?.evaluations?.length !== 50) {
    violations.push({ id: product.id, type: 'incomplete-need-evaluation', value: record.needAudit?.evaluatedCount });
  }
  const expectedNeeds = (record.needAudit?.matches || []).map((id) => `need-${id}`).sort();
  const actualNeeds = [...needs].sort();
  if (JSON.stringify(expectedNeeds) !== JSON.stringify(actualNeeds)) {
    violations.push({ id: product.id, type: 'need-tag-mismatch', expected: expectedNeeds, actual: actualNeeds });
  }
  if (record.categoryTag !== productCategories[0]) {
    violations.push({ id: product.id, type: 'category-audit-mismatch', expected: record.categoryTag, actual: productCategories[0] });
  }
}

const duplicateVariantSkus = [...skuCounts.entries()].filter(([, count]) => count > 1);
const allVariants = products.flatMap((product) => product.variants.nodes.map((variant) => ({
  productId: product.id,
  title: product.title,
  ...variant,
})));
const untrackedVariants = allVariants.filter((variant) => !variant.inventoryItem?.tracked);
const zeroQuantityVariants = allVariants.filter((variant) => Number(variant.inventoryQuantity || 0) <= 0);
console.log(JSON.stringify({
  batchTag,
  productCount: products.length,
  active: products.filter((product) => product.status === 'ACTIVE').length,
  exactlyOneCategory: products.filter((product) => categoryTags.filter((tag) => product.tags.includes(tag)).length === 1).length,
  needsAudited: products.filter((product) => product.tags.includes('needs-audited-v1')).length,
  speciesCat: products.filter((product) => product.tags.includes('species-cat')).length,
  completeFiftyNeedAudits: products.filter((product) => {
    const record = stateByProductId.get(String(product.id).split('/').pop());
    return record?.needAudit?.evaluatedCount === 50 && record?.needAudit?.evaluations?.length === 50;
  }).length,
  tagsMatchNeedAudits: products.filter((product) => {
    const record = stateByProductId.get(String(product.id).split('/').pop());
    if (!record) return false;
    const expected = (record.needAudit?.matches || []).map((id) => `need-${id}`).sort();
    const actual = product.tags.filter((tag) => /^need-s\d{2}$/.test(tag)).sort();
    return JSON.stringify(expected) === JSON.stringify(actual);
  }).length,
  categories,
  productsWithNeedMatches: products.filter((product) => product.tags.some((tag) => /^need-s\d{2}$/.test(tag))).length,
  productsWithZeroNeedMatches: products.filter((product) => !product.tags.some((tag) => /^need-s\d{2}$/.test(tag))).length,
  needCounts,
  duplicateVariantSkus: duplicateVariantSkus.length,
  variantCount: allVariants.length,
  trackedVariants: allVariants.length - untrackedVariants.length,
  untrackedVariants: untrackedVariants.length,
  zeroQuantityVariants: zeroQuantityVariants.length,
  untrackedSamples: untrackedVariants.slice(0, 10).map(({ productId, title, sku }) => ({ productId, title, sku })),
  violations: violations.length,
  violationSamples: violations.slice(0, 10),
}, null, 2));
