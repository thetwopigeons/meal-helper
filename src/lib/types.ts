export type Meal = 'Breakfast' | 'Lunch' | 'Dinner';
export const MEALS: Meal[] = ['Breakfast', 'Lunch', 'Dinner'];
export const COOKS = ['Hob', 'Oven bake', 'Slow cooker', 'Air fryer', 'No cook'] as const;
export const TYPES = ['British', 'Italian', 'Indian', 'Asian', 'Mexican', 'Spanish', 'French', 'Middle Eastern', 'American', 'Other'] as const;

/** One ingredient line, e.g. "400 g chicken thighs". */
export interface Ingredient {
  qty: number | null;
  unit: string;
  name: string;
}

export interface Recipe {
  id: string;
  name: string;
  meal: Meal;
  type: string;
  cook: string;
  time: number; // minutes
  serves: number;
  gf: boolean; // gluten-free
  kids: boolean; // kids-only recipe
  ings: Ingredient[];
  steps: string[];
  source?: string; // web link it came from
  notes?: string;
  starter?: boolean; // part of the built-in library
}

/** Something in the kitchen ("Food I have"). */
export interface FoodItem {
  id: string;
  name: string; // as shown, e.g. Ocado product name
  perish: boolean; // gets a use-by badge
  useBy?: string; // ISO date (yyyy-mm-dd)
  estimated?: boolean; // use-by date is our estimate
  jar?: boolean; // keeps a while once opened
  source: string; // "Ocado, 19 Dec" / "Added by you" / "Marked from <recipe>"
  added: string; // ISO date
}

export interface Staple {
  name: string;
  inStock: boolean;
}

export interface PlanEntry {
  recipeId: string;
  servings: number;
}

/** A saved week: weekday index (0 = Monday) + meal -> entry. */
export interface SavedWeek {
  id: string;
  name: string;
  slots: Record<string, PlanEntry>; // key "0|Dinner"
}

export interface ShopExtra {
  id: string;
  name: string;
  qty: number | null;
  unit: string;
  from?: string;
  done?: boolean;
}

/** A product seen on a past Ocado receipt, used to suggest what to buy. */
export interface Product {
  name: string;
  lastBought: string;
}

export interface AppData {
  recipes: Recipe[]; // the user's own, imported and edited recipes (override starter ones with the same id)
  favourites: string[];
  hidden: string[]; // discarded recipes
  food: FoodItem[];
  staples: Staple[];
  plan: Record<string, PlanEntry>; // key "2026-12-21|Dinner"
  weeks: SavedWeek[];
  extras: ShopExtra[];
  ticked: string[]; // shopping list keys already bought
  products: Product[];
}

export const EMPTY: AppData = {
  recipes: [],
  favourites: [],
  hidden: [],
  food: [],
  staples: [],
  plan: {},
  weeks: [],
  extras: [],
  ticked: [],
  products: [],
};
