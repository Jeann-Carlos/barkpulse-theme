import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { auditNeeds, needTags, NEED_RULES } from './petpulse-needs.mjs';
import { classifyProductCategory } from './petpulse-product-category.mjs';

const apiKey = process.env.CJ_API_KEY;
const target = Math.max(1, Number.parseInt(process.argv[2] || '1', 10));
const mode = process.argv[3] || 'run';
const statePath = resolve(process.argv[4] || '.agents/cj-direct-import-state.json');
const species = String(process.argv[5] || 'all').toLowerCase();
const batchTag = process.env.PETPULSE_BATCH_TAG
  || (species === 'cat' ? 'petpulse-cat-20260828' : species === 'bird' ? 'petpulse-bird-20260909' : 'petpulse-import');
const store = 'j0qyeq-un.myshopify.com';
const cjShopId = '2608072135503536900';
const onlineStorePublicationId = 'gid://shopify/Publication/207307735208';
const shopifyScript = 'C:\\Users\\jhernandez\\AppData\\Roaming\\npm\\shopify.ps1';
const base = 'https://developers.cjdropshipping.com/api2.0/v1';
const workDir = resolve('.agents/cj-direct-import-runtime');
const qualificationPolicy = species === 'bird' ? 'bird-us-fast-route-strict-scope-v5' : 'default-v1';

if (!apiKey) throw new Error('CJ_API_KEY is required');
mkdirSync(dirname(statePath), { recursive: true });
mkdirSync(workDir, { recursive: true });

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
const stripHtml = (value) => clean(String(value ?? '')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' '));
const slug = (value) => clean(value).toLowerCase().replace(/&amp;/g, 'and')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 150);
const titleKey = (value) => slug(value)
  .replace(/\b(new|hot|sale|202[0-9]|pet|pets|supplies|product|products|accessories)\b/g, '')
  .replace(/-+/g, '-').replace(/^-|-$/g, '');
