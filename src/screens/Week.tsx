import { useState } from 'react';
import { useStore } from '../lib/store';
import { missingOf, newId, recipeById } from '../lib/recipes';
import { addDays, DAY_SHORT, fromIso, iso, monday, weekDays, weekLabel } from '../lib/dates';
import { download, weekIcs } from '../lib/calendar';
import { MEALS, type PlanEntry, type Recipe } from '../lib/types';
import { Icon, Sheet, Top, timeText, useNav } from '../ui';

export default function Week({ date }: { date?: string }) {
  const { data, update } = useStore();
  const nav = useNav();
  const [start, setStart] = useState(() => monday(date ? fromIso(date) : new Date()));
  const [day, setDay] = useState(() => (date ? fromIso(date) : new Date()).getDay() === 0 ? 6 : (date ? fromIso(date) : new Date()).getDay() - 1);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');

  const days = weekDays(start);
  const today = iso(new Date());
  const sel = iso(days[day]);
  const entries = days.flatMap((d) => MEALS.map((m) => ({ date: iso(d), meal: m, e: data.plan[`${iso(d)}|${m}`] }))).filter((x) => x.e) as { date: string; meal: string; e: PlanEntry }[];
  const withRecipes = entries.map((x) => ({ ...x, r: recipeById(data, x.e.recipeId) })).filter((x) => x.r) as { date: string; meal: string; e: PlanEntry; r: Recipe }[];

  const move = (n: number) => { setStart(addDays(start, n * 7)); };
  const saveWeek = () => {
    const slots: Record<string, PlanEntry> = {};
    for (const x of entries) slots[`${days.findIndex((d) => iso(d) === x.date)}|${x.meal}`] = x.e;
    update((d) => ({ weeks: [{ id: newId(), name: name.trim() || weekLabel(start), slots }, ...d.weeks] }));
    setSaving(false);
    nav.toast('Week saved. Repeat it any time from Home.');
  };
  const clearWeek = () => {
    if (!confirm(`Clear every meal planned for the ${weekLabel(start).toLowerCase()}?`)) return;
    update((d) => { const plan = { ...d.plan }; for (const x of entries) delete plan[`${x.date}|${x.meal}`]; return { plan }; });
    nav.toast('Week cleared.');
  };
  const exportWeek = () => {
    download(`meals-${iso(start)}.ics`, weekIcs(withRecipes.map((x) => ({ r: x.r, date: x.date, meal: x.meal, servings: x.e.servings }))), 'text/calendar');
    nav.toast('Calendar file downloaded. Open it to add the meals to Google Calendar.');
  };

  return (
    <>
      <Top title={weekLabel(start)} right={
        <div className="row" style={{ gap: 2 }}>
          <button className="btn ghost small" onClick={() => move(-1)} aria-label="Previous week">‹</button>
          <button className="btn ghost small" onClick={() => { setStart(monday(new Date())); setDay((new Date().getDay() + 6) % 7); }}>Today</button>
          <button className="btn ghost small" onClick={() => move(1)} aria-label="Next week">›</button>
        </div>
      } />
      <div className="content">
        <div className="days">
          {days.map((d, n) => (
            <button key={n} className={(n === day ? 'on ' : '') + (iso(d) === today ? 'today' : '')} onClick={() => setDay(n)}>
              <span>{DAY_SHORT[n]}</span><b>{d.getDate()}</b>
              <span className="dots">{MEALS.map((m) => <i key={m} className={data.plan[`${iso(d)}|${m}`] ? 'f' : ''} />)}</span>
            </button>
          ))}
        </div>
        <h2 style={{ marginTop: 0 }}>{days[day].toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
        <div className="stack">
          {MEALS.map((m) => {
            const e = data.plan[`${sel}|${m}`];
            const r = e && recipeById(data, e.recipeId);
            if (!r) return (
              <button key={m} className="slot" onClick={() => nav.go({ name: 'recipes', pick: { date: sel, meal: m } })}>
                <span className="meal">{m}</span>
                <span className="grow muted">+ Choose a recipe</span>
              </button>
            );
            const miss = missingOf(data, r).length;
            return (
              <button key={m} className="slot filled" onClick={() => nav.go({ name: 'recipe', id: r.id, slot: `${sel}|${m}` })}>
                <span className="meal">{m}</span>
                <span className="grow">
                  <b>{r.name}</b>
                  <span className="muted small" style={{ display: 'block' }}>{timeText(r.time)} · serves {e.servings}{miss ? ` · ${miss} to buy` : ' · got everything'}</span>
                </span>
                <span className="muted">›</span>
              </button>
            );
          })}
        </div>

        <h2>This week</h2>
        <div className="stack">
          <button className="btn primary" onClick={() => nav.tab({ name: 'shop' })}><Icon name="cart" />Shopping list ({entries.length} meals planned)</button>
          <div className="row">
            <button className="btn grow" disabled={!entries.length} onClick={exportWeek}><Icon name="calendar" />Add week to Google Calendar</button>
          </div>
          <div className="row">
            <button className="btn ghost grow" disabled={!entries.length} onClick={() => { setName(''); setSaving(true); }}>Save this week</button>
            <button className="btn ghost grow" disabled={!entries.length} onClick={clearWeek}>Clear week</button>
          </div>
          <p className="muted small">"Add week to Google Calendar" downloads a calendar file. On a computer, open Google Calendar, go to Settings, then Import, and choose the file. On a phone, open the meal and use "Add this meal to Google Calendar".</p>
        </div>
      </div>

      {saving && (
        <Sheet onClose={() => setSaving(false)}>
          <h3>Save this week</h3>
          <p className="muted" style={{ margin: '6px 0 12px' }}>Saves the {entries.length} planned meals so you can repeat them another week.</p>
          <label className="field">Name<input type="text" value={name} placeholder={weekLabel(start)} onChange={(e) => setName(e.target.value)} autoFocus /></label>
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn primary grow" onClick={saveWeek}>Save</button>
            <button className="btn ghost" onClick={() => setSaving(false)}>Cancel</button>
          </div>
        </Sheet>
      )}
    </>
  );
}
