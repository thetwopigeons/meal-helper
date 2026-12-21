import { useState } from 'react';
import { useStore } from '../lib/store';
import { newId } from '../lib/recipes';
import { parseIngredient } from '../lib/ingredients';
import { CSV_HEADER, recipesFromCsv, type CsvRecipe } from '../lib/csv';
import { download } from '../lib/calendar';
import type { Meal, Recipe } from '../lib/types';
import { Top, useNav } from '../ui';

const CUISINES: Record<string, string> = { indian: 'Indian', italian: 'Italian', mexican: 'Mexican', chinese: 'Asian', thai: 'Asian', japanese: 'Asian', asian: 'Asian', british: 'British', french: 'French', spanish: 'Spanish', american: 'American', 'middle eastern': 'Middle Eastern' };

function guessMeal(s: string): Meal {
  const l = s.toLowerCase();
  if (/breakfast|brunch/.test(l)) return 'Breakfast';
  if (/lunch|snack|soup|sandwich/.test(l)) return 'Lunch';
  return 'Dinner';
}

function guessCook(text: string): string {
  const l = text.toLowerCase();
  if (l.includes('slow cooker')) return 'Slow cooker';
  if (l.includes('air fryer') || l.includes('air-fryer')) return 'Air fryer';
  if (/\boven\b|bake/.test(l)) return 'Oven bake';
  return 'Hob';
}

/** Split pasted recipe text into name, ingredients and method. */
function fromPaste(text: string): Partial<Recipe> {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const name = lines[0] || '';
  const iStart = lines.findIndex((l) => /^ingredients?:?$/i.test(l));
  const mStart = lines.findIndex((l) => /^(method|instructions|directions|steps):?$/i.test(l));
  const ings = iStart >= 0 ? lines.slice(iStart + 1, mStart > iStart ? mStart : undefined) : [];
  const steps = mStart >= 0 ? lines.slice(mStart + 1) : [];
  const time = text.match(/(\d+)\s*(?:min|minutes)/i);
  const serves = text.match(/serves\s*(\d+)/i);
  return {
    name, meal: guessMeal(text), cook: guessCook(text),
    ings: ings.map((l) => parseIngredient(l.replace(/^[-•*]\s*/, ''))),
    steps: steps.map((s) => s.replace(/^(step\s*)?\d+[.):]?\s*/i, '')),
    time: time ? Number(time[1]) : 30, serves: serves ? Number(serves[1]) : 4,
  };
}

export default function AddRecipe() {
  const { update } = useStore();
  const nav = useNav();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [paste, setPaste] = useState('');
  const [csv, setCsv] = useState<CsvRecipe[] | null>(null);
  const [off, setOff] = useState<Set<number>>(new Set());

  const importLink = async () => {
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/recipe?url=' + encodeURIComponent(url.trim()));
      const j = await res.json().catch(() => ({ error: 'Link import is not available here yet.' }));
      if (!res.ok || j.error) { setError(j.error || 'Could not import that link.'); return; }
      const all = [j.name, j.category, j.cuisine, ...j.steps].join(' ');
      const draft: Partial<Recipe> = {
        name: j.name, meal: guessMeal(j.category + ' ' + j.name), cook: guessCook(all),
        type: CUISINES[(j.cuisine || '').toLowerCase()] || 'British',
        time: j.minutes || 30, serves: j.serves || 4,
        ings: j.ingredients.map(parseIngredient), steps: j.steps, source: j.source,
      };
      nav.go({ name: 'edit', draft });
    } catch {
      setError('Could not reach the import service. Check your connection, or paste the recipe text instead.');
    } finally { setBusy(false); }
  };

  const onCsv = async (file: File) => {
    const text = await file.text();
    const rows = recipesFromCsv(text, newId);
    setOff(new Set());
    setCsv(rows);
    if (!rows.length) setError('No recipes found in that file. Check it has the heading row from the template.');
  };

  const importCsv = () => {
    if (!csv) return;
    const chosen = csv.filter((_, n) => !off.has(n)).map((c) => c.recipe);
    update((d) => ({ recipes: [...d.recipes, ...chosen] }));
    nav.toast(`${chosen.length} recipe${chosen.length === 1 ? '' : 's'} imported.`);
    nav.tab({ name: 'recipes' });
  };

  const template = () => download('recipes-template.csv', '\uFEFF' + CSV_HEADER + '\n' +
    '"Example: Cheese omelette",Breakfast,British,Hob,10,2,yes,no,"3 eggs\n20g cheddar\n1 tsp butter","Beat the eggs with a pinch of salt.\nMelt the butter in a pan and add the eggs.\nAdd the cheese, fold and serve.",,\n', 'text/csv');

  return (
    <>
      <Top title="Add recipe" />
      <div className="content stack">
        <div className="card stack">
          <h3>From a website link</h3>
          <p className="muted small">Works with most recipe sites, such as BBC Good Food and Taming Twins.</p>
          <input type="url" inputMode="url" placeholder="https://www.bbcgoodfood.com/recipes/…" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button className="btn primary" disabled={busy || !/^https?:\/\//.test(url.trim())} onClick={importLink}>{busy ? 'Importing…' : 'Import recipe'}</button>
        </div>

        <div className="card stack">
          <h3>Paste the recipe text</h3>
          <p className="muted small">Copy the whole recipe from a page or message. Put the name on the first line, with "Ingredients" and "Method" headings.</p>
          <textarea rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'Chicken curry\nIngredients\n500g chicken thighs\n…\nMethod\n…'} />
          <button className="btn" disabled={!paste.trim()} onClick={() => nav.go({ name: 'edit', draft: fromPaste(paste) })}>Check and save</button>
        </div>

        <div className="card stack">
          <h3>Type it in</h3>
          <button className="btn" onClick={() => nav.go({ name: 'edit' })}>Start a blank recipe</button>
        </div>

        <div className="card stack">
          <h3>Bulk upload from a spreadsheet</h3>
          <p className="muted small">Upload a CSV file with one recipe per row, using the template's columns. You'll see a preview before anything is added.</p>
          <div className="row">
            <label className="btn primary grow">
              Choose CSV file
              <input type="file" accept=".csv,text/csv" hidden onChange={(e) => e.target.files?.[0] && onCsv(e.target.files[0])} />
            </label>
            <button className="btn ghost" onClick={template}>Get template</button>
          </div>
          {csv && csv.length > 0 && (
            <>
              <div className="list">
                {csv.map((c, n) => (
                  <label className="item" key={n} style={{ cursor: 'pointer' }}>
                    <input type="checkbox" checked={!off.has(n)} onChange={() => { const s = new Set(off); if (s.has(n)) s.delete(n); else s.add(n); setOff(s); }} style={{ width: 20, height: 20, accentColor: 'var(--green)' }} />
                    <span className="grow">
                      <b>{c.recipe.name}</b>
                      <span className="muted small" style={{ display: 'block' }}>{c.recipe.meal} · {c.recipe.type} · {c.recipe.cook} · {c.recipe.ings.length} ingredients · {c.recipe.steps.length} steps</span>
                      {c.warnings.map((w) => <span key={w} className="small" style={{ display: 'block', color: 'var(--amber)' }}>{w}</span>)}
                    </span>
                  </label>
                ))}
              </div>
              <button className="btn primary" disabled={off.size === csv.length} onClick={importCsv}>Import {csv.length - off.size} recipe{csv.length - off.size === 1 ? '' : 's'}</button>
            </>
          )}
        </div>
        {error && <p className="red">{error}</p>}
      </div>
    </>
  );
}