const money = (value) => Number.parseFloat(String(value ?? '').match(/[\d.]+/)?.[0] || '0');
const numericId = (gid) => String(gid ?? '').split('/').at(-1);
const psychologicalPrice = (amount) => Math.max(5.99, Math.ceil(Math.max(0, amount)) - 0.01).toFixed(2);
const escapeHtml = (value) => String(value ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const storefrontTitle = (value) => {
  let title = clean(value)
    .replace(/\b(?:new|hot|popular|fashion|supplies|products?)\b/gi, ' ')
    .replace(/\b(?:for pets?|for dogs?|for cats? and dogs?|for dogs? and cats?)\b/gi, ' ')
    .replace(/\b(dog|pet)(?:\s+\1)+\b/gi, '$1')
    .replace(/\s*[,|/]\s*/g, ' ')
    .replace(/\s+/g, ' ').trim();
  if (title.length > 92) title = `${title.slice(0, 92).replace(/\s+\S*$/, '')}`;
  title = title.replace(/\b(and|for|with|of|the|a|an|to)\s*$/i, '').trim();
  return title.split(' ').map((word, index) => {
    if (index && /^(and|for|with|of|the|a|an|to|in|on)$/.test(word.toLowerCase())) return word.toLowerCase();
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }).join(' ');
};

const tagsByCollection = {
  'Walk & Explore — Harnesses': 'bp-walk',
  'Walk & Explore — Leashes': 'bp-walk',
  'Walk & Explore — Collars': 'bp-walk',
  'Beds & Comfort': 'bp-comfort',
  'Beds & Comfort — Blankets': 'bp-comfort',
  'Toys & Enrichment': 'bp-toys',
  'Grooming & Care': 'bp-grooming',
  'Health & Wellness': 'bp-health',
  Travel: 'bp-travel',
  Feeding: 'bp-feeding',
  'Apparel & Weather': 'bp-apparel',
  'Waste & Cleanup': 'bp-waste',
  'Style & Personalized': 'bp-apparel',
  'Bird Cages & Habitats': 'bird-habitat',
  'Bird Perches & Stands': 'bird-perches',
  'Bird Toys & Enrichment': 'bird-toys',
  'Bird Feeding & Watering': 'bird-feeding',
  'Bird Grooming & Care': 'bird-care',
  'Bird Travel & Handling': 'bird-travel',
  'Bird Nesting & Comfort': 'bird-nesting',
  'Bird Accessories': 'bird-accessories',
};

const terms = [
  'dog harness', 'no pull dog harness', 'tactical dog harness', 'puppy harness',
  'dog leash', 'reflective dog leash', 'rope dog leash', 'hands free dog leash',
  'retractable dog leash', 'dog collar', 'reflective dog collar', 'airtag dog collar',
  'leather dog collar', 'dog bed', 'orthopedic dog bed', 'calming dog bed', 'dog sleeping mat',
  'dog crate mat', 'cooling dog mat', 'dog blanket', 'dog cave bed', 'dog sofa bed',
  'dog chew toy', 'interactive dog toy', 'dog puzzle toy', 'dog ball toy', 'dog rope toy',
  'squeaky dog toy', 'dog snuffle mat', 'dog treat toy', 'dog frisbee', 'dog enrichment toy',
  'dog grooming brush', 'dog comb', 'dog deshedding tool', 'dog nail clipper',
  'dog bath brush', 'dog toothbrush', 'dog grooming glove', 'dog hair remover',
  'dog carrier', 'dog backpack carrier', 'dog car seat cover', 'dog seat belt',
  'dog booster seat', 'portable dog bowl', 'dog travel bottle', 'dog travel bag',
  'slow feeder dog bowl', 'dog water bowl', 'elevated dog bowl', 'automatic dog feeder',
  'dog lick mat', 'dog food mat', 'dog raincoat', 'dog jacket', 'dog sweater',
  'dog shirt', 'dog life jacket', 'dog boots', 'dog bandana', 'dog cooling vest',
  'dog poop bag', 'dog waste bag dispenser', 'dog pooper scooper', 'dog cleanup bag',
  'dog paw cleaner', 'dog towel', 'dog training pouch', 'dog treat pouch',
  'cat bed', 'cat cave bed', 'cat hammock', 'cat toy', 'catnip toy',
  'cat teaser wand', 'cat tunnel', 'cat grooming brush', 'cat nail clipper',
  'cat carrier', 'cat backpack carrier', 'cat harness', 'cat leash', 'cat collar',
  'cat bowl', 'cat slow feeder', 'cat water fountain', 'cat food mat',
  'cat litter mat', 'cat litter scoop', 'cat bandana', 'cat sweater',
  'cat scratching post', 'cat scratching pad', 'cat scratching board', 'cat scratcher',
  'cat exercise wheel', 'cat climbing toy', 'cat wall hammock', 'cat window hammock',
  'cat interactive ball', 'cat automatic toy', 'cat electronic toy', 'cat laser toy',
  'cat feather toy', 'cat plush toy', 'cat chew toy', 'kitten teething toy',
  'cat puzzle feeder', 'cat lick mat', 'cat elevated bowl', 'cat automatic feeder',
  'cat travel bowl', 'cat food storage', 'cat waterproof feeding mat', 'cat double bowl',
  'cat calming bed', 'cat washable bed', 'cat orthopedic bed', 'cat cooling mat',
  'cat travel bed', 'cat carrier mat', 'cat blanket', 'cat heating pad',
  'cat deshedding brush', 'cat slicker brush', 'cat grooming glove', 'cat bath brush',
  'cat toothbrush', 'cat dental brush', 'cat ear cleaner', 'cat face comb',
  'cat nail grinder', 'cat claw clipper', 'cat hair remover', 'cat lint roller',
  'cat travel carrier', 'cat airline carrier', 'cat car carrier', 'cat stroller',
  'cat escape proof harness', 'reflective cat harness', 'cat walking vest', 'cat airtag collar',
  'cat raincoat', 'cat winter coat', 'cat costume', 'cat dress',
  'cat litter box', 'cat litter tray', 'cat waste bag', 'cat diaper',
];

const birdTerms = [
  'bird cage', 'parrot cage', 'parakeet cage', 'cockatiel cage', 'canary cage',
  'bird aviary', 'bird cage cover', 'bird cage liner', 'bird cage mat', 'bird cage stand',
  'bird perch', 'natural wood bird perch', 'parrot perch', 'bird platform perch', 'bird swing perch',
  'bird playground', 'bird play stand', 'parrot play stand', 'bird ladder', 'bird climbing rope',
  'bird toy', 'parrot toy', 'parakeet toy', 'cockatiel toy', 'bird chew toy',
  'bird foraging toy', 'bird puzzle toy', 'bird bell toy', 'bird swing', 'bird hanging toy',
  'bird feeder', 'bird food bowl', 'bird water feeder', 'bird cage bowl', 'parrot feeder',
  'bird bath', 'bird bathing bowl', 'bird water dispenser', 'bird seed catcher', 'bird feeding station',
  'bird carrier', 'bird travel cage', 'parrot carrier', 'bird transport bag', 'bird harness',
  'bird nail perch', 'bird grooming perch', 'bird shower perch', 'bird misting bottle', 'bird beak grinding perch',
  'bird nest', 'bird nesting box', 'parakeet nest', 'bird hammock', 'bird sleeping tent',
  'bird cage accessories', 'bird toy holder', 'bird training clicker', 'bird identification band', 'bird protective collar',
];

const birdCategoryCollections = {
  '2410110343481625100': 'Bird Feeding & Watering',
  '2410110344031621500': 'Bird Cages & Habitats',
  '2410110344161629700': 'Bird Perches & Stands',
  '2410110344291609800': 'Bird Toys & Enrichment',
  '2410110344421608600': 'Bird Travel & Handling',
  '2410110344551611100': 'Bird Accessories',
};
const birdCategoryIds = Object.keys(birdCategoryCollections);

// CJ's current Pet Supplies leaf categories. Unsafe/off-scope branches such as
// barking control, muzzles, snacks, and bird/fish products are intentionally
// omitted. Dog- and cat-focused branches are in scope.
const petCategoryIds = [
  '2410110342321607200',
  '2410110339311602900', '2410110339451623300', '2410110340031614900',
  '2410110340161623400', '2410110340291603400', '2410110340411608400',
  '2410110340531618900', '2410110341061612000', '2410110341331606800',
  '2410110341451628800', '2410110342571606700', '2410110343091603200',
  '2410110343211625200', '2410110343361612300', '2410110348131619300',
  '2410110348271614500', '2410110348401611500', '2410110348531624100',
  '2410110349061619800', '2410110349201623700', '2410110349341618600',
  '2410110349471606300', '2410110350021615300', '2410110350161600700',
  '2410110350311612500', '2410110350451606900', '2410110350591620800',
  '2410110351121613900', '2410110351401621300', '2410110351521627800',
  '2410110352051607900', '2410110352191611200', '2410110352331629800',
  '2410110352471611400', '2410110352591600400', '2410110353301600600',
  '2410110354301620700', '2410110354491625800', '2410110355021623200',
  '2410110355151622300', '2410110355321622400', '2410110356301618100',
  '2410110356441603600', '2410110356561607500', '2410110357091627600',
  '2410110357221629500', '2410110357391611900', '2410110357511615700',
  '2410110358051626100', '2410110358191601900',
];

const reject = /(anti[- ]?bark|shock|electric collar|e-collar|ultrasonic|medicine|medication|supplement|vitamin|muzzle|choke|prong|spike collar|slave|bullfight|training shock|training collar|collar receiver|bark stopper|stun|remote training|alcohol|tequila|grooming table|positioning collar|for men|adult|human|wall art|wall sticker|yard sign|poop sign|anti[- ]?mosquito|insect repellent|flea collar|tick collar|children|newborn|baby toy|baby carrier|stuffed.*pillow|plush toy|cloth doll|carpet|power scrubber|drill brush|swimming pool|fake cigarette|ashtray|weapon|gun|knife|chastity|abstinence|sex toy|jewell?ery|necklace|earrings?|bracelet|brooch|hairpin|hair tie|sandals|slippers|women'?s|men'?s|sweater|knitwear|skirt|candle holder|night lamp|floor lamp|chandelier|lantern|phone holder|ceramic tray|chopstick|garden decoration|garden decor|ornament|figurine|statue|simulation feather bird|artificial bird|cat toy|dog toy|cat teaser|dog training clicker|bath towel|shower curtain|building block bouquet|semi-mechanical|stew.*bird'?s nest|reflective jacket|futon cushion|rattan chair|hanging chair|change cushion round hanging basket|bird shaped animal wooden puzzle|remote control bird toy|electric pigeon simulation|toy parrot for kids|simulation electric parrot|parrot doll toy)/i;
const petSignal = /\b(dogs?|pets?|puppy|puppies|canine|cats?|kittens?|feline)\b/i;
const catSignal = /\b(cats?|kittens?|feline)\b/i;
const dogOnlySignal = /\b(dogs?|puppy|puppies|canine)\b/i;
const birdSignal = /\b(birds?|parrots?|parakeets?|budgies?|cockatiels?|canaries|finches|macaws?|cockatoos?|lovebirds?|avian|pigeons?|doves?)\b/i;

function speciesEligible(text) {
  const value = clean(text);
  if (species === 'bird') return birdSignal.test(value);
  if (species !== 'cat') return petSignal.test(value);
  if (!catSignal.test(value)) return false;
  // Mixed dog/cat products are allowed only when the supplier explicitly says cats.
  // A dog-only signal never substitutes for cat evidence.
  return catSignal.test(value) || !dogOnlySignal.test(value);
}

const classify = (name, description = '') => classifyProductCategory(name, { species, description });

function readState() {
  try { return JSON.parse(readFileSync(statePath, 'utf8')); } catch { return { version: 1, completed: [], failed: [], selected: [] }; }
}
function saveState(state) {
  state.updatedAt = new Date().toISOString();
  writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}

function runShopify(query, variables = {}, allowMutations = false, label = 'operation') {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const queryPath = join(workDir, `${stamp}.graphql`);
  const variablesPath = join(workDir, `${stamp}.json`);
  writeFileSync(queryPath, query, 'utf8');
  writeFileSync(variablesPath, JSON.stringify(variables), 'utf8');
  const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', shopifyScript,
    'store', 'execute', '--store', store, '--json', '--query-file', queryPath,
    '--variable-file', variablesPath];
  if (allowMutations) args.push('--allow-mutations');
  const result = spawnSync('powershell.exe', args, { cwd: process.cwd(), encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  const raw = `${result.stdout || ''}\n${result.stderr || ''}`.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');
  const start = raw.indexOf('{');
  if (result.status !== 0 || start < 0) throw new Error(`${label} failed: ${raw.slice(-1200)}`);
  const end = raw.lastIndexOf('}');
  if (end < start) throw new Error(`${label} returned incomplete JSON: ${raw.slice(-1200)}`);
  const parsed = JSON.parse(raw.slice(start, end + 1));
  if (parsed.errors?.length) throw new Error(`${label} GraphQL errors: ${JSON.stringify(parsed.errors)}`);
  return parsed;
}

async function getCurrentCatalog() {
  const titles = new Set();
  const baseSkus = new Set();
  const byBaseSku = new Map();
  let after = null;
  let productCount = 0;
  do {
    const query = `query Catalog($after:String){products(first:250,after:$after){nodes{id title handle status tags variants(first:100){nodes{id sku title}}}pageInfo{hasNextPage endCursor}}}`;
    const data = runShopify(query, { after }, false, 'catalog query');
    for (const product of data.products.nodes) {
      productCount += 1;
      titles.add(titleKey(product.title));
      for (const tag of product.tags || []) {
        const match = String(tag).match(/^cj-spu-(.+)$/i);
        if (match) {
          const baseSku = match[1].toUpperCase();
          baseSkus.add(baseSku);
          byBaseSku.set(baseSku, product);
        }
      }
      for (const variant of product.variants.nodes || []) {
        const match = String(variant.sku || '').match(/^(CJ[A-Z0-9]+?)(?:[-_ ]|\d{2}[A-Z]{2}|$)/i);
        if (match) baseSkus.add(match[1].toUpperCase());
      }
    }
    after = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
  } while (after);
  return { titles, baseSkus, byBaseSku, productCount };
}

let accessToken = '';
let cjGate = Promise.resolve();
let cjNextRequestAt = 0;
let cjLastPointsNoticeAt = 0;
function waitForCjRateLimit() {
  const scheduled = cjGate.then(async () => {
    const wait = Math.max(0, cjNextRequestAt - Date.now());
    if (wait) await sleep(wait);
    cjNextRequestAt = Date.now() + 1050;
  });
  cjGate = scheduled.catch(() => {});
  return scheduled;
}
async function authenticate() {
  const response = await fetch(`${base}/authentication/getAccessToken`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ apiKey }),
  });
  const payload = await response.json();
  if (!payload.result || !payload.data?.accessToken) throw new Error(payload.message || 'CJ authentication failed');
  accessToken = payload.data.accessToken;
}

