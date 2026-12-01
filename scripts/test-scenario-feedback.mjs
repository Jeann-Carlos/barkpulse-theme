import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const values = new Map();
const localStorage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value)
};
const document = { dispatchEvent() {} };
class TestEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } }
const window = { localStorage };
window.window = window;

const context = vm.createContext({ window, document, Event: TestEvent, CustomEvent: TestEvent });
vm.runInContext(fs.readFileSync(new URL('../assets/scenario-matcher.js', import.meta.url), 'utf8'), context);

const matcher = window.PetPulseScenarioMatcher;
assert.equal(matcher.matchQuery('my dog eats too fast')[0]?.id, 's11', 'Conversational fast-eating searches should map to the slow-feeding situation');
assert.equal(matcher.matchQuery('fur gets on absolutely everything')[0]?.id, undefined, 'Unknown wording should not trigger a speculative situation');
assert.equal(matcher.matchQuery('sheds everywhere')[0]?.id, 's31', 'Common shedding language should map to the deshedding situation');
assert.equal(matcher.matchQuery('ordinary red collar').length, 0, 'Ordinary product searches must keep Shopify relevance untouched');
const product = {
  handle: 'test-bandana',
  title: 'Tiger Stripe Pet Bandana for Cats and Dogs',
  product_type: 'Apparel & Style',
  tags: ['pet bandana', 'bp-apparel'],
  variants: [{ available: true }]
};
const situation = { id: 's50', title: 'Special days need a comfortable outfit' };

const baseline = matcher.score(product, [situation], 'both');
assert.ok(baseline >= 18, 'A relevant product should qualify before voting');
assert.equal(matcher.saveVote(product.handle, situation.id, -1), true);
assert.equal(matcher.score(product, [situation], 'both'), -1, 'A negative vote should remove the product from this situation');
assert.equal(matcher.saveVote(product.handle, situation.id, 1), true);
assert.ok(matcher.score(product, [situation], 'both') >= 240, 'A positive vote should strongly boost the product');
assert.equal(matcher.suggestSituations(product, 6)[0].id, 's50', 'The positive situation should lead product-page suggestions');
assert.equal(matcher.saveVote(product.handle, situation.id, 0), true);
assert.equal(matcher.voteFor(product.handle, situation.id), 0, 'Repeating a selected vote can clear it');
const savedScenarioIds = matcher.voteableSituations(product).slice(0, 7).map(item => item.id);
savedScenarioIds.forEach(id => assert.equal(matcher.saveVote(product.handle, id, 1), true));
assert.deepEqual(
  [...matcher.suggestSituations(product, 3).map(item => item.id)].sort(),
  [...savedScenarioIds].sort(),
  'Every saved vote must stay reviewable even when it exceeds the suggestion limit'
);
savedScenarioIds.forEach(id => assert.equal(matcher.saveVote(product.handle, id, 0), true));
assert.deepEqual(
  [...matcher.suggestSituations(product, 6).map(item => item.id)],
  ['s50'],
  'An apparel tag alone must not pad a bandana with rain, warmth, or visibility claims'
);
assert.ok(matcher.voteableSituations(product).some(item => item.id === 's04'),
  'Shoppers must be able to correct a missed match beyond the automatic suggestions');

const plainBowl = {
  handle: 'plain-bowl', title: 'Stainless Steel Pet Bowl', product_type: 'Feeding',
  tags: ['bp-feeding'], variants: [{ available: true }]
};
assert.equal(matcher.suggestSituations(plainBowl, 6).length, 0, 'A generic bowl must not become a verified situation recommendation');
assert.deepEqual(
  [...matcher.reviewCandidates(plainBowl, 3).map(item => item.id)],
  ['s11', 's12', 's13'],
  'An unmatched feeding product should offer a short, category-relevant set of voting questions'
);
assert.ok(matcher.reviewCandidates(plainBowl, 3).every(item => item.unverified),
  'Voting questions must be identified as unverified');
