/**
 * Ingredient matching. Decides whether something in the kitchen (often an Ocado product
 * name like "M&S Chicken Thighs 1kg") covers a recipe ingredient (like "chicken thighs").
 *
 * Rules:
 * - Ignores capitals, accents, punctuation, plurals, pack sizes and word order.
 * - Ignores preparation and size words ("fresh", "chopped", "large").
 * - A specific item covers a general ingredient ("medium curry powder" covers "curry powder"),
 *   but not the other way round.
 * - Allows one typo in longer words ("curry poder").
 * - A product that is a different kind of food (soup, crisps, tortilla...) does not count,
 *   so "Spinach tortilla" does not cover "spinach".
 */

const IGNORE = new Set([
  'fresh', 'large', 'small', 'big', 'chopped', 'finely', 'roughly', 'sliced', 'diced', 'grated', 'minced', 'crushed',
  'peeled', 'boneless', 'skinless', 'free', 'range', 'organic', 'optional', 'to', 'serve', 'taste', 'of', 'and', 'a',
  'the', 'for', 'or', 'pack', 'packs', 'per', 'x', 'about', 'plus', 'extra', 'good', 'quality', 'ripe', 'perfectly',
  'ocado', 'tesco', 'sainsbury', 'sainsburys', 'waitrose', 'ms', 'm&s', 'by', 'with', 'in', 'into', 'cut', 'pieces',
  'piece', 'halved', 'drained', 'rinsed', 'trimmed', 'softened', 'melted', 'cooked', 'raw', 'thinly', 'thickly',
  'heaped', 'level', 'loose', 'british', 'whole', 'tin', 'tins', 'can', 'jar', 'bag',
]);

/** Words that turn a product into a different kind of food. */
const PRODUCT_TYPES = new Set([
  'soup', 'sauce', 'tortilla', 'crisp', 'chip', 'straw', 'bar', 'thin', 'bake', 'chutney', 'dip', 'houmous', 'hummus',
  'juice', 'cracker', 'cake', 'biscuit', 'toothpaste', 'smoothie', 'pie', 'pizza', 'sandwich', 'wrap', 'salad', 'quiche',
  'ready', 'meal', 'pot', 'snack', 'cereal', 'yogurt', 'yoghurt', 'caramelised', 'pickled', 'flavour', 'flavoured',
  'coated', 'marinated', 'noodle', 'vermicelli', 'pesto', 'stock', 'paste', 'puree', 'powder', 'oil', 'vinegar', 'milk', 'cream', 'cheese', 'butter',
]);

function singular(w: string): string {
  if (w.length <= 3) return w;
  if (w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.endsWith('oes')) return w.slice(0, -2);
  if (w.endsWith('ches') || w.endsWith('shes') || w.endsWith('xes') || w.endsWith('sses')) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
  return w;
}

const ALIASES: Record<string, string> = {
  yoghurt: 'yogurt', hummus: 'houmous', courgette: 'courgette', zucchini: 'courgette', aubergine: 'aubergine',
  eggplant: 'aubergine', coriander: 'coriander', cilantro: 'coriander', scallion: 'spring onion', garbanzo: 'chickpea',
  capsicum: 'pepper', prawn: 'prawn', shrimp: 'prawn', mince: 'mince', ground: 'mince', creme: 'creme', fraiche: 'fraiche',
  puree: 'puree', 'purée': 'puree', mangetout: 'mangetout', 'easy-peeler': 'easy peeler',
};

export function words(s: string): string[] {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((w) => w && !/^\d/.test(w) && !/^\d*(g|kg|ml|l|cl)$/.test(w))
    .map((w) => ALIASES[w] || w)
    .flatMap((w) => w.split(' '))
    .map(singular)
    .filter((w) => !IGNORE.has(w));
}

/** Normalised key used to compare and group ingredients. */
export function key(s: string): string {
  return words(s).sort().join(' ');
}

function close(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  // Levenshtein distance <= 1
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** Does the kitchen item `have` cover the recipe ingredient `need`? */
export function covers(have: string, need: string): boolean {
  // "vegetable or rapeseed oil": either one will do.
  const alts = need.split(',')[0].split(/\s+or\s+/i);
  if (alts.length > 1) {
    const head = alts[alts.length - 1].trim().split(/\s+/).pop() || '';
    return alts.some((a) => covers(have, a.trim().split(/\s+/).length === 1 ? `${a.trim()} ${head}` : a));
  }
  const n = words(need);
  const h = words(have);
  if (!n.length || !h.length) return false;
  const allFound = n.every((w) => h.some((x) => close(x, w)));
  if (!allFound) return false;
  // The product must not be a different kind of food from what the recipe wants.
  for (const w of h) if (PRODUCT_TYPES.has(w) && !n.some((x) => close(x, w))) return false;
  return true;
}

export function findCover<T>(items: T[], name: (t: T) => string, need: string): T | undefined {
  return items.find((t) => covers(name(t), need));
}
