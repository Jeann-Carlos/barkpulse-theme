(() => {
  const FEEDBACK_KEY = 'petpulse-situation-votes-v1';

  const SCENARIOS = Object.freeze({
    s01: { title: 'Pulls through every walk', group: 'Walks' },
    s02: { title: 'Backs out of the harness', group: 'Walks' },
    s03: { title: 'Night walks feel hard to see', group: 'Style' },
    s04: { title: 'Rain turns every walk muddy', group: 'Style' },
    s05: { title: 'Multiple pets tangle their leads', group: 'Walks' },
    s06: { title: 'Training treats are hard to reach', group: 'Walks' },
    s07: { title: 'Car rides feel restless', group: 'Travel' },
    s08: { title: 'Cold mornings need another layer', group: 'Style' },
    s09: { title: 'Busy sidewalks make walks tense', group: 'Walks' },
    s10: { title: 'Waste bags get left at home', group: 'Cleanup' },
    s11: { title: 'Finishes every meal too quickly', group: 'Meals' },
    s12: { title: 'Tips the bowl over', group: 'Meals' },
    s13: { title: 'Water ends up across the floor', group: 'Meals' },
    s14: { title: 'Meals need to travel too', group: 'Travel' },
    s15: { title: 'The feeding area is always messy', group: 'Meals' },
    s16: { title: 'Reaching a floor bowl looks awkward', group: 'Meals' },
    s17: { title: 'Portions are hard to keep consistent', group: 'Meals' },
    s18: { title: 'Regular meals no longer hold attention', group: 'Play' },
    s19: { title: 'Small treats disappear in the bag', group: 'Meals' },
    s20: { title: 'Multiple pets crowd the bowls', group: 'Meals' },
    s21: { title: 'Has trouble settling at night', group: 'Rest' },
    s22: { title: 'A senior pet needs softer rest', group: 'Rest' },
    s23: { title: 'The carrier or crate floor feels bare', group: 'Rest' },
    s24: { title: 'Sleeps warm and changes spots', group: 'Rest' },
    s25: { title: 'The bed never stays clean', group: 'Rest' },
    s26: { title: 'Needs a familiar spot away from home', group: 'Travel' },
    s27: { title: 'A bulky bed overwhelms the room', group: 'Rest' },
    s28: { title: 'Chews through bedding', group: 'Rest' },
    s29: { title: 'Needs a recovery corner after active days', group: 'Rest' },
    s30: { title: 'The sofa is always covered in fur', group: 'Grooming' },
    s31: { title: 'Shedding reaches every room', group: 'Grooming' },
    s32: { title: 'Muddy paws arrive at the door', group: 'Grooming' },
    s33: { title: 'Bath time becomes chaotic', group: 'Grooming' },
    s34: { title: 'The coat tangles quickly', group: 'Grooming' },
    s35: { title: 'Nail trims are difficult to organize', group: 'Grooming' },
    s36: { title: 'Dental care keeps getting skipped', group: 'Wellness' },
    s37: { title: 'The face needs gentle daily cleanup', group: 'Grooming' },
    s38: { title: 'Ear-care supplies are scattered', group: 'Wellness' },
    s39: { title: 'Litter or indoor accidents still happen', group: 'Cleanup' },
    s40: { title: 'Cleanup feels clumsy at home or outside', group: 'Cleanup' },
    s41: { title: 'Gets bored when home alone', group: 'Play' },
    s42: { title: 'Loses interest in toys quickly', group: 'Play' },
    s43: { title: 'Scratches or chews household items', group: 'Play' },
    s44: { title: 'Rainy days create indoor energy', group: 'Play' },
    s45: { title: 'A kitten or puppy is teething', group: 'Play' },
    s46: { title: 'There is very little room for fetch', group: 'Play' },
    s47: { title: 'A senior pet still wants gentle engagement', group: 'Play' },
    s48: { title: 'Toy clutter takes over the floor', group: 'Play' },
    s49: { title: 'The bedtime routine changes every night', group: 'Wellness' },
    s50: { title: 'Special days need a comfortable outfit', group: 'Style' },
    b01: { title: 'Feeder is hard to refill', group: 'Bird feeding' },
    b02: { title: 'Seed and water spill around the habitat', group: 'Bird feeding' },
    b03: { title: 'Water dish gets dirty quickly', group: 'Bird feeding' },
    b04: { title: 'Multiple birds crowd feeding spots', group: 'Bird feeding' },
    b05: { title: 'Needs more foraging activity', group: 'Bird enrichment' },
    b06: { title: 'Chewing toys wear out quickly', group: 'Bird enrichment' },
    b07: { title: 'Cage needs more climbing routes', group: 'Bird enrichment' },
    b08: { title: 'Perches offer too little variety', group: 'Bird perches' },
    b09: { title: 'Needs a steadier resting perch', group: 'Bird perches' },
    b10: { title: 'Cage-floor cleanup takes too long', group: 'Bird habitat' },
    b11: { title: 'Needs a quieter covered sleep setup', group: 'Bird comfort' },
    b12: { title: 'Nesting area feels exposed', group: 'Bird comfort' },
    b13: { title: 'Bathing setup gets messy', group: 'Bird care' },
    b14: { title: 'Beak and nail care need better tools', group: 'Bird care' },
    b15: { title: 'Needs a secure travel setup', group: 'Bird travel' },
    b16: { title: 'Habitat needs more usable space', group: 'Bird habitat' },
    b17: { title: 'Needs more play variety in the habitat', group: 'Bird enrichment' },
    w01: { title: 'Outdoor feeder is hard to refill', group: 'Wild birds' },
    w02: { title: 'Seed scatters below the feeder', group: 'Wild birds' },
    w03: { title: 'Want a better view of visiting birds', group: 'Wild birds' },
    w04: { title: 'Outdoor birds need a water source', group: 'Wild birds' },
    w05: { title: 'Need a sheltered nesting spot', group: 'Wild birds' },
    w06: { title: 'Squirrels get into the bird feeder', group: 'Wild birds' },
    w07: { title: 'Visiting birds need a place to perch', group: 'Wild birds' },
    w08: { title: 'Want a feeding spot for visiting birds', group: 'Wild birds' }
  });

  const RULES = Object.freeze({
    s01: ['no pull', 'anti pull', 'control', 'front clip'],
    s02: ['escape proof', 'secure fit', 'adjustable harness', 'three point', '3 point'],
    s03: ['reflective', 'led', 'luminous', 'night', 'high visibility'],
    s04: ['raincoat', 'rain coat', 'waterproof', 'mud', 'paw cleaner', 'towel'],
    s05: ['double leash', 'dual leash', 'dual pet dog walking leash', 'two dog', '2 dog', 'coupler', 'tangle free'],
    s06: ['treat pouch', 'snack pouch', 'training pouch', 'waist bag'],
    s07: ['car seat', 'booster', 'seat belt', 'seatbelt', 'car carrier', 'car hammock'],
    s08: ['winter', 'warm', 'fleece', 'thermal', 'sweater', 'jacket', 'coat'],
    s09: ['control', 'traffic', 'short leash', 'handle', 'no pull', 'anti pull'],
    s10: ['bag dispenser', 'waste bag', 'poop bag', 'garbage bag'],
    s11: ['slow feeder', 'slow eating', 'anti gulp', 'puzzle feeder'],
    s12: ['non slip', 'anti slip', 'weighted', 'suction'],
    s13: ['spill proof', 'no spill', 'anti spill', 'splash', 'waterproof mat', 'water mat', 'floating bowl'],
    s14: ['travel bowl', 'portable bowl', 'collapsible bowl', 'food container', 'travel feeder', 'portable water bottle', 'travel water bottle', 'portable dog water bottle', 'portable pet water bottle', 'portable cat dog water bottle', 'outdoor water cup', 'portable drinking cup'],
    s15: ['feeding mat', 'food mat', 'silicone mat', 'waterproof mat', 'no spill', 'anti spill', 'spill proof'],
    s16: ['elevated', 'raised bowl', 'height adjustable', 'adjustable stand'],
    s17: ['automatic feeder', 'timed feeder', 'portion', 'programmable feeder'],
    s18: ['lick mat', 'snuffle', 'sniffing mat', 'sniffing pad', 'treat dispensing', 'puzzle feeder', 'interactive feeder'],
    s19: ['treat pouch', 'snack pouch', 'food storage', 'sealed container'],
    s20: ['double bowl', 'dual bowl', 'multiple pet', 'multi pet', 'two bowl', '2 bowl'],
    s21: ['calming', 'cozy', 'warm bed', 'cave bed', 'donut bed', 'nest'],
    s22: ['orthopedic', 'memory foam', 'senior', 'supportive', 'joint support'],
    s23: ['crate mat', 'kennel mat', 'cage mat', 'crate pad'],
    s24: ['cooling', 'breathable', 'summer', 'cool mat', 'hammock'],
    s25: ['washable', 'removable cover', 'machine wash', 'machine washable', 'machine washed', 'waterproof', 'easy clean', 'easy to clean'],
    s26: ['portable bed', 'travel bed', 'foldable bed', 'carrier mat', 'travel blanket'],
    s27: ['compact', 'space saving', 'foldable', 'small bed', 'window hammock'],
    s28: ['chew resistant', 'bite resistant', 'durable', 'scratch resistant'],
    s29: ['orthopedic', 'recovery', 'supportive', 'memory foam', 'joint support'],
    s30: ['lint roller', 'hair remover', 'fur remover', 'furniture brush', 'sofa'],
    s31: ['deshedding', 'undercoat', 'shedding brush', 'grooming glove'],
    s32: ['paw cleaner', 'paw washer', 'mud', 'pet towel', 'absorbent towel'],
    s33: ['bath brush', 'shampoo brush', 'sprayer', 'bathing glove', 'bath towel'],
    s34: ['detangling', 'dematting', 'slicker brush', 'comb', 'tangle'],
    s35: ['nail clipper', 'nail grinder', 'nail file', 'claw clipper'],
    s36: ['toothbrush', 'dental', 'tooth cleaning', 'oral care'],
    s37: ['face wipe', 'eye wipe', 'tear stain', 'gentle wipe', 'facial comb'],
    s38: ['ear cleaner', 'ear cleaning', 'ear wipe', 'ear care'],
    s39: ['training pad', 'pee pad', 'diaper', 'indoor toilet', 'litter box', 'litter tray', 'litter mat'],
    s40: ['pooper scooper', 'waste bag', 'poop bag', 'litter scoop', 'portable scoop', 'litter mat'],
    s41: ['automatic', 'self play', 'interactive', 'motion activated', 'electronic toy'],
    s42: ['interactive', 'puzzle', 'multi function', 'rotating', 'changeable'],
    s43: ['chew toy', 'bite resistant', 'teething', 'chew resistant', 'scratch board', 'scratcher'],
    s44: ['indoor', 'interactive', 'tunnel', 'teaser', 'wand', 'exercise toy'],
    s45: ['kitten', 'teething', 'soft chew', 'small pet toy'],
    s46: ['compact', 'indoor', 'small ball', 'rolling ball', 'teaser', 'wand'],
    s47: ['gentle', 'soft toy', 'slow feeder', 'low impact', 'senior'],
    s48: ['toy storage', 'storage basket', 'toy box', 'organizer'],
    s49: ['calming', 'bedtime', 'sleep', 'night light', 'soothing', 'warm bed'],
    s50: ['costume', 'party', 'birthday', 'holiday', 'wedding', 'dress', 'bow tie', 'bandana'],
    b01: ['easy fill', 'automatic feeder', 'automatic bird feeder', 'hanging feeder', 'hanging bird feeder', 'external feeder', 'seed container'],
    b02: ['seed catcher', 'anti spill', 'no mess', 'feeder tray', 'seed tray'],
    b03: ['water dispenser', 'automatic water', 'water feeder', 'water bottle', 'water cup'],
    b04: ['double bowl', 'multiple bird', 'multi bird', 'dual feeder', 'large feeder'],
    b05: ['foraging', 'intelligence toy', 'puzzle', 'treat toy', 'food toy'],
    b06: ['chew toy', 'gnawing', 'bite toy', 'shredding', 'molar'],
    b07: ['ladder', 'climbing', 'rope', 'bridge', 'playground'],
    b08: ['multi branch', 'branch perch', 'natural perch', 'rope perch', 'platform perch'],
    b09: ['perch stand', 'platform', 'wood perch', 'standing bar'],
    b10: ['cage liner', 'cleaning', 'scraper', 'pull out tray', 'seed catcher'],
    b11: ['cage cover', 'sleep tent', 'hammock', 'warm nest', 'hideaway'],
    b12: ['nest box', 'nesting', 'breeding box', 'birdhouse', 'nest'],
    b13: ['bird bath', 'bath tub', 'bathing', 'shower perch', 'bath box'],
    b14: ['beak grinder', 'nail', 'grinding perch', 'cuttlebone', 'calcium stone', 'mineral block'],
    b15: ['travel cage', 'carrier', 'portable cage', 'transport', 'travel bag'],
    b16: ['bird cage', 'aviary', 'flight cage', 'large cage', 'habitat'],
    b17: ['bird toy', 'bird toys', 'parrot toy', 'parrot toys', 'toy bird', 'bird swing'],
    w01: ['bird feeder', 'hanging feeder', 'seed feeder', 'automatic feeder'],
    w02: ['seed catcher', 'feeder tray', 'seed tray', 'no spill', 'spill proof'],
    w03: ['window bird feeder', 'camera bird feeder', 'smart bird feeder', 'bird feeder camera'],
    w04: ['bird bath', 'birdbath', 'bird fountain', 'water basin'],
    w05: ['birdhouse', 'bird house', 'bird nest', 'nest box', 'nesting box'],
    w06: ['squirrel proof', 'squirrel resistant', 'anti squirrel', 'squirrel baffle'],
    w07: ['hummingbird swing', 'bird swing', 'outdoor bird perch', 'garden perch'],
    w08: ['hummingbird feeder', 'outdoor bird feeder', 'garden bird feeder', 'window bird feeder', 'wild bird feeder', 'bird feeder']
  });

  // Conversational phrases that shoppers use before they know a product name.
  // Keep these specific: a false positive is worse than leaving normal Shopify
  // search order alone.
  const QUERY_ALIASES = Object.freeze({
    s01: ['pulling on walks', 'pulls on walks', 'pulls on the leash', 'leash pulling'],
    s02: ['escapes the harness', 'backs out of harness', 'slips out of harness'],
    s03: ['hard to see at night', 'night walk visibility', 'dark night walks'],
    s07: ['restless car ride', 'anxious in the car', 'car ride anxiety'],
    s10: ['forget waste bags', 'forgot poop bags', 'bags left at home'],
    s11: ['eats too fast', 'eating too fast', 'fast eater', 'fast meals', 'fast eating', 'slow feeding', 'eats too quickly', 'gulps food', 'finishes food too quickly'],
    s12: ['tips the bowl', 'flips the bowl', 'bowl slides around'],
    s13: ['water everywhere', 'spills water', 'messy drinker'],
    s21: ['will not settle', 'wont settle', 'trouble sleeping', 'restless at night'],
    s25: ['bed gets dirty', 'dirty pet bed', 'hard to clean bed'],
    s30: ['fur on the sofa', 'hair on furniture', 'sofa covered in fur'],
    s31: ['sheds everywhere', 'shedding everywhere', 'too much shedding', 'lots of loose fur'],
    s32: ['muddy paws', 'dirty paws', 'clean paws after walks'],
    s33: ['hates bath time', 'bath time chaos', 'difficult bath'],
    s34: ['tangled coat', 'matted fur', 'coat tangles'],
    s35: ['difficult nail trims', 'hates nail trimming', 'trim pet nails'],
    s36: ['bad breath', 'clean pet teeth', 'dental care'],
    s39: ['accidents indoors', 'indoor accidents', 'litter problems'],
    s41: ['bored home alone', 'bored when alone', 'needs independent play'],
    s43: ['scratches furniture', 'chews furniture', 'chews household items'],
    s44: ['too much indoor energy', 'stuck inside', 'rainy day energy'],
    s45: ['kitten teething', 'puppy teething', 'teething pet'],
    s49: ['bedtime routine', 'calm at bedtime', 'settle for bed'],
    b01: ['hard to refill bird feeder', 'refill feeder'],
    b02: ['bird seed everywhere', 'messy bird feeder'],
    b03: ['bird water gets dirty', 'clean bird water'],
    b05: ['bird needs enrichment', 'bird needs foraging'],
    b07: ['more climbing in cage', 'bird climbing setup'],
    b08: ['more perch variety', 'different bird perches'],
    b10: ['clean bird cage faster', 'messy cage floor'],
    b11: ['bird needs quiet sleep', 'cover bird cage at night'],
    b12: ['bird nesting privacy', 'exposed bird nest'],
    b13: ['messy bird bath', 'bird bathing setup'],
    b15: ['travel safely with bird', 'portable bird carrier'],
    b16: ['bird needs a larger cage', 'more cage space'],
    w01: ['refill outdoor bird feeder', 'easy refill garden feeder'],
    w02: ['seed under bird feeder', 'messy backyard feeder'],
    w03: ['watch wild birds', 'window bird watching', 'camera bird feeder'],
    w04: ['water for wild birds', 'garden bird bath'],
    w05: ['birdhouse for garden', 'wild bird nest box'],
    w06: ['squirrels stealing bird seed', 'squirrel proof bird feeder'],
    w07: ['hummingbird perch', 'swing for visiting birds']
  });

  const EXCLUDES = Object.freeze({
    s04: ['bandana', 'bow tie', 'saliva towel', 'scarf'],
    s15: ['feeding bottle', 'pacifier', 'nipple'],
    s39: ['pet bed', 'kennel', 'pet nest'],
    s40: ['pet bed', 'kennel', 'pet nest'],
    s46: ['pet bed', 'kennel', 'pet nest', 'pet house']
  });

  // A single generic word in supplier copy is not enough to qualify. These
  // phrases are narrow enough to stand on their own when a supplier placed the
  // decisive detail in the description rather than the title or tags.
  const DECISIVE_BODY_TERMS = Object.freeze({
    s02: ['escape proof', 'three point', '3 point'],
    s06: ['treat pouch', 'snack pouch', 'training pouch', 'waist bag'],
    s14: ['portable water bottle', 'travel water bottle', 'portable dog water bottle', 'portable pet water bottle'],
    s25: ['removable cover', 'machine washable', 'machine washed', 'easy to clean']
  });

  // These needs imply a particular use, not merely a pet age or a broad
  // supplier adjective. Imported need-* tags can be stale, so they never
  // bypass this evidence gate; an explicit shopper vote can correct it.
  const REQUIRED_FIT_TERMS = Object.freeze({
    s09: ['no pull', 'anti pull', 'traffic leash', 'traffic control', 'short leash', 'double handle', 'dual handle', 'front clip', 'control harness'],
    s24: ['cooling', 'breathable', 'summer', 'cool mat', 'mesh'],
    s28: ['chew resistant', 'bite resistant', 'scratch resistant'],
    s41: ['self play', 'self playing', 'self moving', 'self rolling', 'automatic', 'motion activated', 'electronic toy', 'electric cat toy', 'smart ball', 'treat dispensing'],
    s45: ['teething', 'chew toy', 'soft chew', 'chew stick', 'chew sticks', 'teeth cleaning toy', 'molar chew', 'bite resistant']
  });

  const SCENARIO_CATEGORIES = Object.freeze({
    s01: ['bp-walk'], s02: ['bp-walk'], s03: ['bp-walk', 'bp-apparel'],
    s04: ['bp-apparel', 'bp-grooming'], s05: ['bp-walk'], s06: ['bp-walk'],
    s07: ['bp-travel'], s08: ['bp-apparel'], s09: ['bp-walk'], s10: ['bp-waste'],
    s11: ['bp-feeding'], s12: ['bp-feeding'], s13: ['bp-feeding'],
    s14: ['bp-travel', 'bp-feeding'], s15: ['bp-feeding'], s16: ['bp-feeding'],
    s17: ['bp-feeding'], s18: ['bp-toys', 'bp-feeding'],
    s19: ['bp-feeding', 'bp-walk'], s20: ['bp-feeding'], s21: ['bp-comfort'],
    s22: ['bp-comfort'], s23: ['bp-comfort'], s24: ['bp-comfort'],
    s25: ['bp-comfort'], s26: ['bp-travel', 'bp-comfort'], s27: ['bp-comfort'],
    s28: ['bp-comfort'], s29: ['bp-comfort'], s30: ['bp-grooming'],
    s31: ['bp-grooming'], s32: ['bp-grooming'], s33: ['bp-grooming'],
    s34: ['bp-grooming'], s35: ['bp-grooming'],
    s36: ['bp-grooming', 'bp-health'], s37: ['bp-grooming'],
    s38: ['bp-grooming', 'bp-health'], s39: ['bp-waste'], s40: ['bp-waste'],
    s41: ['bp-toys'], s42: ['bp-toys'], s43: ['bp-toys'], s44: ['bp-toys'],
    s45: ['bp-toys'], s46: ['bp-toys'], s47: ['bp-toys'], s48: ['bp-toys'],
    s49: ['bp-comfort', 'bp-health'], s50: ['bp-apparel'],
    b01: ['bird-feeding'], b02: ['bird-feeding'], b03: ['bird-feeding'],
    b04: ['bird-feeding'], b05: ['bird-toys'], b06: ['bird-toys'],
    b07: ['bird-toys', 'bird-perches'], b08: ['bird-perches'],
    b09: ['bird-perches'], b10: ['bird-habitat', 'bird-accessories', 'bird-care'],
    b11: ['bird-nesting'], b12: ['bird-nesting'], b13: ['bird-care'],
    b14: ['bird-care', 'bird-perches'], b15: ['bird-travel'], b16: ['bird-habitat'],
    b17: ['bird-toys'],
    w01: ['bird-feeding'], w02: ['bird-feeding'], w03: ['bird-feeding'],
    w04: ['bird-feeding', 'bird-care'], w05: ['bird-nesting', 'bird-habitat'],
    w06: ['bird-feeding'], w07: ['bird-toys', 'bird-perches', 'bird-accessories'],
    w08: ['bird-feeding']
  });

  const CATEGORY_TAGS = new Set([
    'bp-walk', 'bp-comfort', 'bp-feeding', 'bp-toys', 'bp-grooming',
    'bp-health', 'bp-travel', 'bp-waste', 'bp-apparel', 'bird-toys',
    'bird-feeding', 'bird-nesting', 'bird-habitat', 'bird-perches',
    'bird-care', 'bird-accessories', 'bird-travel'
  ]);

  // Questions for products without a verified situation match. These are not
  // ranking signals: they only appear in the product-page voting interface.
  const REVIEW_PROMPTS = Object.freeze({
    'bp-walk': ['s01', 's03', 's05'],
    'bp-apparel': ['s08', 's04', 's03', 's50'],
    'bp-comfort': ['s21', 's22', 's25'],
    'bp-feeding': ['s11', 's12', 's13', 's17'],
    'bp-toys': ['s41', 's42', 's43', 's44'],
    'bp-grooming': ['s31', 's32', 's34', 's35'],
    'bp-health': ['s36', 's38', 's49'],
    'bp-travel': ['s07', 's26', 's23', 's14'],
    'bp-waste': ['s10', 's39', 's40'],
    'bird-feeding': ['b01', 'b02', 'b03', 'b04'],
    'bird-toys': ['b05', 'b06', 'b17'],
    'bird-perches': ['b08', 'b09', 'b07'],
    'bird-nesting': ['b11', 'b12'],
    'bird-habitat': ['b16', 'b10'],
    'bird-care': ['b13', 'b14', 'b10'],
    'bird-accessories': ['b10', 'b07', 'b16'],
    'bird-travel': ['b15', 'b11'],
    'wild-bird-feeding': ['w01', 'w02', 'w03', 'w08'],
    'wild-bird-toys': ['w07'],
    'wild-bird-perches': ['w07'],
    'wild-bird-nesting': ['w05'],
    'wild-bird-habitat': ['w05', 'w07'],
    'wild-bird-care': ['w04'],
    'wild-bird-accessories': ['w07', 'w05']
  });

  const CAT_WORDS = /\b(cat|cats|kitten|kittens|feline)\b/;
  const DOG_WORDS = /\b(dog|dogs|puppy|puppies|canine)\b/;
  const BIRD_WORDS = /\b(bird|birds|parrot|parrots|cockatiel|cockatiels|budgie|budgies|parakeet|parakeets|pigeon|pigeons|avian|aviary)\b/;

  // Supplier copy often contains double-escaped spacing and plural product
  // nouns. Decode text without inserting HTML, then fold only known nouns;
  // broad stemming would turn unrelated words into supposed fit evidence.
  const PLURAL_NOUNS = Object.freeze({
    beds: 'bed', toys: 'toy', leashes: 'leash', bowls: 'bowl', feeders: 'feeder',
    perches: 'perch', covers: 'cover', liners: 'liner', mats: 'mat', pads: 'pad',
    gloves: 'glove', clippers: 'clipper', grinders: 'grinder', wipes: 'wipe',
    carriers: 'carrier', collars: 'collar', brushes: 'brush'
  });
  const TEXT_ENTITIES = Object.freeze({
    nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', amp: '&', quot: '"',
    apos: "'", lt: '<', gt: '>', ndash: '-', mdash: '-'
  });
  const normalize = value => String(value || '')
    .replace(/&(?:amp;)*(nbsp|ensp|emsp|thinsp|amp|quot|apos|lt|gt|ndash|mdash);/gi, (_, name) => TEXT_ENTITIES[name.toLowerCase()])
    .replace(/&(?:amp;)*#(?:x([0-9a-f]{1,6})|([0-9]{1,7}));/gi, (_, hex, decimal) => {
      const code = parseInt(hex || decimal, hex ? 16 : 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
    })
    .replace(/<[^>]*>/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b[a-z]+\b/g, word => PLURAL_NOUNS[word] || word)
    .replace(/\s+/g, ' ')
    .trim();

  const tagList = product => (Array.isArray(product.tags) ? product.tags : String(product.tags || '').split(','))
    .map(tag => String(tag).trim().toLowerCase())
    .filter(Boolean);

  const productFields = product => ({
    title: normalize(product.title),
    type: normalize(product.product_type || product.type),
    tags: normalize(tagList(product).join(' ')),
    body: normalize(product.body_html || product.description)
  });

  const productText = product => Object.values(productFields(product)).join(' ');

  const termPhrases = new Map();
  const hasTerm = (text, term) => {
    if (!termPhrases.has(term)) termPhrases.set(term, ` ${normalize(term)} `);
    return (` ${text} `).includes(termPhrases.get(term));
  };
  const hasEvidenceTerm = (text, term) => {
    if (!hasTerm(text, term)) return false;
    const phrase = termPhrases.get(term);
    const haystack = ` ${text} `;
    let offset = 0;
    while ((offset = haystack.indexOf(phrase, offset)) !== -1) {
      const prefix = haystack.slice(Math.max(0, offset - 48), offset + 1);
      if (!/\b(?:no|not|without|never|cannot)(?: be| an?| any| the)?\s+$/.test(prefix)) return true;
      offset += phrase.length - 1;
    }
    return false;
  };

  const isAvailable = product => Array.isArray(product.variants) && product.variants.some(variant => variant.available !== false);

  const speciesCompatible = (product, species) => {
    const fields = productFields(product);
    const title = fields.title;
    const tags = new Set(tagList(product));
    const namesCats = CAT_WORDS.test(title);
    const namesDogs = DOG_WORDS.test(title);
    const namesBirds = BIRD_WORDS.test(title);
    const taggedCat = tags.has('species-cat');
    const taggedDog = tags.has('species-dog');
    const taggedBird = tags.has('species-bird');
    if (species === 'bird') {
      if (namesBirds) return true;
      return taggedBird && !taggedCat && !taggedDog;
    }
    // "Both" means dogs and cats. Keep bird-only products out of that scope.
    if (taggedBird && !taggedCat && !taggedDog) return false;
    if (species === 'both') return true;
    if (species === 'cat') {
      if (namesCats !== namesDogs) return namesCats;
      return !(taggedDog && !taggedCat);
    }
    if (namesCats !== namesDogs) return namesDogs;
    return !(taggedCat && !taggedDog);
  };

  const speciesFor = product => {
    const tags = new Set(tagList(product));
    const title = normalize(product.title);
    const birdOnlyTag = tags.has('species-bird') && !tags.has('species-cat') && !tags.has('species-dog');
    const birdOnlyTitle = BIRD_WORDS.test(title) && !CAT_WORDS.test(title) && !DOG_WORDS.test(title);
    if (birdOnlyTag || birdOnlyTitle) return 'bird';
    const namesCats = CAT_WORDS.test(title);
    const namesDogs = DOG_WORDS.test(title);
    if (namesCats !== namesDogs) return namesCats ? 'cat' : 'dog';
    if (tags.has('species-cat') !== tags.has('species-dog')) return tags.has('species-cat') ? 'cat' : 'dog';
    return 'both';
  };

  const isWildBirdProduct = product => {
    if (speciesFor(product) !== 'bird') return false;
    const title = normalize(product.title);
    if (/\b(wild bird|wild birds|hummingbird|hummingbirds|songbird|songbirds|squirrel proof|squirrel resistant)\b/.test(title)) return true;
    if (/\b(parrot|parrots|cockatiel|cockatiels|budgie|budgies|parakeet|parakeets|pigeon|pigeons)\b/.test(title)) return false;
    const outdoorSetting = /\b(outdoor|outdoors|garden|courtyard|backyard|balcony|patio|lawn|yard|window|solar)\b/.test(title);
    const outdoorGear = /\b(feeder|feeders|birdhouse|bird house|bird bath|birdbath|nest|nesting)\b/.test(title);
    return outdoorSetting && outdoorGear;
  };

  const scenarioSupportsProduct = (scenarioId, product, species) => (
    species === 'bird'
      ? scenarioId.startsWith(isWildBirdProduct(product) ? 'w' : 'b')
      : scenarioId.startsWith('s')
  );

  const titleTokens = product => new Set(normalize(product.title).split(' ').filter(token =>
    token.length > 2 && !['and', 'cat', 'cats', 'dog', 'dogs', 'for', 'pet', 'pets', 'product', 'products', 'small', 'medium', 'large', 'with'].includes(token)
  ));

  const titleSimilarity = (left, right) => {
    if (!left.size || !right.size) return 0;
    const overlap = [...left].filter(token => right.has(token)).length;
    return overlap / Math.min(left.size, right.size);
  };

  const productTypeKey = product => normalize(product.product_type || product.type);

  const confidenceValue = result => {
    if (!result?.matched) return 0;
    if (result.source === 'shopper-vote') return 4;
    if (result.confidence === 'high') return 3;
    if (result.confidence === 'medium') return 2;
    return 1;
  };

  const readFeedback = () => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(FEEDBACK_KEY) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
      return {};
    }
  };

  const voteFor = (handle, scenarioId) => {
    const feedback = readFeedback();
    const value = Object.prototype.hasOwnProperty.call(feedback, handle) ? feedback[handle]?.[scenarioId] : 0;
    return value === 1 || value === -1 ? value : 0;
  };

  const votedHandles = reasons => {
    const ids = [...new Set(reasons.map(reason => typeof reason === 'string' ? reason : reason?.id))].filter(id => Object.prototype.hasOwnProperty.call(SCENARIOS, id));
    return Object.entries(readFeedback()).filter(([handle, votes]) => (
      /^[a-z0-9][a-z0-9-]*$/i.test(handle) && ids.some(id => votes?.[id] === 1)
    )).map(([handle]) => handle);
  };

  const saveVote = (handle, scenarioId, value) => {
    if (!/^[a-z0-9][a-z0-9-]*$/i.test(handle || '') || !Object.prototype.hasOwnProperty.call(SCENARIOS, scenarioId) || ![-1, 0, 1].includes(value)) return false;
    const feedback = readFeedback();
    if (!Object.prototype.hasOwnProperty.call(feedback, handle) || !feedback[handle] || typeof feedback[handle] !== 'object' || Array.isArray(feedback[handle])) feedback[handle] = {};
    if (value === 0) delete feedback[handle][scenarioId];
    else feedback[handle][scenarioId] = value;
    if (!Object.keys(feedback[handle]).length) delete feedback[handle];
    try {
      window.localStorage.setItem(FEEDBACK_KEY, JSON.stringify(feedback));
      document.dispatchEvent(new CustomEvent('petpulse:situation-vote', { detail: { handle, scenarioId, value } }));
      return true;
    } catch (_) {
      return false;
    }
  };

  const evaluateReason = (product, reason) => {
    const shopperVote = voteFor(product.handle, reason.id);
    if (shopperVote === -1) return { matched: false, score: -1, source: 'rejected' };

    const tags = new Set(tagList(product));
    const fields = productFields(product);
    const audited = tags.has(`need-${reason.id}`);
    const categories = [...tags].filter(tag => CATEGORY_TAGS.has(tag));
    const categoryEligible = !categories.length || categories.some(tag => (SCENARIO_CATEGORIES[reason.id] || []).includes(tag));
    if (!categoryEligible && !audited && shopperVote !== 1) {
      return { matched: false, score: -1, source: 'category-mismatch' };
    }

    // Some real litter-trapping mats are keyword-stuffed with "pet bed".
    // Resolve that conflict only with a cleanup title AND separate functional
    // description evidence; a bed described as "cat litter" stays excluded.
    const verifiedLitterMat = ['s39', 's40'].includes(reason.id)
      && ['litter mat', 'litter box mat'].some(term => hasTerm(fields.title, term))
      && ['trapped garbage', 'trap litter', 'traps litter', 'litter trapping', 'cat litter pad'].some(term => hasEvidenceTerm(fields.body, term));
    const excluded = !verifiedLitterMat && (EXCLUDES[reason.id] || []).some(term => Object.values(fields).some(field => hasTerm(field, term)));
    if (excluded && shopperVote !== 1) return { matched: false, score: -1, source: 'excluded' };

    const requiredFit = REQUIRED_FIT_TERMS[reason.id];
    if (requiredFit && shopperVote !== 1 && !requiredFit.some(term => (
      hasEvidenceTerm(fields.title, term) || hasEvidenceTerm(fields.tags, term) || hasEvidenceTerm(fields.body, term)
    ))) return { matched: false, score: -1, source: 'missing-specific-fit' };

    let evidenceScore = 0;
    let strongMatches = 0;
    let bodyMatches = 0;
    let phraseMatches = 0;
    let titleMatches = 0;
    let decisiveBodyMatches = 0;
    const evidence = [];
    [...new Set(RULES[reason.id] || [])].forEach(term => {
      const phrase = normalize(term).includes(' ');
      const matches = [
        ['title', phrase ? 90 : 52],
        ['tags', phrase ? 72 : 42],
        ['type', phrase ? 52 : 32],
        ['body', phrase ? 24 : 11]
      ].filter(([field]) => hasEvidenceTerm(fields[field], term));
      if (!matches.length) return;
      const [field, weight] = matches.sort((a, b) => b[1] - a[1])[0];
      evidenceScore += weight;
      if (field === 'body') bodyMatches += 1;
      else strongMatches += 1;
      if (phrase) phraseMatches += 1;
      if (field === 'title') titleMatches += 1;
      if (field === 'body' && (DECISIVE_BODY_TERMS[reason.id] || []).includes(term)) decisiveBodyMatches += 1;
      evidence.push({ term, field, weight });
    });

    // Imported need tags were generated from supplier copy and can contain a
    // weak one-word collision. They boost a match, but do not create one alone.
    const qualified = shopperVote === 1 || strongMatches > 0 || bodyMatches >= 2 || decisiveBodyMatches > 0;
    if (!qualified) return { matched: false, score: -1, source: 'insufficient-evidence', evidence };

    // Supplier descriptions repeat synonyms heavily. Keep corroborating terms
    // useful without allowing a long, keyword-stuffed description to swamp a
    // precise title, category, audited tag, or direct shopper vote.
    const strongestEvidence = evidence.reduce((best, item) => Math.max(best, item.weight), 0);
    const corroboration = Math.min(120, Math.max(0, evidenceScore - strongestEvidence) * .42);
    let reasonScore = strongestEvidence + corroboration;
    if (categoryEligible && categories.length) reasonScore += 36;
    if (audited) reasonScore += 70;
    if (shopperVote === 1) reasonScore += 240;
    const confidence = shopperVote === 1 || (audited && strongMatches > 0) || strongMatches > 1 || (titleMatches > 0 && phraseMatches > 0)
      ? 'high'
      : strongMatches > 0 || decisiveBodyMatches > 0
        ? 'medium'
        : 'low';
    return {
      matched: true,
      score: reasonScore,
      confidence,
      source: shopperVote === 1 ? 'shopper-vote' : audited ? 'audited-tag' : strongMatches ? 'product-data' : decisiveBodyMatches ? 'precise-description' : 'description',
      evidence
    };
  };

  const evaluate = (product, reasons, species, options = {}) => {
    if ((!options.ignoreAvailability && !isAvailable(product)) || !speciesCompatible(product, species)) {
      return { matched: false, score: -1, reasonScores: {} };
    }
    const reasonScores = {};
    reasons.forEach(reason => {
      if (!scenarioSupportsProduct(reason.id, product, species)) return;
      const result = evaluateReason(product, reason);
      if (result.matched) reasonScores[reason.id] = result;
    });
    const matches = Object.values(reasonScores);
    if (!matches.length) return { matched: false, score: -1, reasonScores };
    const coverageBonus = Math.min(matches.length - 1, 3) * 55;
    return { matched: true, score: matches.reduce((sum, item) => sum + item.score, 0) + coverageBonus, reasonScores };
  };

  const score = (product, reasons, species) => evaluate(product, reasons, species).score;

  const coverage = (products, reasons, species) => {
    const uniqueReasons = reasons.filter(reason => SCENARIOS[reason?.id])
      .filter((reason, index, all) => all.findIndex(other => other.id === reason.id) === index);
    return uniqueReasons.map(reason => ({
      ...reason,
      matchCount: products.reduce((count, product) => (
        count + (evaluate(product, [reason], species).matched ? 1 : 0)
      ), 0)
    }));
  };

  const plan = (products, reasons, species, limit = 4) => {
    const safeLimit = Math.max(0, Math.min(24, Number(limit) || 0));
    if (!safeLimit) return [];
    const uniqueReasons = reasons.filter(reason => SCENARIOS[reason?.id])
      .filter((reason, index, all) => all.findIndex(other => other.id === reason.id) === index);
    if (!uniqueReasons.length) return [];

    const candidates = products.map((product, position) => ({
      product,
      position,
      evaluation: evaluate(product, uniqueReasons, species)
    })).filter(item => item.evaluation.matched)
      .filter((item, index, all) => all.findIndex(other => other.product.handle === item.product.handle) === index);

    const selected = [];
    const covered = new Set();
    const selectedHandles = new Set();

    candidates.forEach(item => {
      item.reasonIds = uniqueReasons
        .filter(reason => item.evaluation.reasonScores[reason.id])
        .map(reason => reason.id);
    });

    const candidateCounts = Object.fromEntries(uniqueReasons.map(reason => [
      reason.id,
      candidates.filter(item => item.reasonIds.includes(reason.id)).length
    ]));

    const similarityToSelection = item => selected.reduce((highest, existing) => Math.max(
      highest,
      titleSimilarity(titleTokens(item.product), titleTokens(existing.product))
    ), 0);

    const selectionValue = (item, focusReasonId = '', coverageCounts = null) => {
      const reasonResult = focusReasonId ? item.evaluation.reasonScores[focusReasonId] : null;
      const newlyCovered = uniqueReasons.filter(reason => !covered.has(reason.id) && item.evaluation.reasonScores[reason.id]);
      const coverageGain = newlyCovered.reduce((sum, reason) => {
        const scarcity = 1 / Math.max(1, candidateCounts[reason.id]);
        return sum + 260 + scarcity * 180;
      }, 0);
      const alternativeGain = coverageCounts
        ? item.reasonIds.reduce((sum, id) => sum + (coverageCounts[id] === 1 ? 95 : coverageCounts[id] === 0 ? 210 : 0), 0)
        : 0;
      const confidenceBonus = Object.values(item.evaluation.reasonScores)
        .reduce((best, result) => Math.max(best, confidenceValue(result)), 0) * 34;
      const duplicatePenalty = similarityToSelection(item) * 190;
      const repeatedTypePenalty = selected.filter(existing => (
        productTypeKey(existing.product) && productTypeKey(existing.product) === productTypeKey(item.product)
      )).length * 12;
      return (reasonResult?.score || 0)
        + item.evaluation.score * .1
        + coverageGain
        + alternativeGain
        + confidenceBonus
        - duplicatePenalty
        - repeatedTypePenalty;
    };

    const choose = item => {
      selected.push(item);
      selectedHandles.add(item.product.handle);
      Object.keys(item.evaluation.reasonScores).forEach(id => covered.add(id));
    };

    // Build the smallest useful setup first. A strong multi-purpose product can
    // cover several selected situations, but scarce needs receive extra weight
    // so broad supplier listings cannot erase a harder-to-match requirement.
    while (selected.length < safeLimit && covered.size < uniqueReasons.length) {
      const best = candidates.filter(item => (
        !selectedHandles.has(item.product.handle) && item.reasonIds.some(id => !covered.has(id))
      )).sort((a, b) => selectionValue(b) - selectionValue(a) || a.position - b.position)[0];
      if (!best) break;
      choose(best);
    }
    const essentialHandles = new Set(selected.map(item => item.product.handle));

    // Once every possible need is represented, prefer a second distinct option
    // for singly-covered needs before adding general alternatives. This keeps
    // the page useful without turning it into a wall of near-identical imports.
    while (selected.length < safeLimit) {
      const coverageCounts = Object.fromEntries(uniqueReasons.map(reason => [
        reason.id,
        selected.filter(item => item.reasonIds.includes(reason.id)).length
      ]));
      const underCovered = uniqueReasons.some(reason => candidateCounts[reason.id] > 1 && coverageCounts[reason.id] < 2);
      if (!underCovered) break;
      const best = candidates.filter(item => (
        !selectedHandles.has(item.product.handle)
        && item.reasonIds.some(id => candidateCounts[id] > 1 && coverageCounts[id] < 2)
      )).sort((a, b) => selectionValue(b, '', coverageCounts) - selectionValue(a, '', coverageCounts) || a.position - b.position)[0];
      if (!best) break;
      choose(best);
    }

    // Fill remaining slots with maximal marginal relevance: strong matches are
    // rewarded, while near-duplicate supplier listings and repeated product
    // types are deliberately pushed down.
    while (selected.length < safeLimit) {
      const best = candidates.filter(item => !selectedHandles.has(item.product.handle))
        .sort((a, b) => selectionValue(b) - selectionValue(a) || a.position - b.position)[0];
      if (!best) break;
      choose(best);
    }

    // Diversity guard: a focused setup must not read as a wall of the same
    // import. Allow at most two near-identical listings; replace extras with
    // the strongest distinct candidate that keeps every covered need covered.
    const duplicateThreshold = 0.6;
    const familyCap = 2;
    for (let index = selected.length - 1; index > 0; index -= 1) {
      const item = selected[index];
      const familyCount = selected.filter(other => (
        other !== item && titleSimilarity(titleTokens(other.product), titleTokens(item.product)) >= duplicateThreshold
      )).length;
      if (familyCount < familyCap) continue;
      const replacement = candidates.filter(candidate => (
        !selectedHandles.has(candidate.product.handle)
        && candidate.reasonIds.every(id => (
          item.reasonIds.includes(id)
          || selected.some(other => other !== item && other.reasonIds.includes(id))
        ))
        && selected.every(other => (
          other === item || titleSimilarity(titleTokens(other.product), titleTokens(candidate.product)) < duplicateThreshold
        ))
      )).sort((a, b) => selectionValue(b) - selectionValue(a) || a.position - b.position)[0];
      if (!replacement) continue;
      selectedHandles.delete(item.product.handle);
      selected.splice(index, 1);
      selectedHandles.add(replacement.product.handle);
      selected.push(replacement);
    }

    return selected.map((item, index) => ({
      product: item.product,
      reasonIds: item.reasonIds,
      essential: essentialHandles.has(item.product.handle),
      primary: index === 0,
      score: item.evaluation.score
    }));
  };

  const rank = (products, reasons, species, limit = 4) => (
    plan(products, reasons, species, limit).map(item => item.product)
  );

  const suggestSituations = (product, limit = 6) => {
    const species = speciesFor(product);
    if (!speciesCompatible(product, species)) return [];
    const ranked = Object.entries(SCENARIOS)
      .filter(([id]) => scenarioSupportsProduct(id, product, species))
      .map(([id, scenario]) => ({
      id,
      ...scenario,
      score: evaluate(product, [{ id, title: scenario.title }], species, { ignoreAvailability: true }).score,
      vote: voteFor(product.handle, id)
    })).filter(item => item.score >= 0 || item.vote !== 0)
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

    // Keep explicit yes/no answers visible so shoppers can review or undo them
    // after returning to a product page. Do not pad the list with category-only
    // guesses: a bandana is not rain gear simply because both are apparel.
    const voted = ranked.filter(item => item.vote !== 0);
    const unreviewed = ranked.filter(item => item.vote === 0);
    // Never hide saved answers behind the suggestion limit. Shoppers need to
    // be able to inspect and reverse every vote they have made for a product.
    return [...voted, ...unreviewed.slice(0, Math.max(0, limit - voted.length))];
  };

  const voteableSituations = product => {
    const species = speciesFor(product);
    return Object.entries(SCENARIOS)
      .filter(([id]) => scenarioSupportsProduct(id, product, species))
      .map(([id, scenario]) => ({ id, ...scenario }));
  };

  const reviewCandidates = (product, limit = 3) => {
    const species = speciesFor(product);
    if (!speciesCompatible(product, species)) return [];
    const wildBird = species === 'bird' && isWildBirdProduct(product);
    const ids = tagList(product)
      .filter(tag => CATEGORY_TAGS.has(tag))
      .flatMap(tag => REVIEW_PROMPTS[wildBird ? `wild-${tag}` : tag] || []);
    return [...new Set(ids)]
      .filter(id => SCENARIOS[id] && scenarioSupportsProduct(id, product, species))
      .slice(0, Math.max(0, limit))
      .map(id => ({ id, ...SCENARIOS[id], vote: voteFor(product.handle, id), unverified: true }));
  };

  const matchQuery = (query, limit = 3) => {
    const normalizedQuery = normalize(query);
    if (normalizedQuery.length < 4) return [];
    const stopWords = new Set(['a', 'an', 'and', 'at', 'for', 'help', 'i', 'in', 'is', 'it', 'my', 'of', 'on', 'pet', 'the', 'to', 'with']);
    const queryTokens = new Set(normalizedQuery.split(' ').filter(token => token.length > 2 && !stopWords.has(token)));

    return Object.entries(SCENARIOS).map(([id, scenario]) => {
      const phrases = [scenario.title, ...(QUERY_ALIASES[id] || []), ...(RULES[id] || [])];
      let best = 0;
      let matchedPhrase = '';
      phrases.forEach(phrase => {
        const candidate = normalize(phrase);
        if (!candidate) return;
        let candidateScore = 0;
        if (normalizedQuery === candidate) candidateScore = 320;
        else if (normalizedQuery.includes(candidate) || candidate.includes(normalizedQuery)) {
          candidateScore = candidate.includes(' ') ? 220 : 115;
        } else {
          const candidateTokens = [...new Set(candidate.split(' ').filter(token => token.length > 2 && !stopWords.has(token)))];
          const overlap = candidateTokens.filter(token => queryTokens.has(token)).length;
          const coverage = candidateTokens.length ? overlap / candidateTokens.length : 0;
          const queryCoverage = queryTokens.size ? overlap / queryTokens.size : 0;
          if (overlap >= 2 && coverage >= .5 && queryCoverage >= .4) {
            candidateScore = Math.round(80 + coverage * 55 + queryCoverage * 45);
          }
        }
        if (candidateScore > best) {
          best = candidateScore;
          matchedPhrase = phrase;
        }
      });
      return { id, ...scenario, score: best, matchedPhrase };
    }).filter(item => item.score >= 110)
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
      .slice(0, limit);
  };

  window.PetPulseScenarioMatcher = Object.freeze({
    rank,
    plan,
    score,
    evaluate,
    coverage,
    speciesCompatible,
    speciesFor,
    isWildBirdProduct,
    suggestSituations,
    reviewCandidates,
    voteableSituations,
    categoriesForSituations: reasons => [...new Set(reasons.flatMap(reason => SCENARIO_CATEGORIES[reason?.id] || []))],
    matchQuery,
    voteFor,
    votedHandles,
    feedbackStorageKey: FEEDBACK_KEY,
    saveVote,
    scenarios: SCENARIOS
  });
  document.dispatchEvent(new Event('petpulse:matcher-ready'));
})();