assert.equal(matcher.score(plainBowl, [{ id: 's11', title: matcher.scenarios.s11.title }], 'both'), -1,
  'Displaying a voting question must not turn it into a recommendation');

const misleadingDescription = {
  handle: 'generic-collar',
  title: 'Classic Adjustable Pet Collar',
  product_type: 'Collars & Leads',
  tags: ['bp-walk', 'species-dog'],
  body_html: '<p>Ships with a reusable storage bag. Browse our grooming collection too.</p>',
  variants: [{ available: true }]
};
assert.equal(
  matcher.score(misleadingDescription, [{ id: 's10', title: 'Waste bags get left at home' }], 'dog'),
  -1,
  'A word in supplier copy must not cross the primary category gate'
);
assert.equal(matcher.speciesCompatible(misleadingDescription, 'cat'), false, 'Explicit dog tags must block cat-only results');
assert.equal(matcher.speciesFor(misleadingDescription), 'dog', 'A dog-only product should seek dog alternatives');
assert.deepEqual(
  [...matcher.suggestSituations(misleadingDescription, 6).map(item => item.id)],
  [],
  'A generic collar must not suggest pulling, harness escape, or night visibility without product evidence'
);
assert.equal(matcher.saveVote(misleadingDescription.handle, 's50', 1), true);
assert.equal(matcher.suggestSituations(misleadingDescription, 6)[0]?.id, 's50',
  'A shopper-added cross-category situation must remain visible after a positive vote');
assert.equal(matcher.saveVote(misleadingDescription.handle, 's50', 0), true);
assert.equal(matcher.speciesFor({
  handle: 'cat-harness', title: 'Cat Harness Leash Set', tags: ['bp-walk'], variants: [{ available: true }]
}), 'cat', 'A cat-only product should seek cat alternatives');
assert.equal(matcher.speciesFor(product), 'both', 'A product naming cats and dogs should keep both species');

const conflictingSpeciesData = {
  ...misleadingDescription,
  title: 'Dog Control Harness',
  tags: ['bp-walk', 'species-cat']
};
assert.equal(matcher.speciesCompatible(conflictingSpeciesData, 'dog'), true, 'A clear title should win over a conflicting imported species tag');
assert.equal(matcher.speciesCompatible(conflictingSpeciesData, 'cat'), false, 'A clear dog-only title should not enter cat results');

const birdHabitatProduct = {
  handle: 'bird-cage-lamp',
  title: 'Large Flight Bird Cage',
  product_type: 'Bird Cages & Habitats',
  tags: ['species-bird'],
  variants: [{ available: true }]
};
assert.equal(matcher.speciesCompatible(birdHabitatProduct, 'dog'), false, 'Bird-only imports must not leak into dog results');
assert.equal(matcher.speciesCompatible(birdHabitatProduct, 'cat'), false, 'Bird-only imports must not leak into cat results');
assert.equal(matcher.speciesCompatible(birdHabitatProduct, 'both'), false, 'The Both scope means dogs and cats, not birds');
assert.equal(matcher.speciesCompatible(birdHabitatProduct, 'bird'), true, 'Bird imports must qualify for the bird scope');
assert.equal(matcher.speciesFor(birdHabitatProduct), 'bird', 'Bird products must resolve to the bird recommendation scope');
assert.ok(
  matcher.suggestSituations(birdHabitatProduct, 6).every(item => item.id.startsWith('b')),
  'Bird products must receive only bird situations'
);
assert.ok(
  matcher.suggestSituations(birdHabitatProduct, 6).some(item => item.id === 'b16'),
  'Bird habitat products should invite habitat-fit voting'
);

