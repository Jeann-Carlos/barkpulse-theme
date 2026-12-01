import { gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const apiKey = process.argv[2] || process.env.CJ_API_KEY;
const outputPath = process.argv[3];
const targetCount = Math.max(1, Number.parseInt(process.argv[4] || '100', 10));
const searchStartPage = Math.max(1, Number.parseInt(process.argv[5] || '1', 10));
const searchPageCount = Math.max(1, Number.parseInt(process.argv[6] || '1', 10));
const detailLimit = Math.max(1, Number.parseInt(process.argv[7] || '20', 10));

if (!apiKey) {
  throw new Error('CJ API key is required');
}

const base = 'https://developers.cjdropshipping.com/api2.0/v1';
const collections = [
  'Walk & Explore — Harnesses', 'Walk & Explore — Leashes', 'Beds & Comfort',
  'Toys & Enrichment', 'Grooming & Care', 'Travel', 'Feeding',
  'Walk & Explore — Collars', 'Apparel & Weather', 'Waste & Cleanup',
  'Beds & Comfort — Blankets', 'Style & Personalized',
];
const terms = [
  'dog harness', 'no pull dog harness', 'dog leash', 'reflective dog leash',
  'dog bed', 'dog mat', 'dog toy', 'dog chew toy', 'dog enrichment toy',
  'dog grooming', 'dog brush', 'dog nail grinder', 'dog travel carrier',
  'dog car seat', 'portable dog water bottle', 'dog bowl', 'dog slow feeder',
  'dog collar', 'reflective dog collar', 'dog raincoat', 'dog jacket',
  'dog waste bag', 'dog poop bag dispenser', 'dog blanket', 'dog bandana',
  'personalized dog accessory',
  'cat bed', 'cat hammock', 'cat toy', 'catnip toy', 'cat teaser wand',
  'cat tunnel', 'cat grooming brush', 'cat nail clipper', 'cat carrier',
  'cat harness', 'cat leash', 'cat collar', 'cat bowl', 'cat slow feeder',
  'cat water fountain', 'cat litter mat', 'cat litter scoop', 'cat bandana',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const number = (value) => Number.parseFloat(String(value ?? '').match(/[\d.]+/)?.[0] ?? '0');
const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
const slug = (value) => clean(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const csv = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const stripHtml = (value) => clean(String(value ?? '').replace(/<[^>]+>/g, ' '));

const reject = /(anti[- ]?bark|shock|electric collar|e-collar|ultrasonic|medicine|medication|supplement|vitamin|muzzle|choke|prong|spike collar|slave|bullfight|round head nail|rhinestone|alcohol|tequila|grooming table|dog litter|positioning collar|simulation|ornament|for men|handwriting|cervical spine|adult wellness|training shock|training collar|collar receiver|training equipment|bark stopper|stun|remote training|wall art|yard sign|poop sign|anti[- ]?mosquito|insect repellent|flea collar|tick collar|gift for kids|baby children|children gifts|stuffed.*pillow|carpet wall tile|power scrubber|drill brush|swimming pool|floating bed)/i;
const petSignal = /\b(dogs?|pets?|puppy|puppies|canine|cats?|kittens?|feline)\b/i;
const classify = (name) => {
  const value = clean(name).toLowerCase();
  if (/(poop|waste|feces|garbage bag|trash bag|litter box|litter tray|litter mat|cat litter|litter scoop)/.test(value)) return 'Waste & Cleanup';
  if (/(bandana|triangle scarf|pet scarf|saliva towel|personalized.*(collar|tag|blanket|accessor))/.test(value)) return 'Style & Personalized';
  if (/(carrier|car seat|car.*(seat|cushion|mat)|booster seat|seat belt|seatbelt|travel bag|travel backpack|seat cover|portable.*water|water bottle)/.test(value)) return 'Travel';
  if (/(raincoat|rain coat|waterproof.*(jacket|coat)|dog.*(jacket|coat|clothes|sweater)|pet.*(jacket|coat|clothes|sweater)|christmas sweater)/.test(value)) return 'Apparel & Weather';
  if (/(groom|brush|comb|clipper|nail|deshedd|bath|shampoo|pet wipes|hair remover)/.test(value)) return 'Grooming & Care';
  if (/(toy|ball|chew|snuffle|snuff pad|tug|squeak|puzzle|frisbee|flying disc|catnip|teaser|wand toy|play tunnel|scratcher|scratching)/.test(value)) return 'Toys & Enrichment';
  if (/(blanket|throw|sleeping bag)/.test(value)) return 'Beds & Comfort — Blankets';
  if (/(bowl|feeder|feeding|food mat|lick mat|water dispenser|water fountain)/.test(value)) return 'Feeding';
  if (/(bed|mattress|cushion|sofa|sleeping mat|pet cot|dog cot|hammock|cat cave|cat nest)/.test(value)) return 'Beds & Comfort';
  if (/harness|chest strap|pet vest/.test(value)) return 'Walk & Explore — Harnesses';
  if (/leash|traction rope|lead rope|walking rope/.test(value)) return 'Walk & Explore — Leashes';
  if (/collar|bow tie/.test(value)) return 'Walk & Explore — Collars';
  return null;
};

const authResponse = await fetch(`${base}/authentication/getAccessToken`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ apiKey }),
});
const auth = await authResponse.json();
if (!auth.result || !auth.data?.accessToken) {
  throw new Error(`CJ authentication failed: ${auth.message ?? 'unknown error'}`);
}
const headers = { 'CJ-Access-Token': auth.data.accessToken };

