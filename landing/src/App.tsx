import { lazy, Suspense, useEffect, useState } from 'react';
import { Home } from './pages/Home';

const Compare = lazy(() => import('./pages/Compare').then((m) => ({ default: m.Compare })));
const Docs = lazy(() => import('./pages/Docs').then((m) => ({ default: m.Docs })));

type RouteName = 'home' | 'compare' | 'docs';

interface ParsedHash {
  route: RouteName;
  anchor: string;
}

function parseHash(raw: string): ParsedHash {
  const hash = raw.startsWith('#') ? raw.slice(1) : raw;
  if (hash === '/compare' || hash.startsWith('/compare#')) {
    return { route: 'compare', anchor: hash.split('#')[1] ?? '' };
  }
  if (hash === '/docs' || hash.startsWith('/docs#')) {
    return { route: 'docs', anchor: hash.split('#')[1] ?? '' };
  }
  if (hash === '/' || hash === '') {
    return { route: 'home', anchor: '' };
  }
  if (hash.startsWith('/#')) {
    return { route: 'home', anchor: hash.slice(2) };
  }
  // Bare anchor like #features or #start stays on Home.
  return { route: 'home', anchor: hash.replace(/^\/+/, '') };
}

const TITLES: Record<RouteName, string> = {
  home: 'Devour — Logs, traces, metrics and uptime in 16 MB of memory',
  compare: 'Devour compared',
  docs: 'Devour docs',
};

export function App() {
  const [loc, setLoc] = useState<ParsedHash>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHash = () => setLoc(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.title = TITLES[loc.route];
    if (!loc.anchor) {
      window.scrollTo(0, 0);
      return;
    }
    let cancelled = false;
    let tries = 0;
    const scrollToAnchor = () => {
      if (cancelled) return;
      const el = document.getElementById(loc.anchor);
      if (el) {
        el.scrollIntoView();
        return;
      }
      if (tries++ < 80) {
        window.setTimeout(scrollToAnchor, 25);
      }
    };
    scrollToAnchor();
    return () => {
      cancelled = true;
    };
  }, [loc.route, loc.anchor]);

  if (loc.route === 'compare') {
    return (
      <Suspense fallback={null}>
        <Compare />
      </Suspense>
    );
  }
  if (loc.route === 'docs') {
    return (
      <Suspense fallback={null}>
        <Docs />
      </Suspense>
    );
  }
  return <Home />;
}
