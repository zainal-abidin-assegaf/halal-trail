// Built-in halal risk knowledge for common food ingredients.
// This is a screening aid, not a fatwa: the final decision always rests with the
// company's Halal Supervisor (Penyelia Halal) and the certification body.

// level: 'prohibited' = haram by nature, never allowed
//        'critical'   = source-dependent; needs a valid halal certificate or proof of source
//        'low'        = generally not critical (natural, unprocessed, or on the low-risk/positive list)

export const RULES = [
  // ---- Prohibited by nature ----
  { id: 'pork', level: 'prohibited', terms: ['pork', 'babi', 'lard', 'lemak babi', 'bacon', 'ham ', 'ham,', 'pig', 'swine', 'porcine', 'char siu', 'chashu', 'minyak babi', 'kuas bulu babi', 'bristle brush'], why: 'Pig-derived material is haram.', ask: 'Remove from formula. Replace with a certified halal alternative.' },
  { id: 'alcoholic-drink', level: 'prohibited', terms: ['rum', 'rhum', 'wine', 'anggur merah', 'beer', 'bir ', 'brandy', 'whisky', 'whiskey', 'vodka', 'sake', 'mirin', 'angciu', 'ang ciu', 'arak', 'ciu', 'liqueur', 'sherry', 'khamr', 'tuak', 'cooking wine', 'shaoxing'], why: 'Khamr (intoxicating drinks), including cooking wine and rum essence made from rum, are not allowed in halal products.', ask: 'Replace with a halal-certified flavour that contains no khamr.' },
  { id: 'blood', level: 'prohibited', terms: ['blood', 'darah', 'blood plasma', 'saren'], why: 'Blood and blood products are haram.', ask: 'Remove from formula.' },
  { id: 'carmine', level: 'critical', terms: ['carmine', 'cochineal', 'e120', 'karmin'], why: 'Carmine (E120) is made from insects. Many halal bodies accept it, but it must be covered by a certificate.', ask: 'Request the halal certificate for the colour, or switch to a plant-based red.' },

  // ---- Animal-derived, source dependent ----
  { id: 'gelatin', level: 'critical', terms: ['gelatin', 'gelatine', 'gelatina', 'e441', 'agar gelatin'], why: 'Gelatin is usually made from pig or cattle skin and bone. Only certified bovine or fish gelatin is acceptable.', ask: 'Ask the supplier for a halal certificate that names the gelatin source (bovine/fish).' },
  { id: 'collagen', level: 'critical', terms: ['collagen', 'kolagen'], why: 'Collagen comes from animal skin or bone, often porcine.', ask: 'Request a halal certificate and source declaration.' },
  { id: 'meat', level: 'critical', terms: ['beef', 'sapi', 'chicken', 'ayam', 'lamb', 'kambing', 'mutton', 'duck', 'bebek', 'meat', 'daging', 'sausage', 'sosis', 'kornet', 'corned', 'nugget', 'bakso', 'meatball'], why: 'Meat must come from animals slaughtered according to Islamic rules (RPH halal).', ask: 'Request the slaughterhouse halal certificate (RPH/RPU) and product certificate.' },
  { id: 'animal-fat', level: 'critical', terms: ['tallow', 'lemak sapi', 'animal fat', 'lemak hewani', 'suet', 'shortening', 'mentega putih', 'ghee'], why: 'Animal fat and shortening may contain fat from non-halal animals or non-halal slaughter.', ask: 'Request the halal certificate for the fat or shortening.' },
  { id: 'emulsifier-mono-di', level: 'critical', terms: ['e471', 'e472', 'e472a', 'e472b', 'e472c', 'e472e', 'mono- and diglycerides', 'mono and diglycerides', 'monodigliserida', 'mono digliserida', 'monoglyceride', 'datem', 'emulsifier', 'pengemulsi'], why: 'Mono- and diglycerides (E471/E472) can be made from animal fat, including pork.', ask: 'Request a halal certificate or a vegetable-origin statement covered by a certificate.' },
  { id: 'stearates', level: 'critical', terms: ['e470', 'e470a', 'e470b', 'e473', 'e474', 'e475', 'e476', 'e477', 'e481', 'e482', 'e491', 'e492', 'e493', 'e494', 'e495', 'magnesium stearate', 'stearic acid', 'e570', 'polysorbate', 'e432', 'e433', 'e434', 'e435', 'e436', 'sodium stearoyl lactylate', 'ssl'], why: 'Fatty-acid based additives can be made from animal fat.', ask: 'Request the halal certificate.' },
  { id: 'glycerin', level: 'critical', terms: ['glycerin', 'glycerol', 'gliserin', 'e422'], why: 'Glycerin can be a by-product of animal fat or of biodiesel from mixed sources.', ask: 'Request the halal certificate and source.' },
  { id: 'l-cysteine', level: 'critical', terms: ['l-cysteine', 'l-sistein', 'e920', 'cysteine', 'dough conditioner', 'bread improver', 'pelembut roti', 'bread softener'], why: 'L-cysteine and bread improvers may be made from human hair, duck feathers, or contain enzymes from non-halal sources.', ask: 'Request the halal certificate for the improver.' },
  { id: 'enzymes', level: 'critical', terms: ['rennet', 'rennin', 'pepsin', 'lipase', 'enzyme', 'enzim', 'renet'], why: 'Enzymes can come from animal stomachs (for example pig pepsin) or from microbes grown on non-halal media.', ask: 'Request the halal certificate stating the enzyme source.' },
  { id: 'dairy', level: 'critical', terms: ['cheese', 'keju', 'whey', 'cream cheese', 'butter', 'mentega', 'milk powder', 'susu bubuk', 'skim milk', 'krim', 'cream', 'yoghurt', 'yogurt', 'casein', 'kasein', 'lactose', 'laktosa'], why: 'Dairy itself is halal, but cheese and whey use rennet or enzymes, and processed dairy can contain other critical additives.', ask: 'Request the halal certificate for the dairy ingredient.' },
  { id: 'flavour', level: 'critical', terms: ['flavour', 'flavor', 'perisa', 'essence', 'esens', 'aroma', 'natural flavouring', 'vanilla extract', 'ekstrak vanili'], why: 'Flavours often use ethanol as a carrier or contain animal-derived components. Extracts may be made with alcohol.', ask: 'Request the halal certificate for the flavour.' },
  { id: 'colour', level: 'critical', terms: ['colour', 'color', 'pewarna', 'e101', 'e104', 'e110', 'e122', 'e124', 'e129', 'e132', 'e133', 'e150', 'caramel colour', 'karamel'], why: 'Colours can be dissolved in non-halal carriers or coated with gelatin.', ask: 'Request the halal certificate for the colour.' },
  { id: 'vinegar-fermented', level: 'critical', terms: ['vinegar', 'cuka', 'wine vinegar', 'soy sauce', 'kecap', 'shoyu', 'tapai', 'tape ', 'yeast extract', 'ekstrak ragi', 'msg', 'e621', 'monosodium glutamate', 'hydrolysed protein', 'hvp'], why: 'Fermented products and flavour enhancers can involve alcohol, wine, or non-halal growth media.', ask: 'Request the halal certificate.' },
  { id: 'vitamins', level: 'critical', terms: ['vitamin a', 'vitamin d', 'vitamin d3', 'omega-3', 'fish oil', 'premix', 'fortificant'], why: 'Vitamin premixes may use gelatin coating or animal-derived carriers.', ask: 'Request the halal certificate for the premix.' },
  { id: 'processed-oil', level: 'critical', terms: ['margarine', 'margarin', 'cooking oil', 'minyak goreng', 'palm oil', 'minyak sawit', 'vegetable oil', 'minyak nabati', 'frying oil'], why: 'Refined oils are usually plant-based but may use processing aids or be blended with animal fat. A certificate is expected.', ask: 'Request the halal certificate for the oil or margarine.' },
  { id: 'chocolate', level: 'critical', terms: ['chocolate', 'cokelat', 'coklat', 'compound', 'cocoa butter'], why: 'Chocolate products can contain emulsifiers, flavours, and dairy from uncertified sources.', ask: 'Request the halal certificate.' },
  { id: 'flour', level: 'critical', terms: ['wheat flour', 'tepung terigu', 'fortified flour'], why: 'Wheat flour in Indonesia is fortified with a vitamin and mineral premix, so a certificate is required.', ask: 'Request the halal certificate for the flour.' },
  { id: 'sugar-refined', level: 'critical', terms: ['refined sugar', 'gula rafinasi', 'icing sugar', 'gula halus', 'brown sugar'], why: 'Refined sugar may be filtered through bone char.', ask: 'Request the halal certificate for refined sugar.' },
  { id: 'baking-aid', level: 'critical', terms: ['baking powder', 'yeast', 'ragi', 'instant yeast', 'ragi instan', 'release agent', 'anti-foaming', 'antifoam'], why: 'Processing aids and yeast products can contain emulsifiers or be produced on non-halal media.', ask: 'Request the halal certificate.' },

  // ---- Low risk (natural / positive list) ----
  { id: 'water', level: 'low', terms: ['water', 'air ', 'air,', 'air mineral', 'ice', 'es batu'], why: 'Water is not a critical material.', ask: null },
  { id: 'salt', level: 'low', terms: ['salt', 'garam', 'iodized salt', 'garam beryodium'], why: 'Salt is a low-risk material.', ask: null },
  { id: 'produce', level: 'low', terms: ['vegetable', 'sayur', 'fruit', 'buah', 'onion', 'bawang', 'garlic', 'chili', 'cabai', 'cabe', 'ginger', 'jahe', 'turmeric', 'kunyit', 'lemongrass', 'serai', 'pandan', 'banana', 'pisang', 'coconut', 'kelapa', 'santan', 'potato', 'kentang', 'cassava', 'singkong', 'rice', 'beras', 'corn', 'jagung', 'peanut', 'kacang', 'soybean', 'kedelai', 'egg', 'telur', 'fresh fish', 'ikan segar', 'pepper', 'lada', 'merica', 'cinnamon', 'kayu manis', 'cocoa powder', 'kakao bubuk', 'tea leaves', 'daun teh', 'coffee beans', 'biji kopi', 'palm sugar', 'gula aren', 'gula merah', 'gula kelapa', 'honey', 'madu'], why: 'Fresh produce, eggs, fish and natural spices are generally low risk when not processed with other additives.', ask: null },
  { id: 'simple-chemicals', level: 'low', terms: ['baking soda', 'soda kue', 'sodium bicarbonate', 'citric acid', 'asam sitrat', 'e330', 'e500', 'calcium carbonate', 'e170'], why: 'Common mineral and synthetic additives are generally low risk.', ask: null },
];

