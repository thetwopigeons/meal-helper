import { parseIngredient } from './ingredients';
import type { Meal, Recipe } from './types';

/** Read CSV text (Excel-style: quoted cells may contain commas and new lines). */
export function readCsv(text: string): string[][] {
  text = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

export interface CsvRecipe { recipe: Recipe; warnings: string[] }

const yes = (s: string) => /^(y|yes|true|1)$/i.test(s.trim());

export function recipesFromCsv(text: string, makeId: () => string): CsvRecipe[] {
  const rows = readCsv(text);
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (r: string[], name: string) => (head.indexOf(name) >= 0 ? (r[head.indexOf(name)] || '').trim() : '');
  return rows.slice(1).map((r) => {
    const warnings: string[] = [];
    const mealRaw = col(r, 'meal');
    const meal = (['Breakfast', 'Lunch', 'Dinner'].find((m) => m.toLowerCase() === mealRaw.toLowerCase()) || 'Dinner') as Meal;
    if (!mealRaw) warnings.push('No meal given, set to Dinner');
    const gfRaw = col(r, 'gluten_free');
    if (/check/i.test(gfRaw)) warnings.push('Check whether it is gluten-free');
    const ings = col(r, 'ingredients').split(/\n/).map((s) => s.replace(/^[-•*]\s*/, '').trim()).filter(Boolean).map(parseIngredient);
    const steps = col(r, 'method').split(/\n/).map((s) => s.replace(/^\d+[.)]\s*/, '').trim()).filter(Boolean);
    if (!ings.length) warnings.push('No ingredients');
    if (!steps.length) warnings.push('No method');
    const time = parseInt(col(r, 'time_minutes'), 10);
    const serves = parseInt(col(r, 'serves'), 10);
    return {
      warnings,
      recipe: {
        id: makeId(),
        name: col(r, 'name') || 'Untitled recipe',
        meal,
        type: col(r, 'type') || 'Other',
        cook: col(r, 'cook_method') || 'Hob',
        time: isNaN(time) ? 30 : time,
        serves: isNaN(serves) ? 4 : serves,
        gf: yes(gfRaw),
        kids: yes(col(r, 'kids_only')),
        ings,
        steps,
        source: col(r, 'source_url') || undefined,
        notes: col(r, 'notes') || undefined,
      },
    };
  });
}

export const CSV_HEADER = 'name,meal,type,cook_method,time_minutes,serves,gluten_free,kids_only,ingredients,method,source_url,notes';
