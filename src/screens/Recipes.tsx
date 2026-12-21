import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { allRecipes, missingOf } from '../lib/recipes';
import { COOKS, type Recipe } from '../lib/types';
import { fromIso } from '../lib/dates';
import { Chips, Icon, Top, timeText, useNav } from '../ui';

const DEFAULT = { meal: 'All', who: 'All', diet: 'All', type: 'All', cook: 'All', time: 'Any', show: 'All', q: '' };
let saved = { ...DEFAULT }; // keeps filters when coming back to the list

export default function Recipes({ pick }: { pick?: { date: string; meal: string } }) {
  const { data, update } = useStore();
  const nav = useNav();
  const [f, setF] = useState(() => (pick ? { ...saved, meal: pick.meal } : saved));
  const [more, setMore] = useState(false);
  const set = (k: keyof typeof DEFAULT, v: string) => { const n = { ...f, [k]: v }; saved = n; setF(n); };

  const recipes = allRecipes(data);
  const types = useMemo(() => ['All', ...Array.from(new Set(recipes.map((r) => r.type))).sort()], [recipes]);
  const maxTime: Record<string, number> = { Any: 1e9, '15 min': 15, '30 min': 30, '1 hr': 60 };

  const list = recipes.filter((r) => {
    const hidden = data.hidden.includes(r.id);
    if (f.show === 'Hidden') { if (!hidden) return false; } else if (hidden) return false;
    if (f.show === 'Favourites' && !data.favourites.includes(r.id)) return false;
    if (f.meal !== 'All' && r.meal !== f.meal) return false;
    if (f.who === 'Family' && r.kids) return false;
    if (f.who === 'Kids only' && !r.kids) return false;
    if (f.diet === 'Gluten-free' && !r.gf) return false;
    if (f.type !== 'All' && r.type !== f.type) return false;
    if (f.cook !== 'All' && r.cook !== f.cook) return false;
    if (r.time > maxTime[f.time]) return false;
    if (f.q && !(r.name + ' ' + r.ings.map((i) => i.name).join(' ')).toLowerCase().includes(f.q.toLowerCase())) return false;
    return true;
  });
  const withMissing = list.map((r) => ({ r, missing: missingOf(data, r) })).sort((a, b) => a.missing.length - b.missing.length || a.r.name.localeCompare(b.r.name));

  const fav = (r: Recipe) => update((d) => ({ favourites: d.favourites.includes(r.id) ? d.favourites.filter((x) => x !== r.id) : [...d.favourites, r.id] }));
  const active = Object.entries(f).filter(([k, v]) => k !== 'q' && v !== (DEFAULT as Record<string, string>)[k]).length;

  const title = pick ? `Choose ${pick.meal.toLowerCase()} for ${fromIso(pick.date).toLocaleDateString('en-GB', { weekday: 'long' })}` : 'Recipes';
  return (
    <>
      <Top title={title} right={!pick && <button className="btn small" onClick={() => nav.go({ name: 'add' })}><Icon name="plus" />Add recipe</button>} />
      <div className="content">
        <input type="search" placeholder="Search recipes or ingredients" value={f.q} onChange={(e) => set('q', e.target.value)} style={{ marginBottom: 12 }} />
        <div className="filters">
          <span>Meal</span><Chips options={['All', 'Breakfast', 'Lunch', 'Dinner']} value={f.meal} onChange={(v) => set('meal', v)} />
          <span>Who</span><Chips options={['All', 'Family', 'Kids only']} value={f.who} onChange={(v) => set('who', v)} />
          <span>Diet</span><Chips options={['All', 'Gluten-free']} value={f.diet} onChange={(v) => set('diet', v)} />
          <span>Time</span><Chips options={['Any', '15 min', '30 min', '1 hr']} value={f.time} onChange={(v) => set('time', v)} labels={{ '15 min': '≤ 15 min', '30 min': '≤ 30 min', '1 hr': '≤ 1 hr' }} />
          {more && (
            <>
              <span>Type</span><Chips options={types} value={f.type} onChange={(v) => set('type', v)} />
              <span>Cook</span><Chips options={['All', ...COOKS]} value={f.cook} onChange={(v) => set('cook', v)} />
              <span>Show</span><Chips options={['All', 'Favourites', 'Hidden']} value={f.show} onChange={(v) => set('show', v)} />
            </>
          )}
        </div>
        <div className="row" style={{ marginBottom: 10 }}>
          <span className="muted grow">{list.length} recipe{list.length === 1 ? '' : 's'}{!pick ? ', fewest missing ingredients first' : ''}</span>
          <button className="btn ghost small" onClick={() => setMore(!more)}>{more ? 'Fewer filters' : 'More filters'}</button>
          {active > 0 && <button className="btn ghost small" onClick={() => { saved = { ...DEFAULT }; setF(saved); }}>Clear</button>}
        </div>
        <div className="stack">
          {withMissing.map(({ r, missing }) => (
            <div key={r.id} className="card" style={{ cursor: 'pointer' }} onClick={() => nav.go({ name: 'recipe', id: r.id, pick })}>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <h3 className="grow">{r.name}</h3>
                <span className="muted small" style={{ whiteSpace: 'nowrap' }}>{timeText(r.time)}</span>
                <button className="icon-btn" style={{ padding: 2, color: data.favourites.includes(r.id) ? '#E8A317' : '#98A2B3' }} aria-label="Favourite" onClick={(e) => { e.stopPropagation(); fav(r); }}>
                  <Icon name="star" fill={data.favourites.includes(r.id)} />
                </button>
              </div>
              <div className="wrap" style={{ gap: 6, margin: '6px 0' }}>
                <span className="tag">{r.meal}</span><span className="tag">{r.type}</span><span className="tag">{r.cook}</span>
                {r.gf && <span className="tag gf">Gluten-free</span>}
                {r.kids && <span className="tag">Kids</span>}
              </div>
              {missing.length ? (
                <p className="red small">Missing {missing.length}: {missing.map((i) => i.name).join(', ')}</p>
              ) : (
                <p className="small" style={{ color: 'var(--green)' }}>You have everything</p>
              )}
            </div>
          ))}
          {!list.length && <div className="card muted">No recipes match these filters.</div>}
        </div>
      </div>
    </>
  );
}
