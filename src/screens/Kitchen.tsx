import { useState } from 'react';
import { useStore } from '../lib/store';
import { badge, newId } from '../lib/recipes';
import { iso } from '../lib/dates';
import type { FoodItem } from '../lib/types';
import { Sheet, Top, useNav } from '../ui';

const COMMON_STAPLES = ['Salt', 'Black pepper', 'Olive oil', 'Vegetable oil', 'Butter', 'Plain flour', 'Sugar', 'Soy sauce', 'Garlic', 'Onions', 'Stock cubes', 'Dried oregano', 'Ground cumin', 'Paprika', 'Medium curry powder', 'Garam masala', 'Chilli flakes', 'Tomato purée', 'Rice', 'Pasta', 'Honey', 'Milk', 'Eggs', 'Tinned tomatoes', 'Gluten-free pasta', 'Cornflour', 'Mixed herbs', 'Ketchup', 'Mayonnaise'];

export default function Kitchen({ tab }: { tab?: 'food' | 'staples' }) {
  const { data, update } = useStore();
  const nav = useNav();
  const [kTab, setKTab] = useState(tab || 'food');
  const [newFood, setNewFood] = useState('');
  const [newStaple, setNewStaple] = useState('');
  const [editing, setEditing] = useState<FoodItem | null>(null);

  const sorted = [...data.food].sort((a, b) => {
    if (a.perish !== b.perish) return a.perish ? -1 : 1;
    if (a.useBy && b.useBy) return a.useBy < b.useBy ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  const perish = sorted.filter((f) => f.perish || f.jar);
  const other = sorted.filter((f) => !f.perish && !f.jar);

  const addFood = () => {
    const n = newFood.trim();
    if (!n) return;
    update((d) => ({ food: [{ id: newId(), name: n, perish: false, source: 'Added by you', added: iso(new Date()) }, ...d.food] }));
    setNewFood('');
    nav.toast(`${n} added to Food I have.`);
  };
  const remove = (f: FoodItem) => { update((d) => ({ food: d.food.filter((x) => x.id !== f.id) })); nav.toast(`${f.name} removed.`); };
  const addStaple = (n: string) => {
    n = n.trim();
    if (!n || data.staples.some((s) => s.name.toLowerCase() === n.toLowerCase())) return;
    update((d) => ({ staples: [...d.staples, { name: n, inStock: true }] }));
    setNewStaple('');
  };

  const foodRow = (f: FoodItem) => {
    const b = badge(f);
    return (
      <div className="item" key={f.id}>
        <span className="grow" onClick={() => setEditing(f)} style={{ cursor: 'pointer' }}>
          {f.name}
          <span className="muted small" style={{ display: 'block' }}>{f.source}</span>
        </span>
        {b && <span className={'badge ' + b.level} onClick={() => setEditing(f)} style={{ cursor: 'pointer' }}>{b.text}</span>}
        <button className="btn small ghost" onClick={() => remove(f)}>Used up</button>
      </div>
    );
  };

  return (
    <>
      <Top title="Kitchen" />
      <div className="content">
        <div className="seg">
          <button className={kTab === 'food' ? 'on' : ''} onClick={() => setKTab('food')}>Food I have ({data.food.length})</button>
          <button className={kTab === 'staples' ? 'on' : ''} onClick={() => setKTab('staples')}>Staples ({data.staples.length})</button>
        </div>

        {kTab === 'food' ? (
          <>
            <p className="muted small" style={{ marginBottom: 10 }}>Filled from your Ocado receipts. Recipes check this list to see what you have. Tap "Used up" when something's gone.</p>
            <div className="row" style={{ marginBottom: 12 }}>
              <input type="text" placeholder="Add food, e.g. cheddar" value={newFood} onChange={(e) => setNewFood(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addFood()} />
              <button className="btn" onClick={addFood}>Add</button>
            </div>
            {perish.length > 0 && (<><h2>Use-by dates</h2><div className="list">{perish.map(foodRow)}</div></>)}
            {other.length > 0 && (<><h2>Everything else</h2><div className="list">{other.map(foodRow)}</div></>)}
            {!data.food.length && (
              <div className="card stack">
                <p className="muted">Nothing here yet.</p>
                <button className="btn primary" onClick={() => nav.go({ name: 'receipt' })}>Upload an Ocado receipt</button>
              </div>
            )}
            {data.food.length > 0 && (
              <button className="btn ghost block" style={{ marginTop: 14 }} onClick={() => {
                if (!confirm('Remove everything from Food I have? Staples are kept.')) return;
                update(() => ({ food: [] }));
              }}>Clear all food</button>
            )}
          </>
        ) : (
          <>
            <p className="muted small" style={{ marginBottom: 10 }}>Things you usually keep in. Recipes count them as in stock. Tap "Ran out" and it goes on your shopping list.</p>
            <div className="row" style={{ marginBottom: 12 }}>
              <input type="text" placeholder="Add a staple, e.g. soy sauce" value={newStaple} onChange={(e) => setNewStaple(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addStaple(newStaple)} />
              <button className="btn" onClick={() => addStaple(newStaple)}>Add</button>
            </div>
            {data.staples.length > 0 && (
              <div className="list">
                {[...data.staples].sort((a, b) => Number(a.inStock) - Number(b.inStock) || a.name.localeCompare(b.name)).map((s) => (
                  <div className="item" key={s.name}>
                    <span className="grow" style={s.inStock ? undefined : { color: 'var(--red)' }}>{s.name}{!s.inStock && <span className="small"> · ran out</span>}</span>
                    <button className="btn small" onClick={() => update((d) => ({ staples: d.staples.map((x) => (x.name === s.name ? { ...x, inStock: !x.inStock } : x)) }))}>{s.inStock ? 'Ran out' : 'Back in stock'}</button>
                    <button className="icon-btn" aria-label={'Remove ' + s.name} onClick={() => update((d) => ({ staples: d.staples.filter((x) => x.name !== s.name) }))}>✕</button>
                  </div>
                ))}
              </div>
            )}
            <h2>Quick add</h2>
            <div className="wrap">
              {COMMON_STAPLES.filter((c) => !data.staples.some((s) => s.name.toLowerCase() === c.toLowerCase())).map((c) => (
                <button key={c} className="chip" onClick={() => addStaple(c)}>+ {c}</button>
              ))}
            </div>
          </>
        )}
      </div>

      {editing && <EditFood item={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function EditFood({ item, onClose }: { item: FoodItem; onClose: () => void }) {
  const { update } = useStore();
  const [name, setName] = useState(item.name);
  const [perish, setPerish] = useState(item.perish);
  const [useBy, setUseBy] = useState(item.useBy || '');
  const save = () => {
    update((d) => ({ food: d.food.map((f) => (f.id === item.id ? { ...f, name: name.trim() || f.name, perish, useBy: perish ? useBy || undefined : undefined, estimated: perish && useBy === f.useBy ? f.estimated : false } : f)) }));
    onClose();
  };
  return (
    <Sheet onClose={onClose}>
      <div className="stack">
        <h3>Edit food</h3>
        <label className="field">Name<input type="text" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={perish} onChange={(e) => setPerish(e.target.checked)} />Has a use-by date</label>
        {perish && <label className="field">Use by<input type="date" value={useBy} onChange={(e) => setUseBy(e.target.value)} /></label>}
        <p className="muted small">Added from: {item.source}</p>
        <div className="row"><button className="btn primary grow" onClick={save}>Save</button><button className="btn ghost" onClick={onClose}>Cancel</button></div>
      </div>
    </Sheet>
  );
}
