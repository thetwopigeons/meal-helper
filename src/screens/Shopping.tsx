import { useState } from 'react';
import { useStore } from '../lib/store';
import { newId, shoppingList, type ShopLine } from '../lib/recipes';
import { parseIngredient } from '../lib/ingredients';
import { addDays, iso, monday, weekLabel } from '../lib/dates';
import { Top, useNav } from '../ui';

const ocadoSearch = (q: string) => 'https://www.ocado.com/search?entry=' + encodeURIComponent(q);

export default function Shopping() {
  const { data, update } = useStore();
  const nav = useNav();
  const [offset, setOffset] = useState(0);
  const [item, setItem] = useState('');
  const start = addDays(monday(new Date()), offset * 7);
  const lines = shoppingList(data, iso(start), iso(addDays(start, 6)));
  const ticked = new Set(data.ticked);
  const todo = lines.filter((l) => !ticked.has(l.id));
  const got = lines.filter((l) => ticked.has(l.id));

  const toggle = (l: ShopLine) => update((d) => ({ ticked: d.ticked.includes(l.id) ? d.ticked.filter((x) => x !== l.id) : [...d.ticked, l.id] }));
  const add = () => {
    if (!item.trim()) return;
    const p = parseIngredient(item);
    update((d) => ({ extras: [...d.extras, { id: newId(), name: p.name, qty: p.qty, unit: p.unit }] }));
    setItem('');
  };
  const toKitchen = () => {
    const today = iso(new Date());
    update((d) => {
      const food = [...got.filter((l) => !l.id.startsWith('s:')).map((l) => ({ id: newId(), name: l.name.charAt(0).toUpperCase() + l.name.slice(1), perish: false, source: 'Bought from list', added: today })), ...d.food];
      const staples = d.staples.map((s) => (got.some((l) => l.id === 's:' + s.name.toLowerCase()) ? { ...s, inStock: true } : s));
      const extras = d.extras.filter((e) => !got.some((l) => l.extra?.id === e.id));
      return { food, staples, extras, ticked: d.ticked.filter((t) => !got.some((l) => l.id === t)) };
    });
    nav.toast(`${got.length} item${got.length === 1 ? '' : 's'} moved to Kitchen.`);
  };

  const row = (l: ShopLine) => (
    <div className="item" key={l.id}>
      <input type="checkbox" checked={ticked.has(l.id)} onChange={() => toggle(l)} style={{ width: 22, height: 22, accentColor: 'var(--green)', flex: 'none' }} aria-label={'Got ' + l.name} />
      <span className="grow" style={ticked.has(l.id) ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>
        {l.amount && <b>{l.amount} </b>}{l.name}
        <span className="muted small" style={{ display: 'block' }}>
          {l.from.join(', ')}
          {l.buy && <> · Last bought: {l.buy}{l.packs ? ` (×${l.packs})` : ''}</>}
        </span>
      </span>
      <a className="btn small ghost" href={ocadoSearch(l.buy || l.name)} target="_blank" rel="noreferrer">Ocado</a>
      {l.extra && <button className="icon-btn" aria-label="Remove" onClick={() => update((d) => ({ extras: d.extras.filter((e) => e.id !== l.extra!.id) }))}>✕</button>}
    </div>
  );

  return (
    <>
      <Top title="Shopping list" />
      <div className="content">
        <div className="seg">
          <button className={offset === 0 ? 'on' : ''} onClick={() => setOffset(0)}>This week</button>
          <button className={offset === 1 ? 'on' : ''} onClick={() => setOffset(1)}>Next week</button>
        </div>
        <p className="muted small" style={{ marginBottom: 10 }}>
          What's missing for meals planned in the {weekLabel(start).toLowerCase()}, minus what's in Kitchen, plus staples that have run out and anything you've added.
        </p>
        <div className="row" style={{ marginBottom: 12 }}>
          <input type="text" placeholder="Add an item, e.g. 2 litres milk" value={item} onChange={(e) => setItem(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <button className="btn" onClick={add}>Add</button>
        </div>
        {todo.length ? <div className="list">{todo.map(row)}</div> : <div className="card muted">{lines.length ? 'All ticked off.' : 'Nothing to buy. Plan some meals on the Week tab, or add items above.'}</div>}
        {got.length > 0 && (
          <>
            <h2>Got it</h2>
            <div className="list">{got.map(row)}</div>
            <button className="btn block" style={{ marginTop: 10 }} onClick={toKitchen}>Put ticked items in Kitchen</button>
          </>
        )}
        {lines.length > 0 && (
          <button className="btn ghost block" style={{ marginTop: 10 }} onClick={() => {
            const text = todo.map((l) => `${l.amount ? l.amount + ' ' : ''}${l.name}`).join('\n');
            navigator.clipboard?.writeText(text).then(() => nav.toast('List copied. Paste it into a message or note.'));
          }}>Copy list</button>
        )}
        <p className="muted small" style={{ marginTop: 12 }}>"Ocado" opens a search on the Ocado website. "Last bought" comes from your past receipts, with the number of packs needed where the pack size is known.</p>
      </div>
    </>
  );
}