async function cjRequest(path, options = {}, attempts = 4) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    await waitForCjRateLimit();
    let response;
    try {
      response = await fetch(`${base}${path}`, {
        ...options,
        signal: options.signal || AbortSignal.timeout(20_000),
        headers: { 'CJ-Access-Token': accessToken, 'content-type': 'application/json', ...(options.headers || {}) },
      });
    } catch (error) {
      if (attempt === attempts) throw new Error(`CJ request failed after ${attempts} attempts: ${path}`, { cause: error });
      await sleep(800 * attempt);
      continue;
    }
    let payload;
    try { payload = await response.json(); } catch { payload = { result: false, message: `HTTP ${response.status}` }; }
    if (response.ok && payload.result) return payload.data;
    const pointsExhausted = Number(payload.code) === 429 || /insufficient api points/i.test(String(payload.message || ''));
    if (pointsExhausted) {
      const totalPoints = Math.max(1, Number(payload.pointsInfo?.total || 50_000));
      const remainingPoints = Math.max(0, Number(payload.pointsInfo?.remaining || 0));
      const requiredPoints = Math.max(1, Number(String(payload.message || '').match(/Required:\s*(\d+)/i)?.[1] || 10));
      const pointsPerMinute = totalPoints / 1440;
      const waitMs = Math.max(12_000, Math.ceil(Math.max(1, requiredPoints - remainingPoints) / pointsPerMinute * 60_000) + 2_000);
      cjNextRequestAt = Math.max(cjNextRequestAt, Date.now() + waitMs);
      if (Date.now() - cjLastPointsNoticeAt >= 60_000) {
        cjLastPointsNoticeAt = Date.now();
        process.stdout.write(`${JSON.stringify({ phase: 'cj-points-wait', remaining: remainingPoints, required: requiredPoints, total: totalPoints, waitSeconds: Math.ceil(waitMs / 1000) })}\n`);
      }
      attempt -= 1;
      continue;
    }
    if (attempt === attempts) throw new Error(payload.message || `CJ request failed: ${path}`);
    await sleep(800 * attempt);
  }
  return null;
}

