import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const store = 'j0qyeq-un.myshopify.com';
const shopifyScript = 'C:\\Users\\jhernandez\\AppData\\Roaming\\npm\\shopify.ps1';
const outputPath = resolve(process.argv[2] || '.agents/product-category-audit.json');
const csvPath = outputPath.replace(/\.json$/i, '.csv');
const runtimePath = resolve('.agents/product-category-audit-runtime');
mkdirSync(runtimePath, { recursive: true });

const categories = {
  'collars-leads-harnesses': { title: 'Collars, Leads & Harnesses', tag: 'bp-walk' },
  'beds-comfort': { title: 'Beds & Comfort', tag: 'bp-comfort' },
  'bowls-feeding': { title: 'Bowls & Feeding', tag: 'bp-feeding' },
  'toys-play': { title: 'Toys & Play', tag: 'bp-toys' },
  'grooming-care': { title: 'Grooming & Care', tag: 'bp-grooming' },
  'health-wellness': { title: 'Health & Wellness', tag: 'bp-health' },
  'carriers-travel': { title: 'Carriers & Travel', tag: 'bp-travel' },
  'waste-cleanup': { title: 'Waste & Cleanup', tag: 'bp-waste' },
  'apparel-style': { title: 'Apparel & Style', tag: 'bp-apparel' },
};

const tagToHandle = Object.fromEntries(Object.entries(categories).map(([handle, data]) => [data.tag, handle]));
const typeToHandle = new Map([
  ['harnesses', 'collars-leads-harnesses'],
  ['leashes', 'collars-leads-harnesses'],
  ['collars', 'collars-leads-harnesses'],
  ['collar & tracker', 'collars-leads-harnesses'],
  ['beds & comfort', 'beds-comfort'],
  ['blankets', 'beds-comfort'],
  ['feeding', 'bowls-feeding'],
  ['toys & enrichment', 'toys-play'],
  ['toys & play', 'toys-play'],
  ['grooming & care', 'grooming-care'],
  ['health & wellness', 'health-wellness'],
  ['travel', 'carriers-travel'],
  ['waste & cleanup', 'waste-cleanup'],
  ['apparel & weather', 'apparel-style'],
  ['style & personalized', 'apparel-style'],
]);

function runShopify(query, variables = {}) {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const queryPath = join(runtimePath, `${stamp}.graphql`);
  const variablesPath = join(runtimePath, `${stamp}.json`);
  writeFileSync(queryPath, query, 'utf8');
  writeFileSync(variablesPath, JSON.stringify(variables), 'utf8');
  const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', shopifyScript,
    'store', 'execute', '--store', store, '--json', '--query-file', queryPath,
    '--variable-file', variablesPath];
  const result = spawnSync('powershell.exe', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const raw = `${result.stdout || ''}\n${result.stderr || ''}`.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (result.status !== 0 || start < 0 || end < start) throw new Error(raw.slice(-3000));
  const parsed = JSON.parse(raw.slice(start, end + 1));
  if (parsed.errors?.length) throw new Error(JSON.stringify(parsed.errors, null, 2));
  return parsed;
}

function titleInference(product) {
  const text = `${product.title} ${product.productType}`.toLowerCase();
  const scores = Object.fromEntries(Object.keys(categories).map((handle) => [handle, 0]));
  const add = (handle, score, pattern) => { if (pattern.test(text)) scores[handle] += score; };

  add('waste-cleanup', 5, /\b(poop|pooper|feces|stool|waste bag|dog waste|pee pad|training pad|dog diaper|cleanup bag|litter box|litter tray|litter mat|cat litter|litter scoop)\b/);
  add('health-wellness', 5, /\b(supplement|vitamin|probiotic|joint support|hip support|calming chew|dental chew|oral care|flea|tick|deworm|ear care|eye care|medicine|medication)\b/);
  add('carriers-travel', 5, /\b(carrier|stroller|booster seat|car seat|seat belt|seatbelt|car cover|travel bag|travel backpack|portable water bottle)\b/);
  add('apparel-style', 5, /\b(bandana|raincoat|rain coat|sweater|shirt|hoodie|jacket|costume|dress|skirt|boots|shoes|pajamas|apparel|clothes|clothing|scarf)\b/);
  add('grooming-care', 5, /\b(groom|brush|comb|clipper|nail grinder|nail file|shampoo|bath brush|deshedd|hair remover|paw cleaner|towel|toothbrush)\b/);
  add('bowls-feeding', 5, /\b(bowl|feeder|feeding|food mat|lick mat|water dispenser|water fountain|food dispenser|slow feed)\b/);
  add('toys-play', 5, /\b(toy|ball|puzzle|squeak|snuffle|frisbee|flying disc|tug toy|chew toy|play tunnel|catnip|teaser|wand toy|scratcher|scratching)\b/);
  add('beds-comfort', 5, /\b(bed|blanket|mattress|cushion|sofa|sleeping mat|cooling mat|warming mat|pet cot|dog cot|dog house|kennel mat|sleeping bag|hammock|cat cave|cat nest)\b/);
  add('collars-leads-harnesses', 5, /\b(harness|leash|lead rope|dog lead|collar|traction rope|walking rope|muzzle)\b/);

  // Context refinements for words that commonly collide across categories.
  if (/\b(car seat|seat belt|seatbelt)\b/.test(text)) scores['beds-comfort'] = Math.max(0, scores['beds-comfort'] - 3);
  if (/\b(lick mat|snuffle mat)\b/.test(text)) scores['beds-comfort'] = Math.max(0, scores['beds-comfort'] - 4);
  if (/\b(life jacket|cooling vest)\b/.test(text)) scores['apparel-style'] += 2;
  if (/\b(harness vest|tactical vest|service dog vest)\b/.test(text)) scores['collars-leads-harnesses'] += 3;
  if (/\b(collar bow|bow collar)\b/.test(text)) scores['collars-leads-harnesses'] += 2;

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  return { handle: ranked[0][1] > 0 ? ranked[0][0] : null, score: ranked[0][1], scores };
}

