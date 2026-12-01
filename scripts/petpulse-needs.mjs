// PetPulse product-to-need classifier.
// Every product is evaluated against every rule. A category is only a gate;
// matching still requires evidence in the supplier title/description/material.

const rule = (id, categories, evidence, exclusions = []) => ({ id, categories, evidence, exclusions });

export const NEED_RULES = [
  rule('s01', ['bp-walk'], ['no pull', 'anti pull', 'control', 'front clip']),
  rule('s02', ['bp-walk'], ['escape proof', 'escape-proof', 'secure fit', 'adjustable harness', 'three point', '3 point']),
  rule('s03', ['bp-walk', 'bp-apparel'], ['reflective', 'led', 'luminous', 'night', 'high visibility', 'high-visibility']),
  rule('s04', ['bp-apparel', 'bp-grooming'], ['raincoat', 'rain coat', 'waterproof', 'mud', 'paw cleaner', 'towel']),
  rule('s05', ['bp-walk'], ['double leash', 'dual leash', 'dual pet dog walking leash', 'two dog', '2 dog', 'coupler', 'tangle free', 'tangle-free']),
  rule('s06', ['bp-walk'], ['treat pouch', 'snack pouch', 'training pouch', 'waist bag']),
  rule('s07', ['bp-travel'], ['car seat', 'booster', 'seat belt', 'seatbelt', 'car carrier', 'car hammock']),
  rule('s08', ['bp-apparel'], ['winter', 'warm', 'fleece', 'thermal', 'sweater', 'jacket', 'coat']),
  rule('s09', ['bp-walk'], ['control', 'traffic', 'short leash', 'handle', 'no pull', 'anti pull']),
  rule('s10', ['bp-waste'], ['bag dispenser', 'waste bag', 'poop bag', 'garbage bag']),
  rule('s11', ['bp-feeding'], ['slow feeder', 'slow eating', 'anti gulp', 'anti-gulp', 'puzzle feeder']),
  rule('s12', ['bp-feeding'], ['non slip', 'non-slip', 'anti slip', 'anti-slip', 'weighted', 'suction']),
  rule('s13', ['bp-feeding'], ['spill proof', 'spill-proof', 'no spill', 'anti spill', 'splash', 'waterproof mat', 'water mat', 'floating bowl']),
  rule('s14', ['bp-travel', 'bp-feeding'], ['travel bowl', 'portable bowl', 'collapsible bowl', 'food container', 'travel feeder', 'portable water bottle', 'travel water bottle', 'portable dog water bottle', 'portable pet water bottle', 'portable cat dog water bottle', 'outdoor water cup', 'portable drinking cup']),
  rule('s15', ['bp-feeding'], ['feeding mat', 'food mat', 'silicone mat', 'waterproof mat', 'no spill', 'anti spill', 'spill proof']),
  rule('s16', ['bp-feeding'], ['elevated', 'raised bowl', 'height adjustable', 'adjustable stand']),
  rule('s17', ['bp-feeding'], ['automatic feeder', 'timed feeder', 'portion', 'programmable feeder']),
  rule('s18', ['bp-toys', 'bp-feeding'], ['lick mat', 'snuffle', 'sniffing mat', 'sniffing pad', 'treat dispensing', 'puzzle feeder', 'interactive feeder']),
  rule('s19', ['bp-feeding', 'bp-walk'], ['treat pouch', 'snack pouch', 'food storage', 'sealed container']),
  rule('s20', ['bp-feeding'], ['double bowl', 'dual bowl', 'multiple pet', 'multi pet', 'two bowl', '2 bowl']),
  rule('s21', ['bp-comfort'], ['calming', 'cozy', 'warm bed', 'cave bed', 'donut bed', 'nest']),
  rule('s22', ['bp-comfort'], ['orthopedic', 'memory foam', 'senior', 'supportive', 'joint support']),
  rule('s23', ['bp-comfort'], ['crate mat', 'kennel mat', 'cage mat', 'crate pad']),
  rule('s24', ['bp-comfort'], ['cooling', 'breathable', 'summer', 'cool mat', 'hammock']),
  rule('s25', ['bp-comfort'], ['washable', 'removable cover', 'machine wash', 'machine washable', 'machine washed', 'waterproof', 'easy clean', 'easy to clean']),
  rule('s26', ['bp-travel', 'bp-comfort'], ['portable bed', 'travel bed', 'foldable bed', 'carrier mat', 'travel blanket']),
  rule('s27', ['bp-comfort'], ['compact', 'space saving', 'space-saving', 'foldable', 'small bed', 'window hammock']),
  rule('s28', ['bp-comfort'], ['chew resistant', 'chew-resistant', 'bite resistant', 'durable', 'scratch resistant']),
  rule('s29', ['bp-comfort'], ['orthopedic', 'recovery', 'supportive', 'memory foam', 'joint support']),
  rule('s30', ['bp-grooming'], ['lint roller', 'hair remover', 'fur remover', 'furniture brush', 'sofa']),
  rule('s31', ['bp-grooming'], ['deshedding', 'de-shedding', 'undercoat', 'shedding brush', 'grooming glove']),
  rule('s32', ['bp-grooming'], ['paw cleaner', 'paw washer', 'mud', 'pet towel', 'absorbent towel']),
  rule('s33', ['bp-grooming'], ['bath brush', 'shampoo brush', 'sprayer', 'bathing glove', 'bath towel']),
  rule('s34', ['bp-grooming'], ['detangling', 'dematting', 'slicker brush', 'comb', 'tangle']),
  rule('s35', ['bp-grooming'], ['nail clipper', 'nail grinder', 'nail file', 'claw clipper']),
  rule('s36', ['bp-grooming', 'bp-health'], ['toothbrush', 'dental', 'tooth cleaning', 'oral care']),
  rule('s37', ['bp-grooming'], ['face wipe', 'eye wipe', 'tear stain', 'gentle wipe', 'facial comb']),
  rule('s38', ['bp-grooming', 'bp-health'], ['ear cleaner', 'ear cleaning', 'ear wipe', 'ear care']),
  rule('s39', ['bp-waste'], ['training pad', 'pee pad', 'diaper', 'indoor toilet', 'litter box', 'litter tray', 'litter mat']),
  rule('s40', ['bp-waste'], ['pooper scooper', 'waste bag', 'poop bag', 'litter scoop', 'portable scoop', 'litter mat']),
  rule('s41', ['bp-toys'], ['automatic', 'self play', 'self-play', 'interactive', 'motion activated', 'electronic toy']),
  rule('s42', ['bp-toys'], ['interactive', 'puzzle', 'multi function', 'multifunction', 'rotating', 'changeable']),
  rule('s43', ['bp-toys'], ['chew toy', 'bite resistant', 'teething', 'chew resistant', 'scratch board', 'scratcher']),
  rule('s44', ['bp-toys'], ['indoor', 'interactive', 'tunnel', 'teaser', 'wand', 'exercise toy']),
  rule('s45', ['bp-toys'], ['kitten', 'teething', 'soft chew', 'small pet toy']),
  rule('s46', ['bp-toys'], ['compact', 'indoor', 'small ball', 'rolling ball', 'teaser', 'wand']),
  rule('s47', ['bp-toys'], ['gentle', 'soft toy', 'slow feeder', 'low impact', 'senior']),
  rule('s48', ['bp-toys'], ['toy storage', 'storage basket', 'toy box', 'organizer']),
  rule('s49', ['bp-comfort', 'bp-health'], ['calming', 'bedtime', 'sleep', 'night light', 'soothing', 'warm bed']),
  rule('s50', ['bp-apparel'], ['costume', 'party', 'birthday', 'holiday', 'wedding', 'dress', 'bow tie', 'bandana']),
];

