import fs from 'node:fs';
import vm from 'node:vm';

const values = new Map();
const window = {
  localStorage: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  }
};
window.window = window;
const document = { dispatchEvent() {} };
class TestEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } }
const context = vm.createContext({ window, document, Event: TestEvent, CustomEvent: TestEvent });
vm.runInContext(fs.readFileSync(new URL('../assets/scenario-matcher.js', import.meta.url), 'utf8'), context);

const [collection = 'collars-leads-harnesses', species = 'dog', limit = '4', ...scenarioIds] = process.argv.slice(2);

if (collection === 'synthetic') {
  const mk = (handle, title, tags) => ({ handle, title, tags: [...tags, 'needs-audited-v1'], variants: [{ available: true }], available: true });
  const products = [
    mk('h1', 'Dog Harness No Pull Reflective Breathable Adjustable', ['need-s01', 'bp-walk']),
    mk('h2', 'Dog Harness No Pull Reflective Breathable Adjustable Vest', ['need-s01', 'bp-walk']),
    mk('h3', 'Dog Harness No Pull Reflective Breathable Adjustable Custom', ['need-s01', 'bp-walk']),
    mk('h4', 'Dog Harness No Pull Reflective Breathable Adjustable Pet', ['need-s01', 'bp-walk']),
    mk('lead1', 'Training Lead with Control Handle', ['need-s01', 'bp-walk']),
    mk('lead2', 'Long Line Lead for Walks with Control Grip', ['need-s01', 'bp-walk'])
  ];
  const reasons = [
    { id: 's01', title: window.PetPulseScenarioMatcher.scenarios.s01?.title || 's01' }
  ];
  const plan = window.PetPulseScenarioMatcher.plan(products, reasons, 'dog', 4);
  console.log('synthetic plan:');
  plan.forEach((item, index) => console.log(`${index + 1}. [${item.essential ? 'E' : ' '}] ${item.product.title}`));
  console.log('--- diagnostics:');
  products.forEach(product => {
    const evaluation = window.PetPulseScenarioMatcher.evaluate(product, reasons, 'dog');
    console.log(`${product.handle}: matched=${evaluation.matched} score=${evaluation.score} reasons=${Object.keys(evaluation.reasonScores).join(',') || 'none'}`);
  });
  process.exit(0);
}

const reasons = (scenarioIds.length ? scenarioIds : ['s02', 's01']).map(id => ({
  id,
  title: window.PetPulseScenarioMatcher.scenarios[id]?.title || id
}));
const products = [];
for (let page = 1; page <= 8; page += 1) {
  const response = await fetch(`http://127.0.0.1:9292/collections/${collection}/products.json?limit=250&page=${page}`);
  if (!response.ok) throw new Error(`Collection returned ${response.status}`);
  const batch = (await response.json()).products || [];
  products.push(...batch);
  if (batch.length < 250) break;
}

const tokens = title => String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(word => word.length > 2);
const similarity = (a, b) => {
  const setA = new Set(tokens(a));
  const setB = new Set(tokens(b));
  const union = new Set([...setA, ...setB]);
  let overlap = 0;
  union.forEach(word => { if (setA.has(word) && setB.has(word)) overlap += 1; });
  return union.size ? overlap / union.size : 0;
};

const plan = window.PetPulseScenarioMatcher.plan(products, reasons, species, Number(limit));
console.log(`collection=${collection} species=${species} limit=${limit} reasons=${reasons.map(r => r.id).join(',')}`);
plan.forEach((item, index) => {
  console.log(`${index + 1}. [${item.essential ? 'E' : ' '}] ${item.product.title}`);
});
console.log('--- pairwise title similarity (Jaccard):');
for (let i = 0; i < plan.length; i += 1) {
  for (let j = i + 1; j < plan.length; j += 1) {
    const sim = similarity(plan[i].product.title, plan[j].product.title);
    if (sim >= 0.35) console.log(`  ${i + 1}<->${j + 1}: ${sim.toFixed(2)}`);
  }
}