const birdFeederProduct = {
  handle: 'easy-fill-bird-feeder',
  title: 'Easy Fill Hanging Bird Feeder with Water Cup',
  product_type: 'Bird Feeding & Watering',
  tags: ['species-bird', 'bird-feeding'],
  variants: [{ available: true }]
};
assert.ok(
  matcher.score(birdFeederProduct, [{ id: 'b01', title: 'Feeder is hard to refill' }], 'bird') >= 0,
  'A precise bird feeder title should qualify for the refill situation'
);
assert.equal(
  matcher.score(birdFeederProduct, [{ id: 'b06', title: 'Chewing toys wear out quickly' }], 'bird'),
  -1,
  'Bird feeding products must not cross into enrichment situations'
);
assert.equal(matcher.speciesCompatible(product, 'bird'), false, 'Dog-and-cat products must not leak into bird results');

const birdToy = {
  handle: 'parrot-straw-ball-toy',
  title: 'Parrot Toys Straw Ball Wooden Bird Cage Accessories',
  product_type: 'Bird Toys & Enrichment',
  tags: ['species-bird', 'bird-toys'],
  variants: [{ available: true }]
};
assert.ok(matcher.suggestSituations(birdToy, 6).some(item => item.id === 'b17'),
  'A product explicitly identified as a parrot toy should qualify for play-variety shopping');
assert.equal(matcher.score(birdFeederProduct, [{ id: 'b17', title: matcher.scenarios.b17.title }], 'bird'), -1,
  'A feeder must not enter bird play suggestions merely because it is a bird product');

const wildBirdFeeder = {
  handle: 'garden-bird-feeder',
  title: 'Outdoor Garden Hanging Bird Feeder',
  product_type: 'Bird Feeding & Watering',
  tags: ['species-bird', 'bird-feeding'],
  variants: [{ available: true }]
};
assert.equal(matcher.isWildBirdProduct(wildBirdFeeder), true, 'Outdoor feeders should use wild-bird needs');
assert.ok(matcher.suggestSituations(wildBirdFeeder, 6).some(item => item.id === 'w08'),
  'An outdoor bird feeder should qualify for the general visiting-bird feeding situation');
assert.ok(matcher.suggestSituations(wildBirdFeeder, 6).every(item => item.id.startsWith('w')),
  'Outdoor feeders must not ask shoppers about cage feeding or water dishes');
assert.ok(matcher.voteableSituations(wildBirdFeeder).every(item => item.id.startsWith('w')),
  'Manual voting choices for outdoor birds must not cross into companion-bird situations');
assert.ok(matcher.reviewCandidates(wildBirdFeeder, 3).every(item => item.id.startsWith('w')),
  'Outdoor bird voting questions must stay separate from companion-bird questions');
assert.ok(matcher.score(wildBirdFeeder, [{ id: 'w01', title: matcher.scenarios.w01.title }], 'bird') >= 0,
  'Outdoor feeder refills should have a relevant match');
assert.equal(matcher.score(wildBirdFeeder, [{ id: 'b01', title: matcher.scenarios.b01.title }], 'bird'), -1,
  'An outdoor feeder must not rank for companion-bird feeding needs');
assert.equal(matcher.score(birdFeederProduct, [{ id: 'w01', title: matcher.scenarios.w01.title }], 'bird'), -1,
  'A cage feeder must not rank for outdoor feeder needs');
assert.equal(matcher.isWildBirdProduct({ ...wildBirdFeeder, title: 'Outdoor Parrot Cage Feeder' }), false,
  'Explicit companion-bird products should not be treated as wild-bird gear');

const weakDescriptionOnly = {
  handle: 'generic-feeder',
  title: 'Pet Feeding Accessory',
  product_type: 'Bowls & Feeding',
  tags: ['bp-feeding'],
  body_html: '<p>Use this with a portable bowl on trips.</p>',
  variants: [{ available: true }]
};
assert.equal(
  matcher.score(weakDescriptionOnly, [{ id: 's14', title: 'Meals need to travel too' }], 'both'),
  -1,
  'One description-only phrase is not enough evidence'
);

