import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const mode = process.argv[2] || 'dry-run';
const planPath = resolve(process.argv[3] || '.agents/product-category-plan.json');
const statePath = resolve('.agents/product-category-apply-state.json');
const runtimePath = resolve('.agents/product-category-apply-runtime');
const store = 'j0qyeq-un.myshopify.com';
const apiVersion = '2025-10';
const shopifyScript = 'C:\\Users\\jhernandez\\AppData\\Roaming\\npm\\shopify.ps1';

const categories = {
  'collars-leads-harnesses': { id: 'gid://shopify/Collection/348804972712', title: 'Collars, Leads & Harnesses', tag: 'bp-walk', smart: true },
  'beds-comfort': { id: 'gid://shopify/Collection/348805005480', title: 'Beds & Comfort', tag: 'bp-comfort', smart: true },
  'bowls-feeding': { id: 'gid://shopify/Collection/348804939944', title: 'Bowls & Feeding', tag: 'bp-feeding', smart: true },
  'toys-play': { id: 'gid://shopify/Collection/348805071016', title: 'Toys & Play', tag: 'bp-toys', smart: true },
  'grooming-care': { id: 'gid://shopify/Collection/348805038248', title: 'Grooming & Care', tag: 'bp-grooming', smart: true },
  'health-wellness': { id: 'gid://shopify/Collection/348813754536', title: 'Health & Wellness', tag: 'bp-health', smart: false },
  'carriers-travel': { id: 'gid://shopify/Collection/348804907176', title: 'Carriers & Travel', tag: 'bp-travel', smart: true },
  'waste-cleanup': { id: 'gid://shopify/Collection/348805103784', title: 'Waste & Cleanup', tag: 'bp-waste', smart: true },
  'apparel-style': { id: 'gid://shopify/Collection/349735551144', title: 'Apparel & Style', tag: 'bp-apparel', smart: false },
};

const plan = JSON.parse(readFileSync(planPath, 'utf8'));
const categoryTags = Object.values(categories).map((category) => category.tag);
const manualHandles = Object.entries(categories).filter(([, category]) => !category.smart).map(([handle]) => handle);

mkdirSync(runtimePath, { recursive: true });
mkdirSync(dirname(statePath), { recursive: true });

function runShopify(query, variables = {}, allowMutations = false, label = 'operation') {
  let lastError = '';
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const queryPath = join(runtimePath, `${stamp}.graphql`);
    const variablesPath = join(runtimePath, `${stamp}.json`);
    writeFileSync(queryPath, query, 'utf8');
    writeFileSync(variablesPath, JSON.stringify(variables), 'utf8');
    const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', shopifyScript,
      'store', 'execute', '--store', store, '--version', apiVersion, '--json',
      '--query-file', queryPath, '--variable-file', variablesPath];
    if (allowMutations) args.push('--allow-mutations');
    const result = spawnSync('powershell.exe', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const raw = `${result.stdout || ''}\n${result.stderr || ''}`.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (result.status === 0 && start >= 0 && end >= start) {
      const parsed = JSON.parse(raw.slice(start, end + 1));
      if (parsed.errors?.length) throw new Error(`${label} GraphQL errors: ${JSON.stringify(parsed.errors)}`);
      return parsed;
    }
    lastError = raw.slice(-3500);
    if (!/ETIMEDOUT|ECONNRESET|socket hang up|fetch failed/i.test(raw) || attempt === 3) break;
    console.log(`Retrying ${label} after transient Shopify API error (${attempt}/3)`);
  }
  throw new Error(`${label} failed: ${lastError}`);
}

function validatePlan() {
  if (plan.totalProducts !== 627 || plan.rows.length !== 627) throw new Error(`Expected 627 planned products, found ${plan.rows.length}`);
  const ids = new Set(plan.rows.map((row) => row.id));
  if (ids.size !== plan.rows.length) throw new Error('Duplicate product IDs found in category plan');
  const invalid = plan.rows.filter((row) => !categories[row.categoryHandle] || categories[row.categoryHandle].tag !== row.categoryTag);
  if (invalid.length) throw new Error(`Invalid category assignments: ${JSON.stringify(invalid.slice(0, 5))}`);
}

