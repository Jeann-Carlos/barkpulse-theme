import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditNeeds, needTags } from './petpulse-needs.mjs';

const ordinaryCollar = auditNeeds({
  tag: 'bp-walk',
  title: 'Bohemian Pet Collar',
  descriptionText: 'A colorful collar supplied in a controlled production process.'
});
assert.equal(ordinaryCollar.matches.includes('s01'), false, 'One description word cannot imply pull control');

const noPullHarness = auditNeeds({
  tag: 'bp-walk',
  title: 'Reflective No Pull Front Clip Dog Harness',
  descriptionText: 'Adjustable walking vest.'
});
assert.equal(noPullHarness.matches.includes('s01'), true, 'Strong title evidence should assign the pull-control need');

const travelBottle = auditNeeds({
  tag: 'bp-travel',
  title: 'Portable Dog Water Bottle',
  descriptionText: 'Includes a portable bowl and food container for travel.'
});
assert.equal(travelBottle.matches.includes('s14'), true, 'Two supporting terms can corroborate a need');

const wrongCategory = auditNeeds({
  tag: 'bp-walk',
  title: 'Portable Bowl and Food Container',
  descriptionText: 'Useful while traveling.'
});
assert.equal(wrongCategory.matches.includes('s14'), false, 'Category eligibility remains a hard gate');
assert.equal(ordinaryCollar.evaluatedCount, 50, 'Every product must still be checked against all 50 needs');
assert.deepEqual(needTags(noPullHarness).includes('need-s01'), true);

const fixtures = JSON.parse(readFileSync(new URL('./fixtures/situation-catalogue-products.json', import.meta.url), 'utf8')).products;
for (const [prefix, expected] of [
  ['retractable-dual-pet', 's05'], ['portable-pet-for-water', 's14'],
  ['double-layer-litter', 's39'], ['double-layer-litter', 's40'],
  ['pet-dog-sofa-bed', 's25'], ['chew-toys-teeth', 's43'],
  ['pet-nail-clippers-cat', 's35'], ['pet-parents-pads', 's39']
]) {
  const item = fixtures.find(product => product.handle.startsWith(prefix));
  assert.ok(item, `Missing real-product fixture ${prefix}`);
  const result = auditNeeds({ title: item.title, tag: item.tags.find(tag => tag.startsWith('bp-')), descriptionText: item.body_html });
  assert.ok(result.matches.includes(expected), `Import classifier should recognize real evidence for ${item.title} / ${expected}`);
}
assert.equal(auditNeeds({ tag: 'bp-feeding', title: 'Ordinary feeding accessory', descriptionText: 'Use with a portable bowl on trips.' }).matches.includes('s14'), false,
  'One incidental portable-bowl phrase in supplier copy must remain insufficient');
assert.equal(auditNeeds({ tag: 'bp-comfort', title: 'Pet Sleeping Mat', descriptionText: 'Do not machine wash. Supplied without a removable cover.' }).matches.includes('s25'), false,
  'Explicitly negated features must not be assigned as import need tags');
assert.equal(auditNeeds({ tag: 'bp-comfort', title: 'Durable Winter Cat Hammock', descriptionText: 'Warm fleece resting spot.' }).matches.some(id => id === 's24' || id === 's28'), false,
  'Import needs must require actual cooling and chew-resistance features, not the hammock form or durability adjective');
assert.equal(auditNeeds({ tag: 'bp-toys', title: 'Interactive Kitten Toy', descriptionText: 'Play together with a wand.' }).matches.some(id => id === 's41' || id === 's45'), false,
  'Interactive and kitten alone must not imply independent play or teething use');

console.log('Need classifier tests passed.');