async function mapLimit(items, limit, mapper) {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: limit }, async () => {
    while (next < items.length) {
      const index = next++;
      try { results[index] = await mapper(items[index], index); } catch (error) { results[index] = { error: String(error) }; }
    }
  });
  await Promise.all(workers);
  return results;
}

async function discoverCandidates(catalog, state) {
  const previous = new Set([
    ...catalog.baseSkus,
    ...(state.completed || []).map((item) => item.sku),
    ...(state.selected || []).map((item) => item.sku),
  ].map((value) => String(value).toUpperCase()));
  const titleSet = new Set([...catalog.titles, ...(state.completed || []).map((item) => titleKey(item.title))]);
  const jobs = [];
  // Search page one across every category before going deeper. This gives small
  // test runs fast breadth and still lets large runs expand to the full catalog.
  if (species === 'bird') {
    for (let page = 1; page <= 20; page += 1) for (const categoryId of birdCategoryIds) jobs.push({ categoryId, page, trustedBirdCategory: true });
  } else {
    for (let page = 1; page <= 20; page += 1) for (const categoryId of petCategoryIds) jobs.push({ categoryId, page });
  }
  const activeTerms = species === 'bird'
    ? birdTerms
    : species === 'cat' ? terms.filter((term) => /^cat\b|^kitten\b/.test(term)) : terms;
  const termPages = species === 'bird' ? 5 : 20;
  for (let page = 1; page <= termPages; page += 1) for (const term of activeTerms) jobs.push({ term, page });
  const canResumeDiscovery = state.discoverySpecies === species
    && Array.isArray(state.discoveryCandidates)
    && Number.isInteger(state.discoverySearches)
    && state.discoverySearches >= 0
    && state.discoverySearches <= jobs.length;
  const cachedCandidates = canResumeDiscovery ? state.discoveryCandidates : [];
  const discovered = new Map(cachedCandidates.map((candidate) => [candidate.id, candidate]));
  const startOffset = canResumeDiscovery ? state.discoverySearches : 0;
  const desiredPool = Math.max(100, target * (species === 'bird' ? 3 : 8));
  const jobChunkSize = 18;
  for (let offset = startOffset; offset < jobs.length && discovered.size < desiredPool; offset += jobChunkSize) {
    const chunk = jobs.slice(offset, offset + jobChunkSize);
    await mapLimit(chunk, 3, async ({ term, categoryId, page, trustedBirdCategory }) => {
      const params = new URLSearchParams({
        page: String(page), size: '100', startSellPrice: '0.50', endSellPrice: '40',
        sort: 'desc', orderBy: '1',
      });
      if (term) params.set('keyWord', term);
      if (categoryId) params.set('categoryId', categoryId);
      params.append('features', 'enable_description');
      params.append('features', 'enable_category');
      const data = await cjRequest(`/product/listV2?${params}`);
      const products = data?.content?.flatMap((item) => item.productList || []) || [];
      for (const product of products) {
        const sku = clean(product.sku || product.productSku).toUpperCase();
        const name = clean(product.nameEn || product.productNameEn);
        if (!product.id || !sku || previous.has(sku) || titleSet.has(titleKey(name))) continue;
        const collection = trustedBirdCategory ? birdCategoryCollections[categoryId] : classify(name);
        if (!collection || !speciesEligible(`${name} ${stripHtml(product.description)}`) || reject.test(`${name} ${stripHtml(product.description)}`)) continue;
        if (species === 'bird' && !trustedBirdCategory && !birdSignal.test(name)) continue;
        if (product.saleStatus != null && String(product.saleStatus) !== '3') continue;
        const current = discovered.get(product.id);
        const score = Math.log10(Number(product.listedNum || 0) + 1) * 20
          + Math.min(Number(product.totalVerifiedInventory || product.warehouseInventoryNum || 0) / 100, 20)
          + (stripHtml(product.description).length >= 100 ? 5 : 0);
        if (!current || score > current.score) discovered.set(product.id, { id: product.id, sku, name, collection, score });
      }
      await sleep(250);
      return products.length;
    });
    state.discoverySpecies = species;
    state.discoverySearches = Math.min(offset + chunk.length, jobs.length);
    state.discoveryCandidates = [...discovered.values()];
    saveState(state);
    process.stdout.write(`${JSON.stringify({ phase: 'discover', candidates: discovered.size, targetPool: desiredPool, searches: Math.min(offset + chunk.length, jobs.length) })}\n`);
  }
  return [...discovered.values()].sort((a, b) => b.score - a.score);
}

function variantChoice(details, freight, maxVariants = 16) {
  const variants = (details.variants || []).filter((variant) => variant.vid && variant.variantSku)
    .filter((variant) => money(variant.variantSellPrice) > 0)
    .filter((variant) => !Array.isArray(variant.inventories) || variant.inventories.length === 0
      || variant.inventories.some((inventory) => Number(inventory.totalInventory || inventory.cjInventory || inventory.factoryInventory || 0) > 0))
    .slice(0, maxVariants);
  const seen = new Map();
  for (const variant of variants) {
    let style = clean(variant.variantKey || variant.variantNameEn || variant.variantSku).slice(0, 240) || 'Default';
    if (seen.has(style)) style = `${style} ${seen.get(style) + 1}`.slice(0, 240);
    seen.set(style, (seen.get(style) || 0) + 1);
    variant.style = style;
    const cost = money(variant.variantSellPrice);
    const retail = Math.max(cost * 3.5, (cost + freight) * 2.05);
    variant.retailPrice = psychologicalPrice(retail);
  }
  return variants;
}

