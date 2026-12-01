/**
 * Structural test for the BlogPosting + BreadcrumbList branch in
 * snippets/rt-structured-data.liquid.
 *
 * The dev store has no published articles, so the article branch cannot be
 * exercised through the dev renderer. This test extracts the raw branch and
 * proves the emitted JSON parses and carries the expected keys in the shapes
 * its conditionals can produce:
 *   A) every optional field present (author, tags, blog, image)
 *   B) every optional field absent
 *
 * Run: node scripts/test-article-schema.mjs
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = readFileSync(
  fileURLToPath(new URL('../snippets/rt-structured-data.liquid', import.meta.url)),
  'utf8'
);

const start = src.indexOf("{%- elsif request.page_type == 'article'");
const end = src.indexOf("{%- elsif request.page_type == 'page'");
if (start < 0 || end < 0 || end <= start) {
  console.error('FAIL: could not locate the article branch boundaries');
  process.exit(1);
}
const branch = src.slice(start, end);

function extractScripts(text) {
  const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  const out = [];
  let m;
  while ((m = re.exec(text))) out.push(m[1]);
  return out;
}

function render(text, keepOptional, crumbPosition) {
  let out = text;
  if (!keepOptional) {
    // Drop the optional blocks WITH their content, as Liquid would at runtime.
    out = out.replace(/\{%-?\s*if[^%]*?-?%\}[\s\S]*?\{%-?\s*endif\s*-?%\}/g, '');
  }
  // Remove every remaining Liquid statement tag. In keepOptional mode this
  // keeps the guarded lines, i.e. the "all optional fields present" shape.
  out = out.replace(/\{%-?\s*(?:if|endif|assign)[^%]*?-?%\}/g, '');
  // Value outputs: the crumb-position token first (renders as a bare number)…
  out = out.replace(/\{\{\s*ld_crumb_position\s*\|\s*plus:\s*1\s*\}\}/g, String(crumbPosition));
  // …then every remaining output as a quoted sentinel.
  out = out.replace(/\{\{[^}]*\}\}/g, '"S"');
  return out;
}

let failures = 0;
function check(label, cond, detail) {
  if (cond) {
    console.log('  ok  ' + label);
  } else {
    failures += 1;
    console.log('FAIL  ' + label + (detail ? ' — ' + detail : ''));
  }
}

for (const mode of [
  { name: 'A (author, tags, blog, image present)', keepOptional: true, crumbPosition: 3 },
  { name: 'B (all optional fields absent)', keepOptional: false, crumbPosition: 2 },
]) {
  console.log('Mode ' + mode.name);
  const parts = extractScripts(render(branch, mode.keepOptional, mode.crumbPosition));
  check('two JSON-LD scripts extracted', parts.length === 2, 'found ' + parts.length);
  if (parts.length !== 2) continue;

  let docs;
  try {
    docs = parts.map((p) => JSON.parse(p));
  } catch (err) {
    check('both scripts parse as JSON', false, err.message);
    console.log(parts.join('\n----\n'));
    continue;
  }
  check('both scripts parse as JSON', true);

  const [post, crumbs] = docs;
  check('script 1 is a BlogPosting', post['@type'] === 'BlogPosting', post['@type']);
  check('headline present', post.headline === 'S');
  check('datePublished present', post.datePublished === 'S');
  check('dateModified present', post.dateModified === 'S');
  check('publisher is an Organization', !!post.publisher && post.publisher['@type'] === 'Organization');
  check('description present', post.description === 'S');

  for (const key of ['author', 'keywords', 'isPartOf', 'image']) {
    check(
      'mode ' + (mode.keepOptional ? 'keeps' : 'omits') + ' "' + key + '"',
      mode.keepOptional ? post[key] !== undefined : post[key] === undefined,
      JSON.stringify(post[key])
    );
  }

  check('script 2 is a BreadcrumbList', crumbs['@type'] === 'BreadcrumbList', crumbs['@type']);
  const items = crumbs.itemListElement || [];
  check(
    'breadcrumb positions are 1..' + mode.crumbPosition,
    items.length === mode.crumbPosition && items.every((it, i) => it.position === i + 1),
    JSON.stringify(items.map((it) => it.position))
  );
  check(
    'last crumb is the article',
    !!items[items.length - 1] && items[items.length - 1].name === 'S'
  );
}

console.log(
  failures === 0
    ? '\nPASS — article schema branch is valid in all shapes'
    : '\n' + failures + ' FAILURE(S)'
);
process.exit(failures === 0 ? 0 : 1);