const request = async (url) => {
  const response = await fetch(url, { headers });
  const payload = await response.json();
  if (!payload.result) throw new Error(payload.message ?? `CJ request failed: ${url}`);
  return payload.data;
};

const discovered = [];
const search = async (term, scope, page) => {
  const params = new URLSearchParams({
    page: String(page),
    size: '100',
    keyWord: term,
    startSellPrice: '0.50',
    endSellPrice: '35',
    startWarehouseInventory: '10',
    verifiedWarehouse: '1',
    sort: 'desc',
    orderBy: '1',
  });
  if (scope === 'US') params.set('countryCode', 'US');
  params.append('features', 'enable_description');
  params.append('features', 'enable_category');
  params.append('features', 'enable_video');
  const data = await request(`${base}/product/listV2?${params}`);
  const products = data.content?.flatMap((item) => item.productList ?? []) ?? [];
  for (const product of products) discovered.push({ ...product, term, inventoryScope: scope });
  await sleep(1050);
};
for (const term of terms) {
  for (let page = searchStartPage; page < searchStartPage + searchPageCount; page += 1) {
    await search(term, 'US', page);
  }
}
for (const term of [
  'dog travel carrier', 'dog car seat', 'dog collar', 'reflective dog collar',
  'dog raincoat', 'dog jacket', 'dog waste bag', 'dog poop bag dispenser',
  'dog blanket', 'dog bandana', 'personalized dog accessory',
  'cat bed', 'cat toy', 'cat grooming brush', 'cat carrier', 'cat harness',
  'cat collar', 'cat bowl', 'cat litter mat',
]) {
  for (let page = searchStartPage; page < searchStartPage + searchPageCount; page += 1) {
    await search(term, 'Global', page);
  }
}

const seen = new Set();
const screened = discovered
  .filter((item) => item.id && !seen.has(item.id) && seen.add(item.id))
  .map((item) => ({ ...item, collection: classify(item.nameEn) }))
  .filter((item) => item.collection && petSignal.test(item.nameEn) && !reject.test(`${item.nameEn} ${stripHtml(item.description)}`))
  .filter((item) => item.saleStatus == null || String(item.saleStatus) === '3')
  .map((item) => {
    const price = number(item.nowPrice || item.discountPrice || item.sellPrice);
    const inventory = Number(item.totalVerifiedInventory || item.warehouseInventoryNum || 0);
    const listed = Number(item.listedNum || 0);
    const description = stripHtml(item.description);
    const baseScore = Math.log10(listed + 1) * 22
      + Math.min(inventory / 50, 22)
      + (item.addMarkStatus === 1 ? 6 : 0)
      + (item.isVideo === 1 || item.isVedio === 1 ? 4 : 0)
      + (description.length >= 120 ? 5 : 0)
      + (item.customization === 1 || item.isPersonalized === 1 ? 3 : 0)
      + (item.inventoryScope === 'US' ? 18 : 0)
      - Math.max(price - 18, 0) * 0.5;
    return { ...item, price, inventory, listed, description, baseScore };
  });

const detailQueue = [];
for (const collection of collections) {
  detailQueue.push(...screened.filter((item) => item.collection === collection)
    .sort((a, b) => b.baseScore - a.baseScore)
    .slice(0, detailLimit));
}