const qualificationRejects = {};
function rejectQualification(reason) {
  qualificationRejects[reason] = (qualificationRejects[reason] || 0) + 1;
  return null;
}

async function qualifyCandidate(candidate) {
  const details = await cjRequest(`/product/query?pid=${encodeURIComponent(candidate.id)}&features=enable_video`);
  const rawTitle = clean(details?.productNameEn || candidate.name);
  const title = storefrontTitle(rawTitle);
  const descriptionText = stripHtml(details?.description);
  const images = [...new Set([details?.bigImage, ...(details?.productImageSet || [])].filter(Boolean))].slice(0, 7);
  const rawVariants = details?.variants || [];
  const collection = species === 'bird' ? (candidate.collection || classify(rawTitle)) : classify(rawTitle, descriptionText);
  if (!collection || !speciesEligible(`${rawTitle} ${descriptionText}`) || reject.test(`${rawTitle} ${descriptionText}`)) return rejectQualification('scope');
  if (images.length < 3) return rejectQualification('images');
  if (!rawVariants.length) return rejectQualification('variants-empty');
  if (rawVariants.length > 100) return rejectQualification('variants-over-100');
  const firstVariant = rawVariants.find((variant) => variant.vid && money(variant.variantSellPrice) > 0);
  if (!firstVariant) return rejectQualification('no-priced-variant');
  const freightList = await cjRequest('/logistic/freightCalculate', {
    method: 'POST',
    body: JSON.stringify({ startCountryCode: 'CN', endCountryCode: 'US', zip: '10001', products: [{ quantity: 1, vid: firstVariant.vid }] }),
  });
  if (!Array.isArray(freightList) || !freightList.length) return rejectQualification('no-freight');
  const maxFreight = species === 'bird' ? 45 : 30;
  // Bird inventory is sourced from a smaller catalog than dog/cat inventory.
  // Keep the freight ceiling conservative, but allow slower supplier routes so
  // the final assortment can stay bird-specific instead of admitting false
  // keyword matches just to reach the requested catalog size.
  const maxDeliveryDays = species === 'bird' ? 45 : 25;
  const pricedRoutes = freightList
    .map((item) => ({
      item,
      freight: money(item.logisticPrice),
      deliveryHigh: Math.max(...String(item.logisticAging || '').match(/\d+/g)?.map(Number) || [99]),
    }))
    .filter(({ item, freight }) => clean(item.logisticName) && freight > 0);
  if (!pricedRoutes.length) return rejectQualification('freight-zero');
  const affordableRoutes = pricedRoutes.filter(({ freight }) => freight <= maxFreight);
  if (!affordableRoutes.length) return rejectQualification(`freight-over-${maxFreight}`);
  const eligibleRoutes = affordableRoutes.filter(({ deliveryHigh }) => deliveryHigh <= maxDeliveryDays);
  if (!eligibleRoutes.length) return rejectQualification(`delivery-over-${maxDeliveryDays}`);
  const chosen = eligibleRoutes.sort((a, b) => a.freight - b.freight || a.deliveryHigh - b.deliveryHigh)[0];
  const route = chosen.item;
  const freight = chosen.freight;
  const variants = variantChoice(details, freight);
  if (!variants.length) return rejectQualification('no-stocked-variants');
  const product = {
    pid: details.pid || candidate.id,
    sku: clean(details.productSku || candidate.sku).toUpperCase(),
    title,
    rawTitle,
    collection,
    tag: tagsByCollection[collection],
    descriptionText,
    material: clean(details.materialNameEn),
    images,
    variants,
    freight,
    logistics: clean(route.logisticName),
    delivery: clean(route.logisticAging),
    sourceUrl: `https://cjdropshipping.com/product/${slug(title)}-p-${details.pid || candidate.id}.html`,
  };
  product.needAudit = auditNeeds(product);
  if (product.needAudit.evaluatedCount !== NEED_RULES.length) throw new Error(`Need audit incomplete for ${product.sku}`);
  return product;
}

async function connectionCandidate(candidate) {
  const details = await cjRequest(`/product/query?pid=${encodeURIComponent(candidate.id)}&features=enable_video`);
  const variants = (details?.variants || []).filter((variant) => variant.vid && variant.variantSku);
  if (!variants.length) return null;
  const freightList = await cjRequest('/logistic/freightCalculate', {
    method: 'POST',
    body: JSON.stringify({
      startCountryCode: 'CN', endCountryCode: 'US', zip: '10001',
      products: [{ quantity: 1, vid: variants[0].vid }],
    }),
  });
  const route = Array.isArray(freightList)
    ? [...freightList].filter((item) => clean(item.logisticName)).sort((a, b) => money(a.logisticPrice) - money(b.logisticPrice))[0]
    : null;
  if (!route) return null;
  return {
    pid: details.pid || candidate.id,
    sku: clean(details.productSku || candidate.sku).toUpperCase(),
    title: storefrontTitle(clean(details.productNameEn || candidate.name)),
    variants,
    logistics: clean(route.logisticName),
  };
}

function productDescription(product) {
  const intro = product.descriptionText.slice(0, 900);
  const details = [
    product.material ? `<li><strong>Material:</strong> ${escapeHtml(product.material)}</li>` : '',
    `<li><strong>Available styles:</strong> ${product.variants.length}</li>`,
    `<li><strong>Estimated delivery:</strong> ${escapeHtml(product.delivery || 'Varies by destination')}</li>`,
  ].filter(Boolean).join('');
  return `<p>${escapeHtml(intro || `${product.title} selected for the Pet Pulse pet essentials catalogue.`)}</p><h3>Product details</h3><ul>${details}</ul><p><small>Fulfilled by our approved dropshipping partner. Product appearance may vary slightly by selected style.</small></p>`;
}

