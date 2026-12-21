import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from './lib/store';
import { Icon, NavCtx, type Nav, type Route } from './ui';
import Login from './screens/Login';
import Home from './screens/Home';
import Recipes from './screens/Recipes';
import RecipeDetail from './screens/RecipeDetail';
import RecipeEdit from './screens/RecipeEdit';
import AddRecipe from './screens/AddRecipe';
import Receipt from './screens/Receipt';
import Week from './screens/Week';
import Shopping from './screens/Shopping';
import Kitchen from './screens/Kitchen';

const TABS: { route: Route; label: string; icon: string }[] = [
  { route: { name: 'home' }, label: 'Home', icon: 'home' },
  { route: { name: 'recipes' }, label: 'Recipes', icon: 'book' },
  { route: { name: 'week' }, label: 'Week', icon: 'calendar' },
  { route: { name: 'shop' }, label: 'Shopping', icon: 'cart' },
  { route: { name: 'kitchen' }, label: 'Kitchen', icon: 'fridge' },
];

const TAB_OF: Record<string, string> = { home: 'home', receipt: 'home', recipes: 'recipes', recipe: 'recipes', edit: 'recipes', add: 'recipes', week: 'week', shop: 'shop', kitchen: 'kitchen' };

export default function App() {
  const store = useStore();
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const [msg, setMsg] = useState('');
  const timer = useRef<number | undefined>(undefined);

  const toast = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(''), 2800);
  }, []);

  // Phone back button / swipe goes back a screen.
  useEffect(() => {
    const onPop = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const route = stack[stack.length - 1];
  const nav: Nav = {
    route,
    go: (r) => { history.pushState(null, ''); setStack((s) => [...s, r]); window.scrollTo(0, 0); },
    tab: (r) => { setStack([r]); window.scrollTo(0, 0); },
    back: () => { if (stack.length > 1) history.back(); },
    canBack: stack.length > 1,
    toast,
  };

  if (!store.ready) return null;
  if (!store.session && !store.localOnly) return <Login />;

  let screen;
  switch (route.name) {
    case 'home': screen = <Home />; break;
    case 'recipes': screen = <Recipes pick={route.pick} />; break;
    case 'recipe': screen = <RecipeDetail id={route.id} slot={route.slot} pick={route.pick} />; break;
    case 'edit': screen = <RecipeEdit id={route.id} draft={route.draft} />; break;
    case 'add': screen = <AddRecipe />; break;
    case 'receipt': screen = <Receipt />; break;
    case 'week': screen = <Week date={route.date} />; break;
    case 'shop': screen = <Shopping />; break;
    case 'kitchen': screen = <Kitchen tab={route.tab} />; break;
  }

  const current = TAB_OF[route.name];
  return (
    <NavCtx.Provider value={nav}>
      <div className="app">
        <nav className="tabs">
          {TABS.map((t) => (
            <button key={t.label} className={current === t.route.name ? 'on' : ''} onClick={() => nav.tab(t.route)}>
              <Icon name={t.icon} />
              {t.label}
            </button>
          ))}
        </nav>
        <div className="main" key={stack.length + route.name}>
          {store.syncError && <div className="banner" style={{ borderRadius: 0 }}>{store.syncError}</div>}
          {screen}
        </div>
      </div>
      {msg && <div className="toast" role="status">{msg}</div>}
    </NavCtx.Provider>
  );
}
