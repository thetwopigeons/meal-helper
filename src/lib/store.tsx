import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createClient, type Session } from '@supabase/supabase-js';
import { EMPTY, type AppData } from './types';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_KEY as string | undefined;
export const supabase = URL && KEY ? createClient(URL, KEY) : null;

const LOCAL = 'meal-helper-data';
const KEYS = Object.keys(EMPTY) as (keyof AppData)[];

function loadLocal(): AppData {
  try {
    const raw = localStorage.getItem(LOCAL);
    if (raw) return { ...EMPTY, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...EMPTY };
}

interface Store {
  data: AppData;
  update: (fn: (d: AppData) => Partial<AppData>) => void;
  session: Session | null;
  ready: boolean; // sign-in state known
  syncing: boolean;
  syncError: string;
  localOnly: boolean;
  useLocalOnly: () => void;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(loadLocal);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [localOnly, setLocalOnly] = useState(() => !supabase || localStorage.getItem('meal-helper-local') === '1');
  const dirty = useRef(new Set<keyof AppData>());
  const timer = useRef<number | undefined>(undefined);
  const dataRef = useRef(data);
  dataRef.current = data;

  // Sign-in state
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data: d }) => { setSession(d.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const push = useCallback(async () => {
    if (!supabase || !session || !dirty.current.size) return;
    const keys = [...dirty.current];
    dirty.current.clear();
    const rows = keys.map((k) => ({ user_id: session.user.id, key: k, value: dataRef.current[k], updated_at: new Date().toISOString() }));
    setSyncing(true);
    const { error } = await supabase.from('user_data').upsert(rows);
    setSyncing(false);
    if (error) { keys.forEach((k) => dirty.current.add(k)); setSyncError('Could not save to your account. Your changes are kept on this device and will be saved when the connection is back.'); }
    else setSyncError('');
  }, [session]);

  const refresh = useCallback(async () => {
    if (!supabase || !session) return;
    await push();
    setSyncing(true);
    const { data: rows, error } = await supabase.from('user_data').select('key,value');
    setSyncing(false);
    if (error) { setSyncError('Could not load your account. Showing what is saved on this device.'); return; }
    setSyncError('');
    if (!rows.length) {
      // First sign-in: upload whatever is on this device.
      KEYS.forEach((k) => dirty.current.add(k));
      await push();
      return;
    }
    const next = { ...EMPTY };
    for (const r of rows as { key: keyof AppData; value: never }[]) if (KEYS.includes(r.key)) next[r.key] = r.value;
    setData(next);
    localStorage.setItem(LOCAL, JSON.stringify(next));
  }, [session, push]);

  // Load from the account when signed in, and again whenever the app comes back into view.
  useEffect(() => {
    if (!session) return;
    refresh();
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [session, refresh]);

  const update = useCallback((fn: (d: AppData) => Partial<AppData>) => {
    setData((d) => {
      const changes = fn(d);
      const next = { ...d, ...changes };
      (Object.keys(changes) as (keyof AppData)[]).forEach((k) => dirty.current.add(k));
      localStorage.setItem(LOCAL, JSON.stringify(next));
      return next;
    });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { push(); }, 800);
  }, [push]);

  const useLocalOnly = () => { localStorage.setItem('meal-helper-local', '1'); setLocalOnly(true); };
  const signOut = async () => {
    await push();
    localStorage.removeItem('meal-helper-local');
    if (supabase) await supabase.auth.signOut();
    setLocalOnly(!supabase);
  };

  return (
    <Ctx.Provider value={{ data, update, session, ready, syncing, syncError, localOnly, useLocalOnly, signOut, refresh }}>
      {children}
    </Ctx.Provider>
  );
}