function productInput(product) {
  const values = product.variants.map((variant) => ({ name: variant.style }));
  return {
    title: product.title.slice(0, 255),
    handle: `${slug(product.title)}-${product.sku.toLowerCase()}`.slice(0, 255),
    descriptionHtml: productDescription(product),
    productType: product.collection.replace(/^Walk & Explore — /, '').replace(/^Beds & Comfort — /, ''),
    vendor: 'Pet Pulse',
    status: 'ACTIVE',
    tags: [
      product.tag,
      ...(species === 'cat' ? ['species-cat'] : species === 'bird' ? ['species-bird'] : []),
      'needs-audited-v1',
      batchTag,
      ...needTags(product.needAudit),
      'cj-api-import',
      `cj-spu-${product.sku}`,
    ],
    files: product.images.map((url, index) => ({ originalSource: url, contentType: 'IMAGE', alt: `${product.title} ${index + 1}`.slice(0, 255) })),
    productOptions: [{ name: 'Style', position: 1, values }],
    variants: product.variants.map((variant, index) => ({
      optionValues: [{ optionName: 'Style', name: variant.style }],
      price: variant.retailPrice,
      sku: variant.variantSku,
      position: index + 1,
      inventoryPolicy: 'CONTINUE',
      taxable: true,
      inventoryItem: {
        sku: variant.variantSku,
        cost: money(variant.variantSellPrice).toFixed(2),
        tracked: false,
        requiresShipping: true,
        countryCodeOfOrigin: 'CN',
      },
    })),
  };
}

function createBatch(products) {
  const defs = products.map((_, index) => `$p${index}:ProductSetInput!`).join(',');
  const fields = products.map((_, index) => `p${index}:productSet(synchronous:true,input:$p${index}){product{id title handle variants(first:100){nodes{id sku title}}}userErrors{field message code}}`).join('\n');
  const query = `mutation Create(${defs}){${fields}}`;
  const variables = Object.fromEntries(products.map((product, index) => [`p${index}`, productInput(product)]));
  return runShopify(query, variables, true, 'product create batch');
}

function publishBatch(created) {
  const defs = created.map((_, index) => `$id${index}:ID!`).join(',');
  const fields = created.map((_, index) => `p${index}:publishablePublish(id:$id${index},input:{publicationId:"${onlineStorePublicationId}"}){userErrors{field message}}`).join('\n');
  const variables = Object.fromEntries(created.map((item, index) => [`id${index}`, item.shopify.id]));
  return runShopify(`mutation Publish(${defs}){${fields}}`, variables, true, 'publish batch');
}

function tagReadyBatch(items) {
  const defs = items.map((_, index) => `$id${index}:ID!`).join(',');
  const fields = items.map((_, index) => `t${index}:tagsAdd(id:$id${index},tags:["cj-ready"]){userErrors{field message}}`).join('\n');
  const variables = Object.fromEntries(items.map((item, index) => [`id${index}`, item.productId]));
  return runShopify(`mutation TagReady(${defs}){${fields}}`, variables, true, 'ready tag batch');
}

function findShopifyProductBySpu(sku) {
  const query = `query FindImported($query:String!){products(first:5,query:$query){nodes{id title handle status tags variants(first:100){nodes{id sku title}}}}}`;
  const data = runShopify(query, { query: `tag:cji-spu-${sku} OR tag:cj-spu-${sku}` }, false, 'find imported product');
  return data.products.nodes.find((product) => product.tags.some((tag) => tag.toLowerCase() === `cj-spu-${sku.toLowerCase()}`)) || null;
}

async function connectProduct(product, shopify) {
  const platformProductId = numericId(shopify.id);
  const shopVariants = new Map(shopify.variants.nodes.map((variant) => [String(variant.sku), variant]));
  const mapped = product.variants.map((variant) => ({ cj: variant, shop: shopVariants.get(String(variant.variantSku)) })).filter((item) => item.shop);
  if (!mapped.length) throw new Error('No Shopify variants matched CJ variants');

  // Product Connection is scoped to the authorized Shopify shop. CJ's
  // saveProduct/saveVariantBatch endpoints write to the account's default API
  // shop instead, so they cannot replace the Shopify app's Store Products sync.
  const params = new URLSearchParams({ shopId: cjShopId });
  params.append('platformProductIds', platformProductId);
  const records = await cjRequest(`/shop/product/queryDetail?${params}`);
  if (!Array.isArray(records) || !records.some((record) => String(record.platformProductId) === platformProductId)) {
    throw new Error('CJ Shopify app has not synchronized this product yet; run Store Products > Sync in CJ');
  }

  return cjRequest('/product/conn/connection', {
    method: 'POST',
    body: JSON.stringify({
      shopId: cjShopId,
      defaultArea: 1,
      logistics: product.logistics,
      cjProductId: product.pid,
      platformProductId,
      sourceCountryCode: 'CN', sourceCountry: 'China',
      targetCountryCode: 'US', targetCountry: 'United States',
      variantList: mapped.map(({ cj, shop }) => ({ cjVariantId: cj.vid, platformVariantId: numericId(shop.id) })),
    }),
  });
}

