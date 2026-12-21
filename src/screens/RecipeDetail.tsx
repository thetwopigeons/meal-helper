import { useState } from 'react';
import { useStore } from '../lib/store';
import { newId, recipeById, recipeStatus } from '../lib/recipes';
import { formatAmount } from '../lib/ingredients';
import { addDays, DAY_SHORT, fromIso, iso, monday, weekDays } from '../lib/dates';
import { googleLink } from '../lib/calendar';
import { covers } from '../lib/match';
import { MEALS, type Ingredient, type Meal } from '../lib/types';
import { Icon, Top, timeText, useNav } from '../ui';

export default function RecipeDetail({ id, slot, pick }: { id: string; slot?: string; pick?: { date: string; meal: string } }) {
  const { data, update } = useStore();
  const nav = useNav();
  const r = recipeById(data, id);
  const planned = slot ? data.plan[slot] : undefined;
  const [servings, setServings] = useState(planned?.servings ?? r?.serves ?? 4);
  const [meal, setMeal] = useState<Meal>((pick?.meal as Meal) || r?.meal || 'Dinner');
  const [weekOffset, setWeekOffset] = useState(0);

  if (!r) return (<><Top title="Recipe" /><div className="content card muted">This recipe has been deleted.</div></>);

  const factor = servings / r.serves;
  const status = recipeStatus(data, r);
  const missing = status.filter((s) => s.status === 'missing');
  const onList = (name: string) => data.extras.some((e) => covers(e.name, name) && covers(name, e.name));
  const fav = data.favourites.includes(r.id);
  const hidden = data.hidden.includes(r.id);

  const addToList = (ings: Ingredient[]) => {
    const add = ings.filter((i) => !onList(i.name)).map((i) => ({ id: newId(), name: i.name, qty: i.qty !== null ? i.qty * factor : null, unit: i.unit, from: r.name }));
    if (!add.length) return;
    update((d) => ({ extras: [...d.extras, ...add] }));
    nav.toast(add.length === 1 ? `${add[0].name} added to your shopping list.` : `${add.length} items added to your shopping list.`);
  };
  const haveIt = (i: Ingredient) => {
    const name = i.name.charAt(0).toUpperCase() + i.name.slice(1);
    update((d) => ({ food: [{ id: newId(), name, perish: false, source: 'Marked from ' + r.name, added: iso(new Date()) }, ...d.food] }));
    nav.toast(`${name} added to Kitchen, Food I have.`);
  };
  const addTo = (date: string, m: string) => {
    update((d) => ({ plan: { ...d.plan, [`${date}|${m}`]: { recipeId: r.id, servings } } }));
    nav.toast(`Added to ${fromIso(date).toLocaleDateString('en-GB', { weekday: 'long' })} ${m.toLowerCase()}.`);
    if (pick) nav.tab({ name: 'week', date });
  };
  const removeFromDay = () => {
    if (!slot) return;
    update((d) => { const plan = { ...d.plan }; delete plan[slot]; return { plan }; });
    nav.toast('Removed from the week.');
    nav.back();
  };
  const setPlannedServings = (n: number) => {
    setServings(n);
    if (slot && planned) update((d) => ({ plan: { ...d.plan, [slot]: { ...planned, servings: n } } }));
  };

  const days = weekDays(addDays(monday(new Date()), weekOffset * 7));
  const [slotDate, slotMeal] = slot ? slot.split('|') : [];

  return (
    <>
      <Top title={r.name} right={
        <button className="icon-btn" style={{ color: fav ? '#E8A317' : '#98A2B3' }} aria-label="Favourite" onClick={() => update((d) => ({ favourites: fav ? d.favourites.filter((x) => x !== r.id) : [...d.favourites, r.id] }))}>
          <Icon name="star" fill={fav} />
        </button>
      } />
      <div className="content">
        {slot && planned && (
          <div className="banner ok row" style={{ marginBottom: 12 }}>
            <span className="grow">On your week: {fromIso(slotDate).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}, {slotMeal.toLowerCase()}</span>
            <button className="btn small danger" onClick={removeFromDay}>Remove</button>
          </div>
        )}
        {pick && (
          <button className="btn primary block" style={{ marginBottom: 12 }} onClick={() => addTo(pick.date, pick.meal)}>
            Add to {fromIso(pick.date).toLocaleDateString('en-GB', { weekday: 'long' })} {pick.meal.toLowerCase()}
          </button>
        )}
        <div className="wrap" style={{ gap: 6 }}>
          <span className="tag">{r.meal}</span><span className="tag">{r.type}</span><span className="tag">{r.cook}</span><span className="tag">{timeText(r.time)}</span>
          {r.gf && <span className="tag gf">Gluten-free</span>}
          {r.kids && <span className="tag">Kids only</span>}
        </div>
        {r.source && <p className="muted small" style={{ marginTop: 8 }}>From <a href={r.source} target="_blank" rel="noreferrer">{new URL(r.source).hostname.replace(/^www\./, '')}</a></p>}
        {r.notes && <p className="muted small" style={{ marginTop: 6 }}>{r.notes}</p>}

        <div className="card row" style={{ marginTop: 12 }}>
          <div className="grow">
            <b>Servings: {servings}</b>
            <div className="muted small">{r.kids ? 'Recipe makes 2 children\'s portions' : `Recipe makes ${r.serves}. Default is 2 adults and 2 children`}</div>
          </div>
          <button className="btn ghost" aria-label="Fewer servings" onClick={() => setPlannedServings(Math.max(1, servings - 1))}>−</button>
          <button className="btn ghost" aria-label="More servings" onClick={() => setPlannedServings(servings + 1)}>+</button>
        </div>

        <h2>Ingredients <span className="muted small" style={{ fontWeight: 400 }}>· you have {status.length - missing.length} of {status.length}</span></h2>
        <div className="list">
          {status.map((s, n) => (
            <div className="item" key={n}>
              <span className={s.status === 'missing' ? 'ing-miss' : 'ing-ok'}>{s.status === 'missing' ? '✕' : '✓'}</span>
              <span className="grow">
                <b>{formatAmount(s.ing.qty, s.ing.unit, factor)}</b> {s.ing.name}
                {s.status === 'staple' && <span className="muted small"> (staple)</span>}
                {s.status === 'have' && s.coveredBy && s.coveredBy.toLowerCase() !== s.ing.name.toLowerCase() && <span className="muted small"> ({s.coveredBy})</span>}
              </span>
              {s.status === 'missing' && (
                <>
                  {onList(s.ing.name) ? <span className="muted small">On list</span> : <button className="btn small" onClick={() => addToList([s.ing])}>+ List</button>}
                  <button className="btn small ghost" onClick={() => haveIt(s.ing)}>Have it</button>
                </>
              )}
            </div>
          ))}
        </div>
        {missing.length > 0 && (
          <button className="btn block" style={{ marginTop: 10 }} onClick={() => addToList(missing.map((m) => m.ing))}>Add all missing to shopping list</button>
        )}

        <h2>Method</h2>
        <ol className="method">{r.steps.map((s, n) => <li key={n}>{s}</li>)}</ol>

        {slot && planned && (
          <a className="btn ghost block" style={{ marginTop: 16 }} href={googleLink(r, slotDate, slotMeal, servings)} target="_blank" rel="noreferrer">
            <Icon name="calendar" />Add this meal to Google Calendar
          </a>
        )}

        {!pick && (
          <>
            <h2>Add to the week</h2>
            <div className="seg" style={{ marginBottom: 8 }}>
              {MEALS.map((m) => <button key={m} className={meal === m ? 'on' : ''} onClick={() => setMeal(m)}>{m}</button>)}
            </div>
            <div className="seg" style={{ marginBottom: 8 }}>
              <button className={weekOffset === 0 ? 'on' : ''} onClick={() => setWeekOffset(0)}>This week</button>
              <button className={weekOffset === 1 ? 'on' : ''} onClick={() => setWeekOffset(1)}>Next week</button>
            </div>
            <div className="days">
              {days.map((d, n) => {
                const k = `${iso(d)}|${meal}`;
                const taken = data.plan[k];
                return (
                  <button key={n} onClick={() => addTo(iso(d), meal)} title={taken ? 'Replaces ' + (recipeById(data, taken.recipeId)?.name ?? '') : ''}>
                    <span>{DAY_SHORT[n]}</span><b>{d.getDate()}</b>
                    <span className="dots"><i className={taken ? 'f' : ''} /></span>
                  </button>
                );
              })}
            </div>
            <p className="muted small">A green dot means that {meal.toLowerCase()} is already planned and will be replaced.</p>
          </>
        )}

        <h2>Manage</h2>
        <div className="wrap">
          <button className="btn ghost" onClick={() => nav.go({ name: 'edit', id: r.id })}>Edit recipe</button>
          <button className="btn ghost" onClick={() => { update((d) => ({ hidden: hidden ? d.hidden.filter((x) => x !== r.id) : [...d.hidden, r.id] })); nav.toast(hidden ? 'Recipe back in your list.' : 'Recipe hidden. Find it again under More filters, Show: Hidden.'); if (!hidden) nav.back(); }}>
            {hidden ? 'Show in my list again' : 'Discard (hide from list)'}
          </button>
          {r.starter && data.recipes.some((x) => x.id === r.id) && (
            <button className="btn ghost" onClick={() => { update((d) => ({ recipes: d.recipes.filter((x) => x.id !== r.id) })); nav.toast('Recipe reset to the original.'); }}>Undo my edits</button>
          )}
          {!r.starter && (
            <button className="btn danger" onClick={() => {
              if (!confirm(`Delete "${r.name}" for good? This can't be undone.`)) return;
              update((d) => ({ recipes: d.recipes.filter((x) => x.id !== r.id) }));
              nav.toast('Recipe deleted.');
              nav.back();
            }}>Delete</button>
          )}
        </div>
      </div>
    </>
  );
}
