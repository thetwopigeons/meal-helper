import { useState } from 'react';
import { useStore } from '../lib/store';
import { badge, daysLeft, recipeById } from '../lib/recipes';
import { addDays, DAY_SHORT, iso, monday, weekLabel } from '../lib/dates';
import { MEALS, type SavedWeek } from '../lib/types';
import { Icon, Sheet, Top, plural, useNav } from '../ui';

export default function Home() {
  const { data, update, session, signOut, localOnly } = useStore();
  const nav = useNav();
  const [repeat, setRepeat] = useState<SavedWeek | null>(null);

  const soon = data.food
    .filter((f) => f.perish && f.useBy)
    .sort((a, b) => (a.useBy! < b.useBy! ? -1 : 1))
    .filter((f) => daysLeft(f.useBy!) <= 5)
    .slice(0, 6);

  const today = iso(new Date());
  const todays = MEALS.map((m) => ({ m, e: data.plan[`${today}|${m}`] })).filter((x) => x.e);

  const doRepeat = (w: SavedWeek, start: Date) => {
    update((d) => {
      const plan = { ...d.plan };
      for (const [k, e] of Object.entries(w.slots)) {
        const [day, meal] = k.split('|');
        plan[`${iso(addDays(start, Number(day)))}|${meal}`] = e;
      }
      return { plan };
    });
    setRepeat(null);
    nav.toast(`${w.name} added to ${weekLabel(start).toLowerCase()}.`);
    nav.go({ name: 'week', date: iso(start) });
  };

  return (
    <>
      <Top title="Meal helper" />
      <div className="content">
        <p className="muted" style={{ marginBottom: 10 }}>How would you like to plan this week?</p>
        <div className="stack">
          <button className="card big-choice" onClick={() => nav.tab({ name: 'recipes' })}>
            <Icon name="book" />
            <span className="grow"><h3>Plan from recipes</h3><span className="muted">Browse and filter your recipe list</span></span>
          </button>
          <button className="card big-choice" onClick={() => nav.go({ name: 'receipt' })}>
            <Icon name="receipt" />
            <span className="grow"><h3>Plan from my Ocado shop</h3><span className="muted">Upload your receipt and get suggestions</span></span>
          </button>
        </div>

        {todays.length > 0 && (
          <>
            <h2>Today</h2>
            <div className="list">
              {todays.map(({ m, e }) => {
                const r = recipeById(data, e!.recipeId);
                return r ? (
                  <button key={m} className="item" style={{ width: '100%', border: 0, background: 'none', textAlign: 'left', cursor: 'pointer' }} onClick={() => nav.go({ name: 'recipe', id: r.id, slot: `${today}|${m}` })}>
                    <span className="muted small" style={{ width: 70 }}>{m}</span>
                    <span className="grow">{r.name}</span>
                  </button>
                ) : null;
              })}
            </div>
          </>
        )}

        <h2>Use soon</h2>
        <p className="muted small" style={{ marginBottom: 8 }}>Meat, fish, dairy, eggs and chilled food. Jars and sauces once opened.</p>
        {soon.length ? (
          <div className="list">
            {soon.map((f) => {
              const b = badge(f);
              return (
                <div className="item" key={f.id}>
                  <span className="grow">{f.name}</span>
                  {b && <span className={'badge ' + b.level}>{b.text}</span>}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card muted">Nothing needs using up in the next few days.</div>
        )}

        <h2>Saved weeks</h2>
        {data.weeks.length ? (
          data.weeks.map((w) => (
            <div className="card" key={w.id}>
              <div className="row">
                <div className="grow"><h3>{w.name}</h3><span className="muted">{plural(Object.keys(w.slots).length, 'meal')}</span></div>
                <button className="btn" onClick={() => setRepeat(w)}>Repeat week</button>
              </div>
              <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: '96px 1fr', gap: '4px 8px', fontSize: 14 }}>
                {Object.entries(w.slots)
                  .sort(([a], [b]) => (a < b ? -1 : 1))
                  .map(([k, e]) => {
                    const [day, meal] = k.split('|');
                    return [
                      <span key={k + 'a'} className="muted">{DAY_SHORT[Number(day)]} {meal.toLowerCase()}</span>,
                      <span key={k + 'b'}>{recipeById(data, e.recipeId)?.name ?? 'Deleted recipe'}</span>,
                    ];
                  })}
              </div>
              <button className="btn ghost small" style={{ marginTop: 10 }} onClick={() => { update((d) => ({ weeks: d.weeks.filter((x) => x.id !== w.id) })); nav.toast('Saved week removed.'); }}>Remove</button>
            </div>
          ))
        ) : (
          <div className="card muted">Plan a week, then tap "Save this week" on the Week tab to reuse it later.</div>
        )}

        <h2>Account</h2>
        <div className="card row">
          <span className="grow muted">{session ? `Signed in as ${session.user.email}. Your plan is saved to your account.` : localOnly ? 'Not signed in. Everything is saved on this device only.' : ''}</span>
          <button className="btn ghost small" onClick={signOut}>{session ? 'Sign out' : 'Sign in'}</button>
        </div>
      </div>

      {repeat && (
        <Sheet onClose={() => setRepeat(null)}>
          <h3>Repeat "{repeat.name}"</h3>
          <p className="muted" style={{ margin: '6px 0 14px' }}>Its meals are added to the week you choose. Meals already planned on the same day and meal are replaced.</p>
          <div className="stack">
            <button className="btn primary" onClick={() => doRepeat(repeat, monday(new Date()))}>This week ({weekLabel(monday(new Date())).replace('Week of ', '')})</button>
            <button className="btn" onClick={() => doRepeat(repeat, addDays(monday(new Date()), 7))}>Next week ({weekLabel(addDays(monday(new Date()), 7)).replace('Week of ', '')})</button>
            <button className="btn ghost" onClick={() => setRepeat(null)}>Cancel</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
