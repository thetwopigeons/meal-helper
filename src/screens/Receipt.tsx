import { useState } from 'react';
import { useStore } from '../lib/store';
import { allRecipes, badge, newId, suggest } from '../lib/recipes';
import { parseReceipt, pdfLines, type Receipt as R } from '../lib/receipt';
import { fromIso, iso } from '../lib/dates';
import type { FoodItem } from '../lib/types';
import { Top, timeText, useNav } from '../ui';

export default function Receipt() {
  const { data, update } = useStore();
  const nav = useNav();
  const [receipt, setReceipt] = useState<R | null>(null);
  const [off, setOff] = useState<Set<number>>(new Set());
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [paste, setPaste] = useState('');

  const load = (lines: string[]) => {
    const r = parseReceipt(lines);
    if (!r.items.length) { setError("Couldn't find any items. Make sure it's an Ocado receipt (the PDF attached to the receipt email)."); return; }
    setError(''); setOff(new Set()); setReceipt(r);
  };

  const onFile = async (f: File) => {
    setBusy(true); setError('');
    try { load(await pdfLines(await f.arrayBuffer())); }
    catch { setError("Couldn't read that file. Please choose the receipt PDF from your Ocado email."); }
    finally { setBusy(false); }
  };

  const addToKitchen = () => {
    if (!receipt) return;
    const when = receipt.delivery ? fromIso(receipt.delivery).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'receipt';
    const items: FoodItem[] = receipt.items.filter((_, n) => !off.has(n)).map((it) => ({
      id: newId(), name: it.name, perish: it.perish, useBy: it.useBy, estimated: it.perish && !!it.overWeek, jar: it.jar,
      source: `Ocado, ${when}`, added: iso(new Date()),
    }));
    const names = new Set(items.map((i) => i.name.toLowerCase()));
    update((d) => ({
      food: [...items, ...d.food.filter((f) => !names.has(f.name.toLowerCase()))],
      products: [...d.products.filter((p) => !names.has(p.name.toLowerCase())), ...items.map((i) => ({ name: i.name, lastBought: receipt.delivery || iso(new Date()) }))].slice(-500),
    }));
    setDone(true);
    window.scrollTo(0, 0);
  };

  if (done) {
    const ideas = suggest(data, allRecipes(data).filter((r) => !data.hidden.includes(r.id))).slice(0, 30);
    return (
      <>
        <Top title="Suggested recipes" />
        <div className="content">
          <div className="banner ok" style={{ marginBottom: 12 }}>Your shop is in Kitchen. These recipes use most of what you have, starting with food that needs using up.</div>
          <div className="stack">
            {ideas.map(({ r, have, total, usesSoon }) => (
              <div key={r.id} className="card" style={{ cursor: 'pointer' }} onClick={() => nav.go({ name: 'recipe', id: r.id })}>
                <div className="row"><h3 className="grow">{r.name}</h3><span className="muted small">{timeText(r.time)}</span></div>
                <div className="wrap" style={{ gap: 6, margin: '6px 0' }}>
                  <span className="tag">{r.meal}</span><span className="tag">{r.type}</span>{r.gf && <span className="tag gf">Gluten-free</span>}{r.kids && <span className="tag">Kids</span>}
                </div>
                <p className="small">You have {have} of {total} ingredients</p>
                {usesSoon.length > 0 && <p className="small" style={{ color: 'var(--amber)' }}>Uses up: {usesSoon.join(', ')}</p>}
              </div>
            ))}
            {!ideas.length && <div className="card muted">No close matches yet. Try adding your staples in Kitchen, or browse all recipes.</div>}
          </div>
          <button className="btn block" style={{ marginTop: 14 }} onClick={() => nav.tab({ name: 'week' })}>Go to my week</button>
        </div>
      </>
    );
  }

  return (
    <>
      <Top title="Plan from my Ocado shop" />
      <div className="content stack">
        {!receipt && (
          <>
            <div className="card stack">
              <h3>Upload your Ocado receipt</h3>
              <p className="muted small">Open the "Your Ocado receipt" email, save the PDF attached to it, then choose it here. On a phone, tap the PDF in the email and use Save to Files first.</p>
              <label className="btn primary">
                {busy ? 'Reading…' : 'Choose receipt PDF'}
                <input type="file" accept="application/pdf,.pdf" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
              </label>
            </div>
            <div className="card stack">
              <h3>Or paste the receipt text</h3>
              <textarea rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Copy everything from the receipt and paste it here" />
              <button className="btn" disabled={!paste.trim()} onClick={() => load(paste.split('\n'))}>Read items</button>
            </div>
          </>
        )}
        {error && <p className="red">{error}</p>}
        {receipt && (
          <>
            <p className="muted">
              Found {receipt.items.length} food items{receipt.delivery ? ` delivered ${fromIso(receipt.delivery).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}` : ''}.
              {receipt.skipped.length > 0 && ` Left out ${receipt.skipped.length} non-food item${receipt.skipped.length === 1 ? '' : 's'}.`} Untick anything you don't want added.
            </p>
            <div className="list">
              {receipt.items.map((it, n) => {
                const b = badge({ id: '', name: it.name, perish: it.perish, useBy: it.useBy, estimated: it.overWeek, jar: it.jar, source: '', added: '' });
                return (
                  <label className="item" key={n} style={{ cursor: 'pointer' }}>
                    <input type="checkbox" checked={!off.has(n)} onChange={() => { const s = new Set(off); if (s.has(n)) s.delete(n); else s.add(n); setOff(s); }} style={{ width: 20, height: 20, accentColor: 'var(--green)' }} />
                    <span className="grow">{it.name}{it.qty > 1 && <span className="muted"> ×{it.qty}</span>}</span>
                    {b && <span className={'badge ' + b.level}>{b.text}</span>}
                  </label>
                );
              })}
            </div>
            <button className="btn primary" onClick={addToKitchen}>Add {receipt.items.length - off.size} items to Kitchen and suggest recipes</button>
            <button className="btn ghost" onClick={() => setReceipt(null)}>Choose a different receipt</button>
          </>
        )}
        {!receipt && data.food.some((f) => f.source.startsWith('Ocado')) && (
          <button className="btn ghost" onClick={() => setDone(true)}>Skip: suggest recipes from what's already in Kitchen</button>
        )}
      </div>
    </>
  );
}
