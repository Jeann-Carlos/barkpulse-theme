// Read-only shortlist for manual species-fit review. A title alone cannot
// establish compatibility, so this script never changes Shopify product data.
const base = process.argv[2] || 'http://127.0.0.1:9292';
const products = [];

for (let page = 1; page <= 50; page += 1) {
  const response = await fetch(`${base}/products.json?limit=250&page=${page}`);
  if (!response.ok) throw new Error(`Catalog page ${page} returned ${response.status}`);
  const batch = (await response.json()).products || [];
  products.push(...batch);
  if (batch.length < 250) break;
}

const has = (title, words) => words.test(String(title || ''));
const catWords = /\b(cat|cats|kitten|kittens|feline)\b/i;
const dogWords = /\b(dog|dogs|puppy|puppies|canine)\b/i;
const tags = product => new Set(
  (Array.isArray(product.tags) ? product.tags : String(product.tags || '').split(','))
    .map(tag => String(tag).trim().toLowerCase())
);

const review = products.filter(product => {
  const productTags = tags(product);
  return productTags.has('species-cat') && has(product.title, dogWords) && !has(product.title, catWords);
});

console.log(`Checked ${products.length} storefront products.`);
console.log(`${review.length} cat-tagged listings have dog-only wording in the title; review images, variants, and supplier details before changing tags.`);
review.forEach(product => console.log(`${product.handle}\t${product.title}`));