const preciseDescriptionOnly = {
  handle: 'hands-free-leash',
  title: 'Adjustable Hands Free Dog Leash',
  product_type: 'Collars & Leads',
  tags: ['bp-walk'],
  body_html: '<p>The running belt includes a waist bag for treats and keys.</p>',
  variants: [{ available: true }]
};
assert.ok(
  matcher.score(preciseDescriptionOnly, [{ id: 's06', title: 'Training treats are hard to reach' }], 'dog') >= 0,
  'A decisive, situation-specific phrase may qualify from the supplier description'
);
const shopifyProductJson = {
  handle: preciseDescriptionOnly.handle,
  title: preciseDescriptionOnly.title,
  type: preciseDescriptionOnly.product_type,
  tags: preciseDescriptionOnly.tags,
  description: preciseDescriptionOnly.body_html,
  variants: preciseDescriptionOnly.variants
};
assert.equal(
  matcher.score(shopifyProductJson, [{ id: 's06', title: 'Training treats are hard to reach' }], 'dog'),
  matcher.score(preciseDescriptionOnly, [{ id: 's06', title: 'Training treats are hard to reach' }], 'dog'),
  'Shopify product-page JSON and catalog JSON must produce the same situation score'
);
assert.ok(
  matcher.suggestSituations(shopifyProductJson, 6).some(item => item.id === 's06'),
  'Product-page voting must surface situation evidence found in Shopify description fields'
);

const costumeScarf = {
  handle: 'costume-scarf',
  title: 'Christmas Triangle Pet Towel Scarf',
  product_type: 'Apparel & Style',
  tags: ['bp-apparel'],
  variants: [{ available: true }]
};
assert.equal(
  matcher.score(costumeScarf, [{ id: 's04', title: 'Rain turns every walk muddy' }], 'both'),
  -1,
  'A decorative scarf called a towel must not be mistaken for wet-weather gear'
);

const staleAuditTag = {
  handle: 'ordinary-collar',
  title: 'Bohemian Pet Collar',
  product_type: 'Collars & Leads',
  tags: ['bp-walk', 'need-s01', 'needs-audited-v1'],
  body_html: '<p>A colorful everyday collar.</p>',
  variants: [{ available: true }]
};
assert.equal(
  matcher.score(staleAuditTag, [{ id: 's01', title: 'Pulls through every walk' }], 'both'),
  -1,
  'A stale imported need tag cannot create a match without current product evidence'
);

const coverageProducts = [
  { handle: 'walk-only', title: 'No Pull Front Clip Dog Harness', product_type: 'Harnesses', tags: ['bp-walk'], variants: [{ available: true }] },
  { handle: 'treat-only', title: 'Training Treat Pouch Waist Bag', product_type: 'Collars & Leads', tags: ['bp-walk'], variants: [{ available: true }] },
  { handle: 'second-walk', title: 'Anti Pull Control Dog Harness', product_type: 'Harnesses', tags: ['bp-walk'], variants: [{ available: true }] }
];
const coverageReasons = [
  { id: 's01', title: 'Pulls through every walk' },
  { id: 's06', title: 'Training treats are hard to reach' }
];
const coveredHandles = matcher.rank(coverageProducts, coverageReasons, 'dog', 2).map(item => item.handle);
assert.ok(coveredHandles.includes('treat-only'), 'Ranking must cover a second selected situation before repeating the first');
const completeCoverage = matcher.coverage(coverageProducts, coverageReasons, 'dog');
assert.deepEqual(
  completeCoverage.map(item => [item.id, item.matchCount]),
  [['s01', 2], ['s06', 1]],
  'Coverage accounting must report how many verified products support each selected situation'
);
assert.equal(
  matcher.coverage(coverageProducts, [{ id: 's02', title: 'Backs out of the harness' }], 'dog')[0].matchCount,
  0,
  'Coverage accounting must expose selected situations with no verified product match'
);