async function main() {
  const state = readState();
  await authenticate();
  const catalog = await getCurrentCatalog();
  if (mode === 'ready') {
    const ready = (state.completed || []).filter((item) => item.connected && item.productId);
    let tagged = 0;
    for (let offset = 0; offset < ready.length; offset += 40) {
      const batch = ready.slice(offset, offset + 40);
      const payload = tagReadyBatch(batch);
      for (let index = 0; index < batch.length; index += 1) {
        if (!(payload[`t${index}`]?.userErrors || []).length) tagged += 1;
      }
      process.stdout.write(`${JSON.stringify({ phase: 'ready-tag', tagged, total: ready.length })}\n`);
    }
    return;
  }
  if (mode === 'recover' || mode === 'reconnect') {
    const pendingItems = [
      ...(state.selected || []),
      ...(state.completed || []).filter((item) => !item.connected && item.pid),
    ];
    const uniquePending = [...new Map(pendingItems.map((item) => [item.sku, item])).values()].slice(0, target);
    const recovered = [];
    for (let offset = 0; offset < uniquePending.length; offset += 30) {
      const chunk = uniquePending.slice(offset, offset + 30);
      const results = await mapLimit(chunk, 6, async (pending) => {
        const pid = pending.pid || pending.sourceUrl?.match(/-p-(.+)\.html$/)?.[1];
        const shopify = catalog.byBaseSku.get(String(pending.sku).toUpperCase()) || findShopifyProductBySpu(pending.sku);
        if (!pid || !shopify) return null;
        const candidate = { id: pid, sku: pending.sku, name: pending.title };
        const product = mode === 'reconnect'
          ? await connectionCandidate(candidate)
          : await qualifyCandidate(candidate);
        if (!product) return null;
        let connected = false;
        let connectionError = '';
        try { await connectProduct(product, shopify); connected = true; } catch (error) { connectionError = String(error); }
        return {
          sku: product.sku, pid: product.pid, title: product.title, collection: product.collection,
          categoryTag: product.tag, needAudit: product.needAudit,
          productId: shopify.id, handle: shopify.handle, published: false,
          connected, connectionError, at: new Date().toISOString(),
        };
      });
      for (const record of results.filter((item) => item?.sku)) {
        const existingIndex = state.completed.findIndex((item) => item.sku === record.sku);
        if (existingIndex >= 0) state.completed[existingIndex] = record;
        else state.completed.push(record);
        recovered.push(record.sku);
      }
      saveState(state);
      process.stdout.write(`${JSON.stringify({ phase: 'recover', processed: Math.min(offset + chunk.length, uniquePending.length), total: uniquePending.length, connected: state.completed.filter((item) => item.connected).length })}\n`);
    }
    state.selected = (state.selected || []).filter((item) => !recovered.includes(item.sku));
    saveState(state);
    process.stdout.write(`${JSON.stringify({ phase: 'recovered', recovered: recovered.length, connected: state.completed.slice(-recovered.length).filter((item) => item.connected).length })}\n`);
    return;
  }
  const candidates = await discoverCandidates(catalog, state);
  const existingTitles = new Set(catalog.titles);
  const existingSkus = new Set(catalog.baseSkus);
  const selected = [];
  const tagWeights = species === 'cat'
    ? { 'bp-walk': 0.05, 'bp-comfort': 0.15, 'bp-toys': 0.25, 'bp-grooming': 0.12, 'bp-health': 0.02, 'bp-travel': 0.11, 'bp-feeding': 0.14, 'bp-apparel': 0.06, 'bp-waste': 0.10 }
    : species === 'bird'
      ? { 'bird-habitat': 0.18, 'bird-perches': 0.16, 'bird-toys': 0.24, 'bird-feeding': 0.17, 'bird-care': 0.08, 'bird-travel': 0.07, 'bird-nesting': 0.06, 'bird-accessories': 0.04 }
      : { 'bp-walk': 0.228, 'bp-comfort': 0.158, 'bp-toys': 0.15, 'bp-grooming': 0.08, 'bp-health': 0.066, 'bp-travel': 0.09, 'bp-feeding': 0.10, 'bp-apparel': 0.076, 'bp-waste': 0.052 };
  const tagTargets = Object.fromEntries(Object.entries(tagWeights).map(([tag, weight]) => [tag, Math.floor(target * weight)]));
  let assigned = Object.values(tagTargets).reduce((sum, value) => sum + value, 0);
  for (const tag of Object.keys(tagTargets)) {
    if (assigned >= target) break;
    tagTargets[tag] += 1;
    assigned += 1;
  }
  const qualifyingPool = candidates.filter((candidate) => !existingSkus.has(candidate.sku) && !existingTitles.has(titleKey(candidate.name)));
  const poolsByTag = Object.fromEntries(Object.keys(tagTargets).map((tag) => [tag, []]));
  for (const candidate of qualifyingPool) {
    const tag = tagsByCollection[candidate.collection];
    if (poolsByTag[tag]) poolsByTag[tag].push(candidate);
  }
  const canResumeQualification = state.qualificationSpecies === species
    && state.qualificationTarget === target
    && state.qualificationPolicy === qualificationPolicy
    && Array.isArray(state.qualifiedProducts)
    && state.qualificationCursorsByTag;
  if (canResumeQualification) {
    selected.push(...state.qualifiedProducts);
    for (const product of selected) {
      existingSkus.add(product.sku);
      existingTitles.add(titleKey(product.title));
    }
  }
  const tagCounts = Object.fromEntries(Object.keys(tagTargets).map((tag) => [tag, 0]));
  for (const product of selected) tagCounts[product.tag] = (tagCounts[product.tag] || 0) + 1;
  const cursorsByTag = Object.fromEntries(Object.keys(tagTargets).map((tag) => [
    tag,
    canResumeQualification ? Math.min(Number(state.qualificationCursorsByTag[tag] || 0), poolsByTag[tag].length) : 0,
  ]));
  let checked = Object.values(cursorsByTag).reduce((sum, value) => sum + value, 0);
  const saveQualificationCheckpoint = () => {
    state.qualificationSpecies = species;
    state.qualificationTarget = target;
    state.qualificationPolicy = qualificationPolicy;
    state.qualifiedProducts = selected;
    state.qualificationCursorsByTag = cursorsByTag;
    saveState(state);
  };
  while (selected.length < target) {
    const activeTags = Object.keys(tagTargets).filter((tag) => tagCounts[tag] < tagTargets[tag] && cursorsByTag[tag] < poolsByTag[tag].length);
    if (!activeTags.length) break;
    const perTag = Math.max(1, Math.floor(30 / activeTags.length));
    const wave = [];
    for (const tag of activeTags) {
      const take = Math.min(perTag, tagTargets[tag] - tagCounts[tag]);
      const start = cursorsByTag[tag];
      const items = poolsByTag[tag].slice(start, start + take);
      cursorsByTag[tag] += items.length;
      checked += items.length;
      wave.push(...items);
    }
    if (!wave.length) break;
    const qualified = await mapLimit(wave, 3, async (candidate) => {
      const product = await qualifyCandidate(candidate);
      await sleep(300);
      return product;
    });
    for (const product of qualified) {
      if (!product || product.error || existingSkus.has(product.sku) || existingTitles.has(titleKey(product.title))) continue;
      if ((tagCounts[product.tag] || 0) >= (tagTargets[product.tag] || 0)) continue;
      selected.push(product);
      tagCounts[product.tag] = (tagCounts[product.tag] || 0) + 1;
      existingSkus.add(product.sku);
      existingTitles.add(titleKey(product.title));
      if (selected.length >= target) break;
    }
    saveQualificationCheckpoint();
    process.stdout.write(`${JSON.stringify({ phase: 'qualify', selected: selected.length, target, checked, pool: Object.fromEntries(Object.entries(poolsByTag).map(([tag, items]) => [tag, items.length])), tagCounts, tagTargets, rejects: qualificationRejects, errors: qualified.filter((item) => item?.error).length, errorSamples: qualified.filter((item) => item?.error).slice(0, 3).map((item) => item.error) })}\n`);
  }
  // Category weights are merchandising preferences, not hard caps. CJ's bird
  // catalog is uneven (for example, toys and feeders greatly outnumber travel
  // products), so use every remaining qualified candidate to backfill the target
  // after the preferred mix has been attempted.
  while (selected.length < target) {
    const activeTags = Object.keys(poolsByTag).filter((tag) => cursorsByTag[tag] < poolsByTag[tag].length);
    if (!activeTags.length) break;
    const wave = [];
    let round = 0;
    while (wave.length < 30 && activeTags.length) {
      const tag = activeTags[round % activeTags.length];
      const cursor = cursorsByTag[tag];
      if (cursor < poolsByTag[tag].length) {
        wave.push(poolsByTag[tag][cursor]);
        cursorsByTag[tag] += 1;
        checked += 1;
      }
      for (let index = activeTags.length - 1; index >= 0; index -= 1) {
        const activeTag = activeTags[index];
        if (cursorsByTag[activeTag] >= poolsByTag[activeTag].length) activeTags.splice(index, 1);
      }
      round += 1;
    }
    if (!wave.length) break;
    const qualified = await mapLimit(wave, 3, async (candidate) => {
      const product = await qualifyCandidate(candidate);
      await sleep(300);
      return product;
    });
    for (const product of qualified) {
      if (!product || product.error || existingSkus.has(product.sku) || existingTitles.has(titleKey(product.title))) continue;
      selected.push(product);
      tagCounts[product.tag] = (tagCounts[product.tag] || 0) + 1;
      existingSkus.add(product.sku);
      existingTitles.add(titleKey(product.title));
      if (selected.length >= target) break;
    }
    saveQualificationCheckpoint();
    process.stdout.write(`${JSON.stringify({ phase: 'qualify-backfill', selected: selected.length, target, checked, tagCounts, preferredTargets: tagTargets, rejects: qualificationRejects, errors: qualified.filter((item) => item?.error).length, errorSamples: qualified.filter((item) => item?.error).slice(0, 3).map((item) => item.error) })}\n`);
  }
  state.selected = selected.map((product) => ({
    sku: product.sku, pid: product.pid, title: product.title, collection: product.collection,
    categoryTag: product.tag, needAudit: product.needAudit, sourceUrl: product.sourceUrl,
  }));
  saveState(state);
  if (selected.length < target) throw new Error(`Only ${selected.length} unique freight-eligible products were found; target is ${target}`);
  if (mode === 'plan') {
    process.stdout.write(`${JSON.stringify({
      phase: 'planned', species, selected: selected.length,
      counts: Object.fromEntries(Object.keys(tagsByCollection).map((collection) => [collection, selected.filter((item) => item.collection === collection).length])),
      needMatches: Object.fromEntries(NEED_RULES.map((need) => [need.id, selected.filter((item) => item.needAudit.matches.includes(need.id)).length])),
      fullyAudited: selected.filter((item) => item.needAudit.evaluatedCount === NEED_RULES.length).length,
    })}\n`);
    return;
  }

  let createdCount = 0;
  for (let offset = 0; offset < selected.length; offset += 3) {
    const batch = selected.slice(offset, offset + 3);
    let payload;
    try { payload = createBatch(batch); } catch (error) {
      for (const product of batch) state.failed.push({ sku: product.sku, phase: 'shopify-create', error: String(error), at: new Date().toISOString() });
      saveState(state);
      process.stdout.write(`${JSON.stringify({ phase: 'create-batch-failed', offset, error: String(error).slice(0, 500) })}\n`);
      continue;
    }
    const created = [];
    for (let index = 0; index < batch.length; index += 1) {
      const result = payload[`p${index}`];
      if (!result?.product || result.userErrors?.length) {
        state.failed.push({ sku: batch[index].sku, phase: 'shopify-create', errors: result?.userErrors || ['No product returned'], at: new Date().toISOString() });
        continue;
      }
      created.push({ source: batch[index], shopify: result.product });
    }
    if (created.length) {
      let publication = null;
      let publicationError = '';
      try { publication = publishBatch(created); } catch (error) { publicationError = String(error); }
      for (let index = 0; index < created.length; index += 1) {
        const item = created[index];
        const publishErrors = publication?.[`p${index}`]?.userErrors || [];
        let connected = false;
        let connectionError = mode === 'create-only' ? 'Awaiting CJ inventory connection' : '';
        if (mode !== 'create-only') {
          try { await connectProduct(item.source, item.shopify); connected = true; } catch (error) { connectionError = String(error); }
        }
        state.completed.push({
          sku: item.source.sku, pid: item.source.pid, title: item.source.title, collection: item.source.collection,
          categoryTag: item.source.tag, needAudit: item.source.needAudit,
          productId: item.shopify.id, handle: item.shopify.handle,
          published: Boolean(publication) && publishErrors.length === 0,
          connected,
          publicationError: publicationError || (publishErrors.length ? JSON.stringify(publishErrors) : ''),
          at: new Date().toISOString(),
        });
        createdCount += 1;
      }
    }
    saveState(state);
    process.stdout.write(`${JSON.stringify({ phase: 'create', created: createdCount, target, attempted: Math.min(offset + batch.length, selected.length), failed: state.failed.length })}\n`);
    await sleep(600);
  }
  state.selected = [];
  delete state.qualificationSpecies;
  delete state.qualificationTarget;
  delete state.qualifiedProducts;
  delete state.qualificationCursorsByTag;
  saveState(state);
  process.stdout.write(`${JSON.stringify({ phase: 'complete', created: createdCount, target, failed: state.failed.length, connected: state.completed.slice(-createdCount).filter((item) => item.connected).length })}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error.stack || error}\n`);
  process.exitCode = 1;
});
