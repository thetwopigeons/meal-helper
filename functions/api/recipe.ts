// Cloudflare Pages Function: /api/recipe?url=<recipe page>
// Fetches a recipe page and returns the recipe data that most recipe sites publish (schema.org Recipe).

interface Out { name: string; ingredients: string[]; steps: string[]; minutes: number | null; serves: number | null; category: string; cuisine: string; source: string }

function minutes(iso: unknown): number | null {
  if (typeof iso !== 'string') return null;
  const m = iso.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/);
  if (!m) return null;
  const t = Number(m[1] || 0) * 1440 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
  return t || null;
}

function text(x: unknown): string {
  return String(x ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
}

function steps(x: unknown): string[] {
  if (!x) return [];
  if (typeof x === 'string') return x.split(/\n+/).map(text).filter(Boolean);
  if (Array.isArray(x)) return x.flatMap((s) => (typeof s === 'string' ? [text(s)] : s && typeof s === 'object' && 'itemListElement' in s ? steps((s as { itemListElement: unknown }).itemListElement) : [text((s as { text?: unknown })?.text ?? (s as { name?: unknown })?.name)])).filter(Boolean);
  return [];
}

function findRecipe(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) { for (const n of node) { const r = findRecipe(n); if (r) return r; } return null; }
  const o = node as Record<string, unknown>;
  const t = o['@type'];
  if (t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))) return o;
  if (o['@graph']) return findRecipe(o['@graph']);
  return null;
}

export const onRequestGet = async ({ request }: { request: Request }) => {
  const target = new URL(request.url).searchParams.get('url') || '';
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  let u: URL;
  try { u = new URL(target); } catch { return json({ error: 'That does not look like a web link.' }, 400); }
  if (!/^https?:$/.test(u.protocol)) return json({ error: 'That does not look like a web link.' }, 400);
  let html = '';
  try {
    const res = await fetch(u.toString(), { headers: { 'user-agent': 'Mozilla/5.0 (compatible; MealHelper/1.0)', accept: 'text/html' } });
    if (!res.ok) return json({ error: `The site said no (error ${res.status}). Try pasting the recipe text instead.` }, 502);
    html = await res.text();
  } catch {
    return json({ error: 'Could not reach that site. Try pasting the recipe text instead.' }, 502);
  }
  let recipe: Record<string, unknown> | null = null;
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { recipe = findRecipe(JSON.parse(m[1])); } catch { /* skip */ }
    if (recipe) break;
  }
  if (!recipe) return json({ error: 'No recipe details found on that page. Try pasting the recipe text instead.' }, 422);
  const yieldRaw = Array.isArray(recipe.recipeYield) ? recipe.recipeYield[0] : recipe.recipeYield;
  const serves = parseInt(String(yieldRaw ?? ''), 10);
  const out: Out = {
    name: text(recipe.name),
    ingredients: (Array.isArray(recipe.recipeIngredient) ? recipe.recipeIngredient : []).map(text).filter(Boolean),
    steps: steps(recipe.recipeInstructions),
    minutes: minutes(recipe.totalTime) ?? ((minutes(recipe.prepTime) ?? 0) + (minutes(recipe.cookTime) ?? 0) || null),
    serves: isNaN(serves) ? null : serves,
    category: text(Array.isArray(recipe.recipeCategory) ? recipe.recipeCategory[0] : recipe.recipeCategory),
    cuisine: text(Array.isArray(recipe.recipeCuisine) ? recipe.recipeCuisine[0] : recipe.recipeCuisine),
    source: u.toString(),
  };
  return json(out);
};