const repetitiveProducts = [
  { handle: 'harness-a', title: 'Personalized Dog Harness No Pull Reflective Breathable Adjustable Vest', product_type: 'Harnesses', tags: ['bp-walk'], variants: [{ available: true }] },
  { handle: 'harness-b', title: 'Personalized Dog Harness No Pull Reflective Adjustable Breathable Vest', product_type: 'Harnesses', tags: ['bp-walk'], variants: [{ available: true }] },
  { handle: 'front-clip', title: 'Front Clip Control Walking Harness', product_type: 'Harnesses', tags: ['bp-walk'], variants: [{ available: true }] }
];
const diverseHandles = matcher.rank(repetitiveProducts, [coverageReasons[0]], 'dog', 2).map(item => item.handle);
assert.ok(diverseHandles.includes('front-clip'), 'Near-identical supplier listings should not crowd out a distinct option');

const broadMultiMatch = {
  handle: 'everything-harness',
  title: 'No Pull Reflective Dog Harness with Training Treat Pouch',
  product_type: 'Harnesses',
  tags: ['bp-walk'],
  variants: [{ available: true }]
};
const dedicatedWalkProducts = [
  broadMultiMatch,
  { handle: 'dedicated-control', title: 'Front Clip No Pull Control Harness', product_type: 'Harnesses', tags: ['bp-walk'], variants: [{ available: true }] },
  { handle: 'dedicated-pouch', title: 'Training Treat Pouch Waist Bag', product_type: 'Treat Pouches', tags: ['bp-walk'], variants: [{ available: true }] }
];
const dedicatedHandles = matcher.rank(dedicatedWalkProducts, coverageReasons, 'dog', 3).map(item => item.handle);
assert.equal(
  matcher.rank(dedicatedWalkProducts, coverageReasons, 'dog', 1)[0]?.handle,
  'everything-harness',
  'When only one slot is available, the setup should choose the strongest product that covers both selected situations'
);
assert.ok(dedicatedHandles.includes('dedicated-control'), 'A multi-purpose top result must not suppress a dedicated option for the first situation');
assert.ok(dedicatedHandles.includes('dedicated-pouch'), 'A multi-purpose top result must not suppress a dedicated option for the second situation');
const setupPlan = matcher.plan(dedicatedWalkProducts, coverageReasons, 'dog', 3);
assert.deepEqual(
  [...setupPlan[0].reasonIds].sort(),
  ['s01', 's06'],
  'The detailed setup plan must expose which situations each recommendation covers'
);
assert.equal(
  setupPlan.filter(item => item.essential).length,
  1,
  'A single multi-purpose product should be the complete essential setup when it covers every selected situation'
);
const splitSetupPlan = matcher.plan(coverageProducts, coverageReasons, 'dog', 3);
assert.equal(
  splitSetupPlan.filter(item => item.essential).length,
  2,
  'The essential setup should include two products when no single product covers both selected situations'
);

const scenarioReason = id => ({ id, title: matcher.scenarios[id].title });
const catalogToy = (handle, title) => ({
  handle, title, product_type: 'Toys & Enrichment',
  tags: ['bp-toys', 'species-cat', 'need-s41', 'need-s45'],
  variants: [{ available: true }]
});
const ordinaryInteractiveToy = catalogToy('catnip-pillow', 'Interactive Catnip Pillow for Cats');
assert.equal(matcher.score(ordinaryInteractiveToy, [scenarioReason('s41')], 'cat'), -1,
  'An interactive toy is not necessarily usable when a pet is home alone');
const autonomousToy = catalogToy('automatic-cat-ball', 'Automatic Motion Activated Cat Ball Toy');
assert.ok(matcher.score(autonomousToy, [scenarioReason('s41')], 'cat') >= 0,
  'An automatic motion-activated toy should still support independent play');
const genericKittenToy = catalogToy('kitten-tunnel', 'Kitten Tunnel Cat Toy');
assert.equal(matcher.score(genericKittenToy, [scenarioReason('s45')], 'cat'), -1,
  'Mentioning a kitten alone does not make a toy suitable for teething');