const audited = [];
for (const item of detailQueue) {
  try {
    const details = await request(`${base}/product/query?pid=${encodeURIComponent(item.id)}&features=enable_video`);
    const imageCount = Array.isArray(details.productImageSet) ? details.productImageSet.length : 0;
    const variantCount = Array.isArray(details.variants) ? details.variants.length : 0;
    const maxWeight = Math.max(...String(details.productWeight || details.packingWeight || '0')
      .match(/[\d.]+/g)?.map(Number) ?? [0]);
    const detailDescription = stripHtml(details.description || item.description);
    const finalName = clean(details.productNameEn || item.nameEn);
    const finalCollection = classify(finalName);
    const detailText = `${finalName} ${detailDescription} ${details.materialNameEn || ''}`;
    if (!finalCollection || !petSignal.test(finalName) || reject.test(detailText)) continue;
    const weightCeiling = /bed|blanket|carrier/i.test(item.term) ? 3500 : 1800;
    if (maxWeight > weightCeiling) continue;
    const detailScore = item.baseScore
      + Math.min(imageCount, 8) * 2
      + (imageCount >= 5 ? 7 : 0)
      + (variantCount >= 2 && variantCount <= 80 ? 6 : 0)
      + (detailDescription.length >= 180 ? 5 : 0)
      + (details.materialNameEn ? 3 : 0)
      - (imageCount < 3 ? 12 : 0)
      - (variantCount > 120 ? 6 : 0);
    audited.push({
      ...item,
      collection: finalCollection,
      nameEn: finalName,
      sku: details.productSku || item.sku,
      imageCount,
      variantCount,
      maxWeight,
      material: clean(details.materialNameEn),
      detailDescription,
      suggestSellPrice: clean(details.suggestSellPrice),
      productVideo: details.productVideo || '',
      score: detailScore,
    });
  } catch (error) {
    // A single stale listing should not discard the rest of the audit.
  }
  await sleep(1050);
}

const chosen = [];
const chosenIds = new Set();
const chosenTitles = new Set();
const titleKey = (item) => slug(item.nameEn).replace(/\b(\d+pcs?|set|new|high-quality|high-quality-durable)\b/g, '');
for (const collection of collections) {
  const group = audited.filter((item) => item.collection === collection)
    .sort((a, b) => b.score - a.score);
  for (const item of group.slice(0, 8)) {
    const key = titleKey(item);
    if (!chosenIds.has(item.id) && !chosenTitles.has(key)) {
      chosen.push(item);
      chosenIds.add(item.id);
      chosenTitles.add(key);
    }
  }
}
for (const item of audited.sort((a, b) => b.score - a.score)) {
  if (chosen.length >= targetCount) break;
  const key = titleKey(item);
  if (!chosenIds.has(item.id) && !chosenTitles.has(key)) {
    chosen.push(item);
    chosenIds.add(item.id);
    chosenTitles.add(key);
  }
}

const final = chosen.slice(0, targetCount).map((item, index) => {
  const gallery = item.imageCount >= 5 ? 'strong gallery' : `${item.imageCount} images`;
  const reason = [
    `${item.inventory.toLocaleString('en-US')} verified ${item.inventoryScope === 'US' ? 'US' : 'global'} units`,
    gallery,
    `${item.variantCount} variants`,
    item.listed ? `${item.listed.toLocaleString('en-US')} prior listings` : '',
  ].filter(Boolean).join('; ');
  const status = item.inventoryScope !== 'US'
    ? 'Global-stock candidate'
    : item.imageCount >= 5 && item.inventory >= 25 && item.variantCount > 0
      ? 'Preferred candidate'
      : 'Conditional candidate';
  return {
    rank: index + 1,
    collection: item.collection,
    title: item.nameEn,
    sku: item.sku,
    cost: item.sellPrice,
    inventoryScope: item.inventoryScope,
    verifiedUSInventory: item.inventory,
    images: item.imageCount,
    variants: item.variantCount,
    maxWeightG: item.maxWeight,
    material: item.material,
    listed: item.listed,
    freeShippingFlag: item.addMarkStatus === 1 ? 'Yes' : 'No',
    personalized: item.customization === 1 || item.isPersonalized === 1 ? 'Yes' : 'No',
    status,
    reason,
    cjUrl: `https://cjdropshipping.com/product/${slug(item.nameEn)}-p-${item.id}.html`,
    imageUrl: item.bigImage,
  };
});

const columns = [
  'Rank', 'Collection', 'CJ title', 'SKU', 'CJ cost (USD)', 'Inventory scope', 'Verified inventory',
  'Images', 'Variants', 'Max weight (g)', 'Material', 'Times listed', 'Free-shipping flag',
  'Personalized', 'Audit status', 'Why selected', 'CJ URL', 'Primary image URL',
];
const csvRows = final.map((item) => [
  item.rank, item.collection, item.title, item.sku, item.cost, item.inventoryScope, item.verifiedUSInventory,
  item.images, item.variants, item.maxWeightG, item.material, item.listed,
  item.freeShippingFlag, item.personalized, item.status, item.reason, item.cjUrl, item.imageUrl,
].map(csv).join(','));

const counts = Object.fromEntries(collections.map((collection) => [
  collection,
  final.filter((item) => item.collection === collection).length,
]));

const csvOutput = [columns.join(','), ...csvRows].join('\n');
if (outputPath) {
  writeFileSync(outputPath, `${csvOutput}\n`, 'utf8');
}
process.stdout.write(JSON.stringify({
  discoveryCount: discovered.length,
  screenedCount: screened.length,
  auditedCount: audited.length,
  selectedCount: final.length,
  counts,
  csvGzipBase64: gzipSync(Buffer.from(csvOutput, 'utf8')).toString('base64'),
}));
