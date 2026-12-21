import { createContext, useContext, type ReactNode } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'recipes'; pick?: { date: string; meal: string } }
  | { name: 'recipe'; id: string; slot?: string; pick?: { date: string; meal: string } }
  | { name: 'edit'; id?: string; draft?: unknown }
  | { name: 'add' }
  | { name: 'receipt' }
  | { name: 'week'; date?: string }
  | { name: 'shop' }
  | { name: 'kitchen'; tab?: 'food' | 'staples' };

export interface Nav {
  route: Route;
  go: (r: Route) => void; // open a new screen on top
  tab: (r: Route) => void; // switch tab (clears history)
  back: () => void;
  canBack: boolean;
  toast: (msg: string) => void;
}

export const NavCtx = createContext<Nav | null>(null);
export function useNav(): Nav {
  const n = useContext(NavCtx);
  if (!n) throw new Error('Nav missing');
  return n;
}

export function Top({ title, right }: { title: string; right?: ReactNode }) {
  const nav = useNav();
  return (
    <header className="top">
      {nav.canBack && (
        <button className="icon-btn" onClick={nav.back} aria-label="Back">
          <Icon name="back" />
        </button>
      )}
      <h1>{title}</h1>
      {right}
    </header>
  );
}

export function Chips<T extends string>({ options, value, onChange, labels }: { options: readonly T[]; value: T; onChange: (v: T) => void; labels?: Record<string, string> }) {
  return (
    <div className="wrap">
      {options.map((o) => (
        <button key={o} className={'chip' + (o === value ? ' on' : '')} onClick={() => onChange(o)}>
          {labels?.[o] ?? o}
        </button>
      ))}
    </div>
  );
}

export function Sheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

const PATHS: Record<string, ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" />,
  book: <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  cart: <><path d="M3 4h2l2.4 11h11L21 8H6.2" /><circle cx="9" cy="19.5" r="1.5" /><circle cx="17" cy="19.5" r="1.5" /></>,
  fridge: <><rect x="5" y="2.5" width="14" height="19" rx="2" /><path d="M5 10h14M9 6v2M9 13v3" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" />,
  receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
};

export function Icon({ name, fill }: { name: string; fill?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

export function plural(n: number, one: string, many = one + 's'): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function timeText(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}