// Common halal certification bodies. BPJPH maintains the official list of foreign
// bodies whose certificates are recognised in Indonesia; always verify there.
export const ISSUERS = [
  'BPJPH (Indonesia)',
  'LPPOM MUI (Indonesia, legacy)',
  'JAKIM (Malaysia)',
  'MUIS (Singapore)',
  'IFANCA (USA)',
  'HFA (UK)',
  'HFCE (Europe)',
  'ICCV (Thailand, CICOT)',
  'Other foreign body',
];

function normalise(text) {
  return ` ${String(text || '').toLowerCase().replace(/[()[\]{}*]/g, ' ').replace(/\s+/g, ' ')} `;
}

function matchTerm(hay, term) {
  const t = term.toLowerCase();
  if (/^e\d{3,4}[a-z]?$/.test(t)) {
    // E-numbers: match "E471", "E 471", "INS 471"
    const num = t.slice(1);
    return new RegExp(`(^|[^a-z0-9])(e|ins)\\s?-?${num}([^0-9]|$)`).test(hay);
  }
  if (t.endsWith(' ') || t.endsWith(',')) return hay.includes(` ${t.trim()} `) || hay.includes(` ${t.trim()},`);
  return new RegExp(`(^|[^a-z])${t.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')}([^a-z]|$)`).test(hay);
}

