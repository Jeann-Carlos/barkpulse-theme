// Pure importer classification: uncertain supplier translations stay unclassified
// until the detailed description identifies an actual purpose. No API calls.
export function classifyProductCategory(name, { species = 'all', description = '' } = {}) {
  const text = value => String(value || '').replace(/<[^>]*>/g, ' ').toLowerCase()
    .replace(/&(?:amp;)*nbsp;/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  const value = text(name);
  const body = text(description);
  if (species === 'bird') {
    if (/(carrier|travel cage|transport bag|bird harness|flight suit)/.test(value)) return 'Bird Travel & Handling';
    if (/(nest|nesting|breeding box|sleeping tent|bird hammock|warm hut|snuggle hut)/.test(value)) return 'Bird Nesting & Comfort';
    if (/(bath|shower perch|nail perch|grooming|beak grind|misting|protective collar)/.test(value)) return 'Bird Grooming & Care';
    if (/(feeder|feeding|food bowl|water bowl|water feeder|water dispenser|seed catcher|feeding station)/.test(value)) return 'Bird Feeding & Watering';
    if (/(perch|play stand|playground|ladder|climbing rope|cage stand)/.test(value)) return 'Bird Perches & Stands';
    if (/(toy|foraging|puzzle|chew|bell|swing|hanging toy)/.test(value)) return 'Bird Toys & Enrichment';
    if (/(cage|aviary|cage cover|cage liner|cage mat)/.test(value)) return 'Bird Cages & Habitats';
    if (/(accessor|holder|clicker|identification band|leg band)/.test(value)) return 'Bird Accessories';
    return null;
  }

  const clearCleanup = /\b(poop|waste|feces|stool bag|garbage bag|trash bag|pooper scooper|training pads?|pee pads?|pet diapers?|dog diapers?|litter box|litter tray|litter scoop)\b/.test(value);
  const trappingMat = /\blitter mat\b/.test(value);
  const titleRest = /\b(beds?|mattress|sofa|sleeping mat|pet cot|dog cot|kennel|hammock|cat cave|cat nest|dog house|pet house|cat house)\b/.test(value);
  const translatedLitter = /\b(?:cat|dog|pet) litter\b/.test(value);
  const detailedRest = translatedLitter && /\b(pet nest|pet wo|pet house|cat nest|cat house|cat hammock|pet kennel|sleeping bag|deep sleep nest|plush nest|tunnel nest|money bag nest|ice cream nest|rabbit nest|product category cabin)\b/.test(body);
  // A genuine litter-trapping mat stays Cleanup even when the supplier adds
  // "pet bed" to its title. A cloth pet nest is not cat-litter equipment.
  if (clearCleanup && !detailedRest) return 'Waste & Cleanup';
  if (trappingMat && !titleRest && !detailedRest) return 'Waste & Cleanup';
  if (translatedLitter && (titleRest || detailedRest)) return 'Beds & Comfort';
  if (/(bandana|triangle scarf|pet scarf|saliva towel|personalized.*(collar|tag|blanket|accessor))/.test(value)) return 'Style & Personalized';

  // "car" is a whole word: carrots and an electric toy mouse are not travel.
  if (/\b(carrier|car seat|booster seat|seat belt|seatbelt|travel bag|travel backpack|water bottle)\b/.test(value)
    || /\bcar\b.*\b(seat|cushion|mat|cover)\b/.test(value)
    || /\bportable\b.*\bwater\b/.test(value)) return 'Travel';
  const shirtDetails = /\bproduct category (?:t shirt|shirt|apparel|clothing)\b/.test(body);
  if (/(raincoat|rain coat|waterproof.*(jacket|coat)|life vest|cooling vest|dog.*(jacket|coat|clothes|sweater|shirt|boots)|pet.*(jacket|coat|clothes|sweater|shirt|boots))/.test(value)
    || shirtDetails && !/\bharness\b/.test(value)) return 'Apparel & Weather';
  if (/(toothbrush|dental brush|oral care|tooth cleaning|ear cleaner|ear cleaning|ear wipe|ear care)/.test(value)) return 'Health & Wellness';
  if (/(groom|brush|comb|clipper|nail|deshedd|bath|shampoo|pet wipes|hair remover|paw cleaner|toothbrush)/.test(value)) return 'Grooming & Care';
  if (/(toy|ball|chew|snuffle|snuff pad|sniffing mat|sniffing pad|tug|squeak|puzzle|frisbee|flying disc|treat dispensing|catnip|teaser|wand toy|play tunnel|scratcher|scratching)/.test(value)) return 'Toys & Enrichment';
  if (/(blanket|throw|sleeping bag)/.test(value)) return 'Beds & Comfort — Blankets';
  if (/(bowl|feeder|feeding|food mat|lick mat|water dispenser|water fountain)/.test(value)) return 'Feeding';
  if (titleRest || /\b(cushion|cat nest|pet nest)\b/.test(value)) return 'Beds & Comfort';
  if (/(harness|chest strap|pet vest)/.test(value)) return 'Walk & Explore — Harnesses';
  if (/(leash|traction rope|lead rope|walking rope)/.test(value)) return 'Walk & Explore — Leashes';
  if (/(collar|bow tie)/.test(value)) return 'Walk & Explore — Collars';
  return null;
}