const pluralNouns = {
  beds: 'bed', toys: 'toy', leashes: 'leash', bowls: 'bowl', feeders: 'feeder',
  perches: 'perch', covers: 'cover', liners: 'liner', mats: 'mat', pads: 'pad',
  gloves: 'glove', clippers: 'clipper', grinders: 'grinder', wipes: 'wipe',
  carriers: 'carrier', collars: 'collar', brushes: 'brush'
};
const textEntities = {
  nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', amp: '&', quot: '"',
  apos: "'", lt: '<', gt: '>', ndash: '-', mdash: '-'
};
const normalize = (value) => String(value || '')
  .replace(/&(?:amp;)*(nbsp|ensp|emsp|thinsp|amp|quot|apos|lt|gt|ndash|mdash);/gi, (_, name) => textEntities[name.toLowerCase()])
  .replace(/&(?:amp;)*#(?:x([0-9a-f]{1,6})|([0-9]{1,7}));/gi, (_, hex, decimal) => {
    const code = parseInt(hex || decimal, hex ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
  })
  .replace(/<[^>]*>/g, ' ')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .replace(/\b[a-z]+\b/g, word => pluralNouns[word] || word)
  .replace(/\s+/g, ' ')
  .trim();

const hasTerm = (text, term) => (` ${text} `).includes(` ${normalize(term)} `);
const hasEvidenceTerm = (text, term) => {
  const phrase = ` ${normalize(term)} `;
  const haystack = ` ${text} `;
  let offset = 0;
  while ((offset = haystack.indexOf(phrase, offset)) !== -1) {
    const prefix = haystack.slice(Math.max(0, offset - 48), offset + 1);
    if (!/\b(?:no|not|without|never|cannot)(?: be| an?| any| the)?\s+$/.test(prefix)) return true;
    offset += phrase.length - 1;
  }
  return false;
};
const decisiveSupportingTerms = {
  s14: ['portable water bottle', 'travel water bottle', 'portable dog water bottle', 'portable pet water bottle'],
  s25: ['removable cover', 'machine washable', 'machine washed', 'easy to clean']
};
const requiredFitTerms = {
  s09: ['no pull', 'anti pull', 'traffic leash', 'traffic control', 'short leash', 'double handle', 'dual handle', 'front clip', 'control harness'],
  s24: ['cooling', 'breathable', 'summer', 'cool mat', 'mesh'],
  s28: ['chew resistant', 'bite resistant', 'scratch resistant'],
  s41: ['self play', 'self playing', 'self moving', 'self rolling', 'automatic', 'motion activated', 'electronic toy', 'electric cat toy', 'smart ball', 'treat dispensing'],
  s45: ['teething', 'chew toy', 'soft chew', 'chew stick', 'chew sticks', 'teeth cleaning toy', 'molar chew', 'bite resistant']
};