const teethingToy = catalogToy('kitten-chew', 'Kitten Teething Chew Toy');
assert.ok(matcher.score(teethingToy, [scenarioReason('s45')], 'cat') >= 0,
  'A toy explicitly made for teething must remain selectable');
const ordinaryHandledLeash = {
  handle: 'retractable-leash', title: 'Retractable Dog Leash with Handle',
  product_type: 'Collars & Leads', tags: ['bp-walk', 'species-dog'],
  body_html: '<p>Easy control handle for everyday walks.</p>', variants: [{ available: true }]
};
assert.equal(matcher.score(ordinaryHandledLeash, [scenarioReason('s09')], 'dog'), -1,
  'A generic leash handle does not establish suitability for tense sidewalks');
const trafficLeash = { ...ordinaryHandledLeash, handle: 'traffic-leash', title: 'Short Traffic Control Dog Leash' };
assert.ok(matcher.score(trafficLeash, [scenarioReason('s09')], 'dog') >= 0,
  'A short traffic-control leash should remain selectable');

const stuffedDescription = {
  handle: 'stuffed-description',
  title: 'Standard Pet Harness',
  product_type: 'Harnesses',
  tags: ['bp-walk'],
  body_html: '<p>No pull anti pull control front clip no pull anti pull control front clip.</p>',
  variants: [{ available: true }]
};
const preciseTitle = {
  handle: 'precise-title',
  title: 'Front Clip No Pull Dog Harness',
  product_type: 'Harnesses',
  tags: ['bp-walk'],
  body_html: '<p>Adjustable walking equipment.</p>',
  variants: [{ available: true }]
};
assert.equal(
  matcher.rank([stuffedDescription, preciseTitle], [coverageReasons[0]], 'dog', 1)[0]?.handle,
  'precise-title',
  'Repeated supplier-description keywords must not outrank precise title evidence'
);

assert.equal(
  matcher.rank([preciseTitle], [coverageReasons[0], coverageReasons[0]], 'dog', 4).map(item => item.handle).join(','),
  'precise-title',
  'Duplicate selected situations and duplicate products must collapse deterministically'
);

const catalogueFixtures = JSON.parse(fs.readFileSync(new URL('./fixtures/situation-catalogue-products.json', import.meta.url), 'utf8')).products;
const actual = prefix => {
  const found = catalogueFixtures.find(item => item.handle.startsWith(prefix));
  assert.ok(found, `Missing actual catalogue fixture: ${prefix}`);
  return found;
};
const mustFit = (prefix, id) => {
  const item = actual(prefix);
  assert.ok(matcher.evaluate(item, [scenarioReason(id)], matcher.speciesFor(item)).matched,
    `Actual catalogue evidence must support ${id}: ${item.title}`);
};
mustFit('retractable-dual-pet', 's05');
mustFit('portable-pet-for-water', 's14');
mustFit('double-layer-litter', 's39');
mustFit('double-layer-litter', 's40');
mustFit('automatic-bird-feeder', 'b01');
mustFit('pet-dog-sofa-bed', 's25');
mustFit('chew-toys-teeth', 's43');
mustFit('pet-nail-clippers-cat', 's35');
mustFit('pet-parents-pads', 's39');

for (const prefix of ['rolling-dragon', 'cat-daily-necessities-cat-litter-pad']) {
  const item = actual(prefix);
  assert.equal(matcher.score(item, [scenarioReason('s39')], 'cat'), -1,
    'The ambiguous supplier phrase "litter pad" must not label a sleeping product or an unverified pad for cleanup');
}
const stuffedLitterBed = {
  ...actual('double-layer-litter'),
  body_html: '<p>A soft warm sleeping bed. Includes no litter-trapping layer.</p>'
};
assert.equal(matcher.score(stuffedLitterBed, [scenarioReason('s39')], 'cat'), -1,
  'A keyword-stuffed litter/bed title needs separate functional evidence before overriding a conflicting use');

