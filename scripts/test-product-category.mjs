import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyProductCategory as classify } from './petpulse-product-category.mjs';

const fixtures = JSON.parse(readFileSync(new URL('./fixtures/product-category-products.json', import.meta.url), 'utf8')).products;
for (const product of fixtures) {
  assert.equal(classify(product.title, { species: 'cat', description: product.description }), product.expectedImportCategory,
    `Wrong classification for actual supplier evidence: ${product.title}`);
}
assert.equal(classify('Cat litter'), null, 'An ambiguous translated title must not default to Cleanup');
assert.equal(classify('Cat bed', { species: 'cat', description: 'Warm cloth nest.' }), 'Beds & Comfort');
assert.equal(classify('Pet Car Seat Bed with Safety Belt'), 'Travel', 'A dedicated car seat retains its travel purpose');
assert.equal(classify('Pet Grooming Hammock with Nail Clippers'), 'Grooming & Care', 'Care use takes priority over the hammock form');
assert.equal(classify('Reflective Dog Vest Harness'), 'Walk & Explore — Harnesses', 'A vest harness is not a T-shirt');
assert.equal(classify('Cat litter box with tray and mat'), 'Waste & Cleanup');
assert.equal(classify('Cat Litter Mat', { description: 'Traps litter with a waterproof EVA layer.' }), 'Waste & Cleanup');
assert.equal(classify('Cat Carrier Travel Backpack'), 'Travel');
assert.equal(classify('Removable Pet Cushion'), 'Beds & Comfort');
assert.equal(classify('Pet Bandana'), 'Style & Personalized');
assert.equal(classify('Automatic Bird Feeder', { species: 'bird' }), 'Bird Feeding & Watering');
assert.equal(classify('Parrot Travel Cage', { species: 'bird' }), 'Bird Travel & Handling');
assert.equal(classify('Parrot Climbing Rope', { species: 'bird' }), 'Bird Perches & Stands');
assert.equal(classify('Unidentified product', { species: 'bird' }), null);
console.log('Importer category checks passed: 33 actual supplier records, uncertain translations, functional precedence and bird scope.');