export function auditNeeds(product) {
  const category = String(product.tag || '');
  const primary = normalize([product.rawTitle, product.title].filter(Boolean).join(' '));
  const supporting = normalize([product.descriptionText, product.material].filter(Boolean).join(' '));
  const evaluations = NEED_RULES.map((need) => {
    const categoryEligible = need.categories.includes(category);
    const primaryEvidence = need.evidence.filter((term) => hasEvidenceTerm(primary, term));
    const supportingEvidence = need.evidence.filter((term) => hasEvidenceTerm(supporting, term));
    const evidence = [...new Set([...primaryEvidence, ...supportingEvidence])];
    const exclusions = need.exclusions.filter((term) => hasTerm(primary, term) || hasTerm(supporting, term));
    // Supplier descriptions contain long keyword lists. One description-only
    // hit is not enough to label a product for a need; require corroboration.
    const preciseSupportingEvidence = supportingEvidence.some(term => (decisiveSupportingTerms[need.id] || []).includes(term));
    const hasReliableEvidence = primaryEvidence.length > 0 || supportingEvidence.length >= 2 || preciseSupportingEvidence;
    const hasSpecificFit = !requiredFitTerms[need.id] || requiredFitTerms[need.id].some(term =>
      hasEvidenceTerm(primary, term) || hasEvidenceTerm(supporting, term));
    return {
      id: need.id,
      matched: categoryEligible && hasReliableEvidence && hasSpecificFit && exclusions.length === 0,
      categoryEligible,
      evidence,
      primaryEvidence,
      supportingEvidence,
      exclusions,
    };
  });
  return {
    version: 1,
    evaluatedCount: evaluations.length,
    matches: evaluations.filter((item) => item.matched).map((item) => item.id),
    evaluations,
  };
}

export function needTags(audit) {
  return audit.matches.map((id) => `need-${id}`);
}
