import { useState } from 'react';
import { useStore } from '../lib/store';
import { allRecipes, newId, recipeById } from '../lib/recipes';
import { ingredientToString, parseIngredient } from '../lib/ingredients';
import { COOKS, MEALS, TYPES, type Meal, type Recipe } from '../lib/types';
import { Chips, Top, useNav } from '../ui';

export default function RecipeEdit({ id, draft }: { id?: string; draft?: unknown }) {
  const { data, update } = useStore();
  const nav = useNav();
  const existing = id ? recipeById(data, id) : undefined;
  const start: Partial<Recipe> = existing || (draft as Partial<Recipe>) || {};
  const types = Array.from(new Set([...TYPES, ...allRecipes(data).map((r) => r.type)]));

  const [name, setName] = useState(start.name || '');
  const [meal, setMeal] = useState<Meal>(start.meal || 'Dinner');
  const [type, setType] = useState(start.type || 'British');
  const [cook, setCook] = useState(start.cook || 'Hob');
  const [time, setTime] = useState(String(start.time || 30));
  const [serves, setServes] = useState(String(start.serves || 4));
  const [gf, setGf] = useState(!!start.gf);
  const [kids, setKids] = useState(!!start.kids);
  const [ings, setIngs] = useState((start.ings || []).map(ingredientToString).join('\n'));
  const [steps, setSteps] = useState((start.steps || []).join('\n'));
  const [notes, setNotes] = useState(start.notes || '');
  const [error, setError] = useState('');

  const save = () => {
    const ingList = ings.split('\n').map((s) => s.replace(/^[-•*]\s*/, '').trim()).filter(Boolean).map(parseIngredient);
    const stepList = steps.split('\n').map((s) => s.replace(/^\d+[.)]\s*/, '').trim()).filter(Boolean);
    if (!name.trim()) return setError('Give the recipe a name.');
    if (!ingList.length) return setError('Add at least one ingredient.');
    const recipe: Recipe = {
      id: existing?.id || newId(),
      name: name.trim(), meal, type, cook,
      time: Math.max(1, parseInt(time, 10) || 30),
      serves: Math.max(1, parseInt(serves, 10) || 4),
      gf, kids, ings: ingList, steps: stepList,
      source: start.source, notes: notes.trim() || undefined, starter: existing?.starter,
    };
    update((d) => ({ recipes: [...d.recipes.filter((r) => r.id !== recipe.id), recipe] }));
    nav.toast(existing ? 'Recipe saved.' : 'Recipe added to your list.');
    if (existing) nav.back();
    else nav.tab({ name: 'recipes' });
  };

  return (
    <>
      <Top title={existing ? 'Edit recipe' : 'New recipe'} />
      <div className="content stack">
        {start.source && !existing && <div className="banner ok">Imported from {start.source}. Check the details, pick the categories, then save.</div>}
        <label className="field">Name<input type="text" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div className="row">
          <label className="field grow">Time (minutes)<input type="number" inputMode="numeric" value={time} onChange={(e) => setTime(e.target.value)} /></label>
          <label className="field grow">Serves<input type="number" inputMode="numeric" value={serves} onChange={(e) => setServes(e.target.value)} /></label>
        </div>
        <div className="field"><b className="small">Meal</b><Chips options={MEALS} value={meal} onChange={setMeal} /></div>
        <div className="field"><b className="small">Type</b><Chips options={types} value={type} onChange={setType} /></div>
        <div className="field"><b className="small">Cook</b><Chips options={COOKS} value={cook} onChange={setCook} /></div>
        <label className="check"><input type="checkbox" checked={gf} onChange={(e) => setGf(e.target.checked)} />Gluten-free</label>
        <label className="check"><input type="checkbox" checked={kids} onChange={(e) => setKids(e.target.checked)} />Kids-only recipe</label>
        <label className="field">
          Ingredients, one per line
          <span className="muted small" style={{ fontWeight: 400 }}>Amount, then unit, then ingredient. For example: 400g chicken thighs, 2 tbsp olive oil, 3 eggs</span>
          <textarea rows={8} value={ings} onChange={(e) => setIngs(e.target.value)} />
        </label>
        <label className="field">
          Method, one step per line
          <textarea rows={8} value={steps} onChange={(e) => setSteps(e.target.value)} />
        </label>
        <label className="field">Notes (optional)<textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        {error && <p className="red">{error}</p>}
        <div className="row">
          <button className="btn primary grow" onClick={save}>Save recipe</button>
          <button className="btn ghost" onClick={nav.back}>Cancel</button>
        </div>
      </div>
    </>
  );
}