const escapedCover = {
  handle: 'escaped-washable-cover', title: 'Pet Resting Mat',
  tags: ['bp-comfort'], product_type: 'Beds & Comfort', variants: [{ available: true }],
  body_html: '<p>Wash the removable&amp;amp;nbsp;cover on a delicate cycle.</p>'
};
assert.ok(matcher.score(escapedCover, [scenarioReason('s25')], 'both') >= 0,
  'Double-escaped HTML spaces must preserve an explicit removable-cover feature');
escapedCover.body_html = '<p>The mat can be machine&#xA0;washed.</p>';
assert.ok(matcher.score(escapedCover, [scenarioReason('s25')], 'both') >= 0,
  'Numeric nonbreaking spaces must preserve specific washing evidence');
escapedCover.body_html = '<p>Store near a coverless basket and a washing machine.</p>';
assert.equal(matcher.score(escapedCover, [scenarioReason('s25')], 'both'), -1,
  'Controlled noun folding must not use substrings or generic washing words as fit evidence');
for (const body of ['Do not machine wash. No removable cover.', 'The mat cannot be machine washed.', 'Supplied without a removable cover.']) {
  escapedCover.body_html = `<p>${body}</p>`;
  assert.equal(matcher.score(escapedCover, [scenarioReason('s25')], 'both'), -1,
    'Explicitly negated washing/cover features must not become positive fit evidence');
}

const miscodedToy = actual('pet-toys-interactive-cat-toy-electric-mouse-car');
assert.equal(matcher.score(miscodedToy, [scenarioReason('s41')], 'cat'), -1,
  'A real toy misfiled under Travel must be fixed in the catalogue, not by weakening the category gate');
assert.ok(matcher.score({ ...miscodedToy, tags: ['bp-toys', 'species-cat'], product_type: 'Toys & Play' },
  [scenarioReason('s41')], 'cat') >= 0, 'The automatic toy should qualify once its actual category is corrected');

const winterHammock = {
  handle: 'winter-fleece-hammock', title: 'Winter Fleece Cat Hammock',
  tags: ['bp-comfort', 'need-s24'], product_type: 'Beds & Comfort',
  body_html: '<p>A warm lambskin resting spot.</p>', variants: [{ available: true }]
};
assert.equal(matcher.score(winterHammock, [scenarioReason('s24')], 'cat'), -1,
  'A warm hammock and a stale imported need tag do not establish cooling suitability');
assert.ok(matcher.score({ ...winterHammock, title: 'Breathable Summer Cat Hammock' }, [scenarioReason('s24')], 'cat') >= 0,
  'Explicit breathable summer construction should remain eligible');
const durableBed = { ...winterHammock, handle: 'durable-bed', title: 'Durable Pet Bed', tags: ['bp-comfort', 'need-s28'] };
assert.equal(matcher.score(durableBed, [scenarioReason('s28')], 'cat'), -1,
  'Durability alone must not claim resistance to chewing');
assert.ok(matcher.score({ ...durableBed, title: 'Bite Resistant Durable Pet Bed' }, [scenarioReason('s28')], 'cat') >= 0,
  'A specific bite-resistance feature should remain eligible');
const noSpillBowl = { handle: 'no-spill-bowl', title: 'No Spill Cat Bowl', tags: ['bp-feeding'], product_type: 'Feeding', variants: [{ available: true }] };
assert.ok(matcher.score(noSpillBowl, [scenarioReason('s13')], 'cat') >= 0,
  'No spill is an affirmative product feature, not a negation of suitability');
assert.ok(matcher.score(noSpillBowl, [scenarioReason('s15')], 'cat') >= 0,
  'A no-spill bowl can support a tidier feeding area');

console.log('Scenario feedback tests passed, including 11 actual catalogue evidence fixtures.');
// Full catalogue checks deliberately live in audit-situation-catalogue.mjs.
// A failed assertion, partial page or HTTP failure must never become a skipped test.