const products = [];
let after = null;
do {
  const query = `query Audit($after:String){products(first:250,after:$after,sortKey:ID){nodes{id title handle status productType vendor tags collections(first:20){nodes{id title handle}} variants(first:100){nodes{id sku inventoryItem{tracked}}}}pageInfo{hasNextPage endCursor}}}`;
  const page = runShopify(query, { after }).products;
  products.push(...page.nodes);
  after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
} while (after);

const rows = products.map((product) => {
  const primaryTags = product.tags.filter((tag) => tagToHandle[tag]);
  const tagHandles = [...new Set(primaryTags.map((tag) => tagToHandle[tag]))];
  const typeHandle = typeToHandle.get(String(product.productType || '').trim().toLowerCase()) || null;
  const inference = titleInference(product);
  const currentHandles = product.collections.nodes.map((collection) => collection.handle).filter((handle) => categories[handle]);
  const expectedHandle = tagHandles.length === 1 ? tagHandles[0] : (typeHandle || inference.handle);
  const confidenceConflict = Boolean(expectedHandle && inference.handle && expectedHandle !== inference.handle && inference.score >= 5);
  return {
    id: product.id,
    title: product.title,
    handle: product.handle,
    status: product.status,
    productType: product.productType,
    vendor: product.vendor,
    tags: product.tags,
    primaryTags,
    expectedHandle,
    inferredHandle: inference.handle,
    inferredScore: inference.score,
    currentHandles,
    missingCategory: currentHandles.length === 0,
    multipleCategories: currentHandles.length > 1,
    missingExpected: Boolean(expectedHandle && !currentHandles.includes(expectedHandle)),
    wrongCategories: expectedHandle ? currentHandles.filter((handle) => handle !== expectedHandle) : currentHandles,
    confidenceConflict,
    unclassified: !expectedHandle,
    variants: product.variants.nodes.length,
    trackedVariants: product.variants.nodes.filter((variant) => variant.inventoryItem?.tracked).length,
  };
});

const countBy = (selector) => rows.reduce((counts, row) => {
  const key = selector(row) || 'unclassified';
  counts[key] = (counts[key] || 0) + 1;
  return counts;
}, {});

const report = {
  generatedAt: new Date().toISOString(),
  totalProducts: rows.length,
  activeProducts: rows.filter((row) => row.status === 'ACTIVE').length,
  cjReadyProducts: rows.filter((row) => row.tags.includes('cj-ready')).length,
  categoryCounts: countBy((row) => row.expectedHandle),
  currentMembershipCounts: Object.fromEntries(Object.keys(categories).map((handle) => [handle, rows.filter((row) => row.currentHandles.includes(handle)).length])),
  issueCounts: {
    missingCategory: rows.filter((row) => row.missingCategory).length,
    multipleCategories: rows.filter((row) => row.multipleCategories).length,
    missingExpected: rows.filter((row) => row.missingExpected).length,
    wrongCategories: rows.filter((row) => row.wrongCategories.length).length,
    confidenceConflict: rows.filter((row) => row.confidenceConflict).length,
    unclassified: rows.filter((row) => row.unclassified).length,
  },
  issues: rows.filter((row) => row.missingCategory || row.multipleCategories || row.missingExpected || row.wrongCategories.length || row.confidenceConflict || row.unclassified),
  products: rows,
};

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
const csvColumns = [
  'id', 'title', 'handle', 'status', 'productType', 'vendor', 'expectedHandle',
  'inferredHandle', 'currentHandles', 'primaryTags', 'missingCategory',
  'multipleCategories', 'missingExpected', 'wrongCategories',
  'confidenceConflict', 'unclassified', 'variants', 'trackedVariants',
];
const csvCell = (value) => {
  const normalized = Array.isArray(value) ? value.join('|') : String(value ?? '');
  return `"${normalized.replaceAll('"', '""')}"`;
};
const csv = [csvColumns.join(','), ...rows.map((row) => csvColumns.map((column) => csvCell(row[column])).join(','))].join('\n');
writeFileSync(csvPath, `${csv}\n`, 'utf8');
console.log(JSON.stringify({
  outputPath,
  csvPath,
  totalProducts: report.totalProducts,
  activeProducts: report.activeProducts,
  cjReadyProducts: report.cjReadyProducts,
  categoryCounts: report.categoryCounts,
  currentMembershipCounts: report.currentMembershipCounts,
  issueCounts: report.issueCounts,
}, null, 2));
