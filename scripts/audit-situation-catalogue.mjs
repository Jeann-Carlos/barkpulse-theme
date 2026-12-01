import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { readCatalogue, downloadCatalogue } from './lib/catalogue-source.mjs';

const args = process.argv.slice(2);
const argument = name => {
  const index = args.indexOf(name);
  if (index === -1) return null;
  assert.ok(args[index + 1] && !args[index + 1].startsWith('--'), `${name} needs a value`);
  return args[index + 1];
};
const snapshotPath = argument('--snapshot');
const snapshot = snapshotPath ? await readCatalogue(snapshotPath)
  : await downloadCatalogue(argument('--url') || 'http://127.0.0.1:9292/');
const code = await readFile(new URL('../assets/scenario-matcher.js', import.meta.url), 'utf8');
const window = { localStorage: { getItem() { return null; } } };
const context = vm.createContext({ window, document: { dispatchEvent() {} }, Event: class {} });
vm.runInContext(code, context);
const matcher = window.PetPulseScenarioMatcher;
const baselinePath = argument('--baseline');
const baseline = baselinePath ? JSON.parse(await readFile(baselinePath, 'utf8')) : null;
const previous = new Map((baseline?.rows || []).map(row => [row.handle, row]));
if (baseline) {
  assert.equal(previous.size, snapshot.products.length, 'A before/after comparison needs exactly the same catalogue');
  assert.ok(snapshot.products.every(product => previous.has(product.handle)), 'Baseline product handles differ');
}

const rows = snapshot.products.map(product => {
  const species = matcher.speciesFor(product);
  const wildBird = matcher.isWildBirdProduct(product);
  const suggested = [...matcher.suggestSituations(product, 75).map(situation => situation.id)];
  const questions = [...matcher.reviewCandidates(product, 3).map(situation => situation.id)];
  const prefix = species === 'bird' ? wildBird ? 'w' : 'b' : 's';
  assert.ok([...suggested, ...questions].every(id => matcher.scenarios[id] && id.startsWith(prefix)),
    `Situation crossed the product's animal/context: ${product.handle}`);
  assert.equal(new Set(suggested).size, suggested.length, `Duplicate suggestion: ${product.handle}`);
  assert.ok(suggested.length || questions.length, `No relevant voting questions for unmatched product: ${product.handle}`);
  const before = previous.get(product.handle)?.suggested || [];
  const added = suggested.filter(id => !before.includes(id));
  const removed = before.filter(id => !suggested.includes(id));
  const evidence = Object.fromEntries(suggested.map(id => {
    const result = matcher.evaluate(product, [{ id }], species, { ignoreAvailability: true }).reasonScores[id];
    assert.ok(result?.evidence.length, `Suggestion without product evidence: ${product.handle} / ${id}`);
    return [id, { confidence: result.confidence, source: result.source, terms: result.evidence }];
  }));
  return {
    handle: product.handle, title: product.title, type: product.product_type,
    species, wildBird, available: product.variants?.some(variant => variant.available === true) || false,
    suggested, questions, evidence,
    ...(baseline ? { previous: before, added, removed } : {})
  };
});
const unmatchedByType = {};
for (const row of rows.filter(row => !row.suggested.length)) unmatchedByType[row.type || 'Uncategorized'] = (unmatchedByType[row.type || 'Uncategorized'] || 0) + 1;
const report = {
  checkedAt: new Date().toISOString(), sourceCheckedAt: snapshot.checkedAt,
  source: snapshotPath || snapshot.source, matcherSha256: createHash('sha256').update(code).digest('hex'),
  complete: true, total: rows.length,
  withoutSuggestions: rows.filter(row => !row.suggested.length).length,
  availableProducts: rows.filter(row => row.available).length,
  companionBirds: rows.filter(row => row.species === 'bird' && !row.wildBird).length,
  wildBirds: rows.filter(row => row.wildBird).length,
  unmatchedByType,
  ...(baseline ? {
    baseline: baselinePath,
    newlyMatched: rows.filter(row => !row.previous.length && row.suggested.length).length,
    removedMatches: rows.reduce((sum, row) => sum + row.removed.length, 0),
    changedProducts: rows.filter(row => row.added.length || row.removed.length).length
  } : {}),
  rows
};
const outputPath = argument('--output');
if (outputPath) await writeFile(outputPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ ...report, rows: undefined }, null, 2));
