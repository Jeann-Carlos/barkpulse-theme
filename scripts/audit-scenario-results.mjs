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

const [collection = 'apparel-style', species = 'dog', ...scenarioIds] = process.argv.slice(2);
const reasons = (scenarioIds.length ? scenarioIds : ['s03', 's04']).map(id => ({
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

const ranked = window.PetPulseScenarioMatcher.rank(products, reasons, species, 8);
ranked.forEach((product, index) => {
  const evaluation = window.PetPulseScenarioMatcher.evaluate(product, reasons, species);
  const matches = Object.entries(evaluation.reasonScores).map(([id, result]) => (
    `${id}:${result.confidence}:${result.source}:${result.evidence.map(item => `${item.term}@${item.field}`).join('|')}`
  ));
  console.log(`${index + 1}. ${product.title}\n   ${product.handle}\n   score=${evaluation.score} ${matches.join(' ')}`);
});