function verifyCollections() {
  const query = `query { collections(first:100) { nodes { id title handle ruleSet { appliedDisjunctively rules { column relation condition } } } } }`;
  const nodes = runShopify(query, {}, false, 'collection verification').collections.nodes;
  for (const [handle, expected] of Object.entries(categories)) {
    const actual = nodes.find((collection) => collection.handle === handle);
    if (!actual || actual.id !== expected.id || actual.title !== expected.title) {
      throw new Error(`Collection mismatch for ${handle}: ${JSON.stringify(actual)}`);
    }
    if (expected.smart !== Boolean(actual.ruleSet)) {
      throw new Error(`Collection type mismatch for ${handle}: expected smart=${expected.smart}`);
    }
  }
  return nodes;
}

function productInput(row) {
  const category = categories[row.categoryHandle];
  const tags = [...new Set([...(row.oldTags || []).filter((tag) => !categoryTags.includes(tag)), category.tag])];
  const collectionsToJoin = [];
  const collectionsToLeave = [];
  for (const handle of manualHandles) {
    const collection = categories[handle];
    const currentlyIn = row.oldCollections.includes(handle);
    const shouldBeIn = row.categoryHandle === handle;
    if (shouldBeIn && !currentlyIn) collectionsToJoin.push(collection.id);
    if (!shouldBeIn && currentlyIn) collectionsToLeave.push(collection.id);
  }
  const input = { id: row.id, tags, productType: category.title };
  if (collectionsToJoin.length) input.collectionsToJoin = collectionsToJoin;
  if (collectionsToLeave.length) input.collectionsToLeave = collectionsToLeave;
  return input;
}

function updateProducts(rows) {
  const batchSize = 15;
  let completed = 0;
  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const batch = rows.slice(offset, offset + batchSize);
    const definitions = batch.map((_, index) => `$p${index}:ProductUpdateInput!`).join(',');
    const fields = batch.map((_, index) => `p${index}:productUpdate(product:$p${index}){product{id productType tags}userErrors{field message}}`).join('\n');
    const variables = Object.fromEntries(batch.map((row, index) => [`p${index}`, productInput(row)]));
    const data = runShopify(`mutation UpdateProducts(${definitions}){${fields}}`, variables, true, `product batch ${offset / batchSize + 1}`);
    const errors = Object.entries(data).flatMap(([key, result]) => (result.userErrors || []).map((error) => ({ key, ...error })));
    if (errors.length) throw new Error(`Product update errors: ${JSON.stringify(errors)}`);
    completed += batch.length;
    writeFileSync(statePath, `${JSON.stringify({ mode, completedProducts: completed, totalProducts: rows.length, updatedAt: new Date().toISOString() }, null, 2)}\n`, 'utf8');
    console.log(`Updated products ${completed}/${rows.length}`);
  }
}

function updateSmartCollections() {
  for (const [handle, category] of Object.entries(categories).filter(([, value]) => value.smart)) {
    const input = {
      id: category.id,
      ruleSet: {
        appliedDisjunctively: false,
        rules: [{ column: 'TAG', relation: 'EQUALS', condition: category.tag }],
      },
    };
    const mutation = `mutation UpdateCollection($input:CollectionInput!){collectionUpdate(input:$input){collection{id title handle ruleSet{appliedDisjunctively rules{column relation condition}}}userErrors{field message}}}`;
    const result = runShopify(mutation, { input }, true, `collection ${handle}`).collectionUpdate;
    if (result.userErrors?.length) throw new Error(`Collection ${handle} errors: ${JSON.stringify(result.userErrors)}`);
    console.log(`Updated collection rule: ${handle} -> ${category.tag}`);
  }
}

validatePlan();
const collections = verifyCollections();
const preview = {
  mode,
  products: plan.rows.length,
  categoryCounts: plan.categoryCounts,
  tagChanges: plan.tagChanges,
  typeChanges: plan.typeChanges,
  collectionChanges: plan.collectionChanges,
  smartCollections: Object.values(categories).filter((category) => category.smart).length,
  manualCollections: Object.values(categories).filter((category) => !category.smart).length,
  verifiedCollections: collections.filter((collection) => categories[collection.handle]).map((collection) => ({ id: collection.id, title: collection.title, handle: collection.handle })),
};

if (mode !== 'apply') {
  console.log(JSON.stringify(preview, null, 2));
  process.exit(0);
}

updateProducts(plan.rows);
updateSmartCollections();
writeFileSync(statePath, `${JSON.stringify({ ...preview, completedProducts: plan.rows.length, completedAt: new Date().toISOString() }, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ status: 'complete', ...preview }, null, 2));