const LEVEL_ORDER = { prohibited: 3, critical: 2, unknown: 1, low: 0 };

/**
 * Assess one ingredient name. Returns { name, level, matches: [{id, why, ask}] }.
 * level is 'prohibited' | 'critical' | 'low' | 'unknown'.
 */
export function assessIngredient(name) {
  const hay = normalise(name);
  const matches = [];
  for (const rule of RULES) {
    if (rule.terms.some((t) => matchTerm(hay, t))) matches.push(rule);
  }
  // "Non-alcoholic", "halal rum flavour" or wine vinegar are source-dependent, not haram by name.
  // They still match the flavour/vinegar rules, so they stay critical.
  const filtered = matches.filter(
    (r) => !(r.id === 'alcoholic-drink' && /non[- ]?alcohol|tanpa alkohol|halal|vinegar|cuka/.test(hay)),
  );
  // The most severe matching rule wins; 'unknown' only when nothing matched.
  const level = filtered.length
    ? filtered.reduce((acc, r) => (LEVEL_ORDER[r.level] > LEVEL_ORDER[acc] ? r.level : acc), 'low')
    : 'unknown';
  return {
    name: String(name).trim(),
    level,
    matches: filtered.map((r) => ({ id: r.id, level: r.level, why: r.why, ask: r.ask })),
  };
}

/**
 * Split a label-style ingredient list into individual ingredients.
 * Handles commas, semicolons, new lines and nested brackets: "Margarine (palm oil, E471), sugar".
 */
export function splitIngredients(text) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of String(text || '')) {
    if (ch === '(' || ch === '[') depth += 1;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if ((ch === ',' || ch === ';' || ch === '\n') && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out
    .map((s) => s.replace(/^\s*(ingredients|komposisi|bahan)\s*:\s*/i, '').replace(/\.$/, '').trim())
    .filter(Boolean)
    .slice(0, 80);
}

export function assessIngredientList(text) {
  const items = splitIngredients(text).map(assessIngredient);
  const summary = { prohibited: 0, critical: 0, low: 0, unknown: 0 };
  for (const i of items) summary[i.level] += 1;
  const verdict = summary.prohibited
    ? 'not-halal'
    : summary.critical
      ? 'needs-certificates'
      : summary.unknown
        ? 'review'
        : 'low-risk';
  return { items, summary, verdict };
}
