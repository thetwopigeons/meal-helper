import { parseIngredient } from '../lib/ingredients';
import type { Meal, Recipe } from '../lib/types';
import { BREAKFASTS } from './breakfast';
import { LUNCHES } from './lunch';
import { DINNERS } from './dinner';

/**
 * Starter recipe library. Each entry:
 * [id, name, type, cook, minutes, serves, gluten-free, kids-only, ingredients, method]
 * Ingredients are written "amount unit ingredient". Default serves 4 (2 adults, 2 young children);
 * kids-only recipes serve 2 children.
 */
export type Row = [string, string, string, string, number, number, boolean, boolean, string[], string[]];

function build(meal: Meal, rows: Row[]): Recipe[] {
  return rows.map(([id, name, type, cook, time, serves, gf, kids, ings, steps]) => ({
    id, name, meal, type, cook, time, serves, gf, kids, ings: ings.map(parseIngredient), steps, starter: true,
  }));
}

export const STARTER: Recipe[] = [...build('Breakfast', BREAKFASTS), ...build('Lunch', LUNCHES), ...build('Dinner', DINNERS)];
