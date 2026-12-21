import type { Ingredient } from './types';

const UNITS: Record<string, string> = {
  g: 'g', gram: 'g', grams: 'g', gr: 'g',
  kg: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', kilograms: 'kg',
  ml: 'ml', millilitre: 'ml', millilitres: 'ml', milliliter: 'ml', milliliters: 'ml',
  l: 'l', litre: 'l', litres: 'l', liter: 'l', liters: 'l',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp', tbs: 'tbsp',
  cup: 'cup', cups: 'cup',
  pinch: 'pinch', pinches: 'pinch',
  handful: 'handful', handfuls: 'handful',
  clove: 'cloves', cloves: 'cloves',
  tin: 'tins', tins: 'tins', can: 'tins', cans: 'tins',
  slice: 'slices', slices: 'slices',
  pack: 'packs', packs: 'packs', packet: 'packs', packets: 'packs',
  pouch: 'pouches', pouches: 'pouches',
  jar: 'jars', jars: 'jars',
  bunch: 'bunches', bunches: 'bunches',
  sprig: 'sprigs', sprigs: 'sprigs',
  piece: 'pieces', pieces: 'pieces',
  knob: 'knob', drizzle: 'drizzle', splash: 'splash',
};

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

function parseNumber(s: string): number | null {
  s = s.trim();
  if (!s) return null;
  for (const [f, v] of Object.entries(FRACTIONS)) {
    if (s === f) return v;
    if (s.endsWith(f)) { const w = parseFloat(s.slice(0, -f.length)); if (!isNaN(w)) return w + v; }
  }
  const frac = s.match(/^(\d+)\/(\d+)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const n = Number(s);
  return isNaN(n) ? null : n;
}

/** Parse "400g chicken thighs", "2 tbsp olive oil", "1 ½ tsp salt", "salt and pepper". */
export function parseIngredient(line: string): Ingredient {
  let s = line.trim().replace(/\s+/g, ' ');
  // "400g" -> "400 g"
  s = s.replace(/^(\d+)[.,](\d+)/, '$1.$2').replace(/^(\d+(?:\.\d+)?)([a-zA-Z]+)\b/, '$1 $2');
  const parts = s.split(' ');
  let qty: number | null = null;
  let i = 0;
  const first = parseNumber(parts[0] || '');
  if (first !== null) {
    qty = first;
    i = 1;
    // "1 ½" or "1 1/2"
    const second = parts[1] ? parseNumber(parts[1]) : null;
    if (second !== null && second < 1) { qty += second; i = 2; }
    // ranges "2-3": take the first number
  } else {
    const range = (parts[0] || '').match(/^(\d+(?:\.\d+)?)[-–](\d+(?:\.\d+)?)$/);
    if (range) { qty = Number(range[1]); i = 1; }
  }
  let unit = '';
  if (qty !== null && parts[i]) {
    const u = UNITS[parts[i].toLowerCase().replace(/\.$/, '')];
    if (u) { unit = u; i++; }
  }
  let name = parts.slice(i).join(' ').replace(/^of /i, '').trim();
  if (!name) name = s;
  return { qty, unit, name };
}

export function ingredientToString(i: Ingredient): string {
  return [i.qty !== null ? formatQty(i.qty) : '', i.unit, i.name].filter(Boolean).join(' ');
}

function niceNumber(n: number): string {
  if (n >= 10) return String(Math.round(n));
  const whole = Math.floor(n);
  const rest = n - whole;
  const fr: [number, string][] = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];
  let best = fr[0];
  for (const f of fr) if (Math.abs(rest - f[0]) < Math.abs(rest - best[0])) best = f;
  const w = best[0] === 1 ? whole + 1 : whole;
  if (Math.abs(rest - best[0]) > 0.09) return String(Math.round(n * 10) / 10);
  if (!best[1]) return String(w);
  return w ? `${w}${best[1]}` : best[1];
}

export function formatQty(n: number): string {
  return niceNumber(n);
}

/** Amount text for a scaled ingredient, e.g. "1.2 kg", "1½ tbsp", "3". */
export function formatAmount(qty: number | null, unit: string, factor = 1): string {
  if (qty === null) return '';
  let q = qty * factor;
  let u = unit;
  if (u === 'g' && q >= 1000) { q = q / 1000; u = 'kg'; }
  if (u === 'ml' && q >= 1000) { q = q / 1000; u = 'l'; }
  if (u === 'g' || u === 'ml') {
    q = q >= 100 ? Math.round(q / 5) * 5 : Math.round(q);
    return `${q}${u}`;
  }
  if (u === 'kg' || u === 'l') return `${Math.round(q * 100) / 100}${u}`;
  return [formatQty(q), u].filter(Boolean).join(' ');
}

/** Convert to a base unit so amounts can be added up. */
export function toBase(qty: number, unit: string): { qty: number; unit: string } {
  if (unit === 'kg') return { qty: qty * 1000, unit: 'g' };
  if (unit === 'l') return { qty: qty * 1000, unit: 'ml' };
  return { qty, unit };
}
