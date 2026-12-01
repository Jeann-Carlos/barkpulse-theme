import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const auditPath = resolve(process.argv[2] || '.agents/product-category-audit.json');
const outputPath = resolve(process.argv[3] || '.agents/product-category-plan.json');
const audit = JSON.parse(readFileSync(auditPath, 'utf8'));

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

const typeFallback = new Map([
  ['harnesses', 'collars-leads-harnesses'], ['leashes', 'collars-leads-harnesses'],
  ['collars', 'collars-leads-harnesses'], ['collar & tracker', 'collars-leads-harnesses'],
  ['beds & comfort', 'beds-comfort'], ['blankets', 'beds-comfort'],
  ['feeding', 'bowls-feeding'], ['toys & enrichment', 'toys-play'], ['toys & play', 'toys-play'],
  ['grooming & care', 'grooming-care'], ['health & wellness', 'health-wellness'],
  ['travel', 'carriers-travel'], ['dog carrier', 'carriers-travel'],
  ['waste & cleanup', 'waste-cleanup'], ['apparel & weather', 'apparel-style'],
  ['style & personalized', 'apparel-style'], ['pets', 'apparel-style'], ['poster', 'apparel-style'],
]);

function classify(product) {
  const title = String(product.title || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const type = String(product.productType || '').toLowerCase().trim();
  const has = (pattern) => pattern.test(title);

  // Portable hydration products are travel gear even when they include a bowl or waste-bag compartment.
  if (has(/\b(portable|travel|outdoor|go out|pets out)\b/) && has(/\b(water bottle|water cup|drinking cup|drinking pot|water dispenser|feeding cup|pet cups?)\b/)) return ['carriers-travel', 'title-use'];

  // Health and cleanup describe the product's purpose and take priority over form.
  if (has(/\b(probiotic|prebiotic|supplement|vitamin|digestive enzyme|joint support|hip support|muscle gain|calming chew|health chew|deworm|medicine|medication|ear drops?|eye drops?|wound care)\b/)) return ['health-wellness', 'title-purpose'];
  if (has(/\b(promotes dental health|freshen breath|dental health chew)\b/)) return ['health-wellness', 'title-purpose'];
  if (has(/\b(flea|tick|anti-lice)\b/) && !has(/\b(comb|brush)\b/)) return ['health-wellness', 'title-purpose'];
  if (has(/\b(poop|pooper|feces|stool bag|dog waste|waste bag|pee pad|training pad|dog diaper|pet diaper|litter box|litter scoop|cleanup bag|garbage bag holder)\b/)) return ['waste-cleanup', 'title-purpose'];

  // Products whose main use is in a vehicle or away from home belong in travel.
  if (has(/\b(carrier|stroller|booster seat|car seat|seat belt|seatbelt|car hammock|car cover|car mat|travel bag|travel backpack|travel bed|travel bowl|portable (dog |pet )?water bottle|water bottle.*portable|portable.*drinking cup|portable.*water dispenser)\b/) || has(/\bcar\b.*\b(mat|cushion|pad|cover|seat)\b/) || has(/\b(mat|cushion|pad|cover|seat)\b.*\bcar\b/)) return ['carriers-travel', 'title-use'];

  if (has(/\b(bandana|raincoat|rain coat|sweater|shirt|hoodie|jacket|dog coat|pet coat|costume|dress|skirt|boots|shoes|pajamas?|apparel|clothes|clothing|scarf|life jacket|life vest|swimsuit|cape)\b/)) return ['apparel-style', 'title-wearable'];
  if (has(/\b(embroidered velcro badge|personalized tag|name tag|digital painting kit|wall art|poster)\b/)) return ['apparel-style', 'title-style'];

  // Explicit play products remain Toys even when they mention teeth cleaning or food rewards.
  if (has(/\b(snuffle|sniffing mat|puzzle toy|interactive toy|educational toy|iq toy|treat dispens(?:ing|er) toy|food dispensing toy|feeder toy|slow feeder toy|catapult feeder|reward machine|squeak|squeaky|frisbee|flying disc|tug toy|chew toy|dog toy|pet toy|toys|rolling ball|smart ball|teaser ball|play tunnel|bite resistant.*training)\b/)) return ['toys-play', 'title-use'];

  // Care tools are identified by their actual task, not generic words like "pet".
  if (has(/\b(groom|deshedd|dematt|hair remover|fur remover|lint roller|slicker brush|bath brush|pet brush|dog brush|cat brush|spray comb|pet comb|dog comb|clippers?|shampoo|paw cleaner|toothbrush|nail (clippers?|grinder|file|trimmer)|grooming hammock|grooming sling|pet towel|dog towel)\b/)) return ['grooming-care', 'title-use'];

  // Walking hardware outranks "vest" when the item is clearly a harness.
  if (has(/\b(harness|chest straps?|dog leash|pet leash|retractable leash|walking leash|lead rope|dog lead|pet lead|dog collars?|pet collars?|puppy collars?|traction rope|walking rope|muzzle)\b/)) return ['collars-leads-harnesses', 'title-form'];

  if (has(/\b(slow feeder|feeding bowl|food bowl|water bowl|pet bowl|dog bowl|cat bowl|automatic feeder|pet feeder|dog feeder|food dispenser|water dispenser|food mat|lick mat|feeding mat|drinking bowl|feeding spoon)\b/)) return ['bowls-feeding', 'title-use'];

  if (has(/\b(dog bed|pet bed|cat bed|sofa bed|calming bed|orthopedic bed|blanket|mattress|sleeping mat|cooling mat|warming mat|pet cushion|dog cushion|pet sofa|dog sofa|pet cot|dog cot|dog house|pet house|kennel mat|sleeping bag|crate mat|pillow case|pillowcase)\b/)) return ['beds-comfort', 'title-form'];

  if (has(/\b(ball|puzzle|tug|chew|toy|play)\b/)) return ['toys-play', 'title-generic'];
  if (has(/\b(bowl|feeder|feeding|food dispenser|water dispenser)\b/)) return ['bowls-feeding', 'title-generic'];
  if (has(/\b(bed|blanket|cushion|mattress)\b/)) return ['beds-comfort', 'title-generic'];
  if (has(/\b(leash|collar|harness)\b/)) return ['collars-leads-harnesses', 'title-generic'];

  const fallback = typeFallback.get(type);
  if (fallback) return [fallback, 'product-type'];
  return ['apparel-style', 'general-dog-lifestyle'];
}

const rows = audit.products.map((product) => {
  const [categoryHandle, reason] = classify(product);
  const category = categories[categoryHandle];
  const currentTag = product.primaryTags[0] || null;
  return {
    id: product.id,
    title: product.title,
    handle: product.handle,
    source: product.tags.includes('cj-ready') ? 'cj-ready' : 'legacy',
    oldTags: product.tags,
    oldProductType: product.productType,
    oldCategoryTags: product.primaryTags,
    oldCollections: product.currentHandles,
    categoryHandle,
    categoryTitle: category.title,
    categoryTag: category.tag,
    reason,
    tagChange: currentTag !== category.tag || product.primaryTags.length !== 1,
    typeChange: product.productType !== category.title,
    collectionChange: product.currentHandles.length !== 1 || product.currentHandles[0] !== categoryHandle,
  };
});

const counts = rows.reduce((result, row) => {
  result[row.categoryHandle] = (result[row.categoryHandle] || 0) + 1;
  return result;
}, {});

const plan = {
  generatedAt: new Date().toISOString(),
  totalProducts: rows.length,
  categoryCounts: counts,
  tagChanges: rows.filter((row) => row.tagChange).length,
  typeChanges: rows.filter((row) => row.typeChange).length,
  collectionChanges: rows.filter((row) => row.collectionChange).length,
  changedFromExistingTag: rows.filter((row) => row.oldCategoryTags.length === 1 && row.oldCategoryTags[0] !== row.categoryTag),
  rows,
};

writeFileSync(outputPath, `${JSON.stringify(plan, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({
  outputPath,
  totalProducts: plan.totalProducts,
  categoryCounts: plan.categoryCounts,
  tagChanges: plan.tagChanges,
  typeChanges: plan.typeChanges,
  collectionChanges: plan.collectionChanges,
  changedFromExistingTag: plan.changedFromExistingTag.length,
}, null, 2));
