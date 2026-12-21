import { STARTER } from '../data/starter';
import { covers, key } from './match';
import { formatAmount, toBase } from './ingredients';
import type { AppData, FoodItem, Ingredient, Recipe, ShopExtra } from './types';

export function allRecipes(d: AppData): Recipe[] {
  const own = new Map(d.recipes.map((r) => [r.id, r]));
  const list = STARTER.map((r) => own.get(r.id) || r);
  for (const r of d.recipes) if (!STARTER.some((s) => s.id === r.id)) list.push(r);
  return list;
}

export function recipeById(d: AppData, id: string): Recipe | undefined {
  return d.recipes.find((r) => r.id === id) || STARTER.find((r) => r.id === id);
}

export type Status = 'have' | 'staple' | 'missing';

export interface IngStatus {
  ing: Ingredient;
  status: Status;
  coveredBy?: string;
}

/** Basic things nearly every kitchen has, never flagged as missing. */
const ALWAYS = ['water', 'boiling water', 'ice'];

export function ingredientStatus(d: AppData, ing: Ingredient): IngStatus {
  const n = ing.name;
  if (ALWAYS.includes(n.toLowerCase())) return { ing, status: 'staple' };
  const food = d.food.find((f) => covers(f.name, n));
  if (food) return { ing, status: 'have', coveredBy: food.name };
  const staple = d.staples.find((s) => covers(s.name, n));
  if (staple && staple.inStock) return { ing, status: 'staple', coveredBy: staple.name };
  return { ing, status: 'missing' };
}

export function recipeStatus(d: AppData, r: Recipe): IngStatus[] {
  return r.ings.map((i) => ingredientStatus(d, i));
}

export function missingOf(d: AppData, r: Recipe): Ingredient[] {
  return recipeStatus(d, r).filter((s) => s.status === 'missing').map((s) => s.ing);
}

/** Days from today until a use-by date (negative = past). */
export function daysLeft(iso: string, today = new Date()): number {
  const [y, m, dd] = iso.split('-').map(Number);
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((new Date(y, m - 1, dd).getTime() - t.getTime()) / 86400000);
}

export type BadgeLevel = 'red' | 'amber' | 'green' | 'jar';

export function badge(f: FoodItem, today = new Date()): { level: BadgeLevel; text: string } | null {
  if (f.jar && !f.perish) return { level: 'jar', text: 'Jar: check once opened' };
  if (!f.perish || !f.useBy) return null;
  const n = daysLeft(f.useBy, today);
  const when = n < 0 ? 'Past use-by' : n === 0 ? 'Use today' : n === 1 ? 'Use by tomorrow' : `Use by ${shortDate(f.useBy)}`;
  const text = f.estimated && n > 0 ? `${when} (est.)` : when;
  return { level: n <= 0 ? 'red' : n <= 2 ? 'amber' : 'green', text };
}

export function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const diff = daysLeft(iso);
  if (diff >= 0 && diff < 7) return dt.toLocaleDateString('en-GB', { weekday: 'short' });
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/**
 * Recipes ranked for "Plan from my Ocado shop": most ingredients already in the kitchen,
 * with a bonus for using up food that goes off soon.
 */
export function suggest(d: AppData, recipes: Recipe[]): { r: Recipe; have: number; total: number; usesSoon: string[] }[] {
  const soon = d.food.filter((f) => f.perish && f.useBy && daysLeft(f.useBy) <= 3);
  return recipes
    .map((r) => {
      const st = recipeStatus(d, r);
      const have = st.filter((s) => s.status !== 'missing').length;
      const usesSoon = soon.filter((f) => r.ings.some((i) => covers(f.name, i.name))).map((f) => f.name);
      const fromShop = st.filter((s) => s.status === 'have').length;
      return { r, have, total: r.ings.length, usesSoon, score: have / r.ings.length + fromShop * 0.05 + usesSoon.length * 0.3 };
    })
    .filter((x) => x.have > 0 && x.score > 0.3)
    .sort((a, b) => b.score - a.score);
}

export interface ShopLine {
  id: string;
  name: string;
  amount: string;
  from: string[];
  buy?: string; // last Ocado product bought for this
  packs?: number;
  extra?: ShopExtra;
}

function packSize(product: string): { qty: number; unit: string } | null {
  const m = product.match(/(\d+(?:\.\d+)?)\s?(kg|g|ml|l)\b/i);
  if (!m) return null;
  return toBase(Number(m[1]), m[2].toLowerCase());
}

/** Shopping list for the planned meals between two dates, plus extra items and run-out staples. */
export function shoppingList(d: AppData, from: string, to: string): ShopLine[] {
  const lines = new Map<string, { name: string; qty: number | null; unit: string; from: Set<string> }>();
  for (const [slot, entry] of Object.entries(d.plan)) {
    const date = slot.split('|')[0];
    if (date < from || date > to) continue;
    const r = recipeById(d, entry.recipeId);
    if (!r) continue;
    const factor = entry.servings / r.serves;
    for (const ing of missingOf(d, r)) {
      const base = ing.qty !== null ? toBase(ing.qty * factor, ing.unit) : { qty: null as number | null, unit: ing.unit };
      const k = key(ing.name) + '|' + base.unit;
      const cur = lines.get(k);
      if (cur) {
        if (cur.qty !== null && base.qty !== null) cur.qty += base.qty;
        cur.from.add(r.name);
      } else lines.set(k, { name: ing.name, qty: base.qty, unit: base.unit, from: new Set([r.name]) });
    }
  }
  const out: ShopLine[] = [];
  for (const [k, l] of lines) {
    const product = [...d.products].reverse().find((p) => covers(p.name, l.name));
    let packs: number | undefined;
    if (product && l.qty !== null) {
      const ps = packSize(product.name);
      if (ps && ps.unit === l.unit) packs = Math.max(1, Math.ceil(l.qty / ps.qty));
    }
    out.push({ id: 'r:' + k, name: l.name, amount: formatAmount(l.qty, l.unit), from: [...l.from], buy: product?.name, packs });
  }
  for (const s of d.staples.filter((s) => !s.inStock)) {
    out.push({ id: 's:' + s.name.toLowerCase(), name: s.name, amount: '', from: ['Staple ran out'] });
  }
  for (const e of d.extras) {
    // Already on the list from a planned meal: don't show it twice.
    if (e.from && out.some((l) => l.id.startsWith('r:') && l.from.includes(e.from!) && covers(l.name, e.name) && covers(e.name, l.name))) continue;
    const product = [...d.products].reverse().find((p) => covers(p.name, e.name));
    out.push({ id: 'e:' + e.id, name: e.name, amount: formatAmount(e.qty, e.unit), from: e.from ? [e.from] : ['Added by you'], buy: product?.name, extra: e });
  }
  return out;
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}
