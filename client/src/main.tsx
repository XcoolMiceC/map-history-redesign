import React, { lazy, Suspense, useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, HashRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { App } from './App';
import {
  extractAdminCandidateToken,
  getAdminConfig,
  verifyAdminEntry,
  type AdminConfig,
} from './lib/adminConfig';

import { IS_SUPABASE_MODE } from './lib/supabaseClient';

const AdminApp = lazy(() =>
  import('./admin/AdminApp').then((m) => ({ default: m.AdminApp })),
);

const isStaticDemo = !IS_SUPABASE_MODE && import.meta.env.VITE_STATIC_DEMO === 'true';
const useHashRouter = isStaticDemo || import.meta.env.VITE_HASH_ROUTER === 'true';

function NeutralNotFound() {
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: '#f2ede3',
        color: '#1c1a17',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div style={{ textAlign: 'center', maxWidth: 420 }}>
        <div style={{ fontSize: 56, fontWeight: 700, lineHeight: 1 }}>404</div>
        <h1 style={{ fontSize: 22, margin: '12px 0 8px' }}>Страница не найдена</h1>
        <p style={{ fontSize: 14, color: '#5c564d', marginBottom: 20 }}>
          Проверьте адрес или вернитесь на главную страницу проекта.
        </p>
        <Link
          to="/"
          style={{
            display: 'inline-block',
            padding: '10px 20px',
            borderRadius: 999,
            background: '#1c1a17',
            color: '#fff',
            textDecoration: 'none',
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          На главную
        </Link>
      </div>
    </main>
  );
}

// Guards /<24-hex-token>/* so valid tokens mount React-Admin with clean URLs
// (/<token>/users, /<token>/afisha, /<token>/routes, ...) while invalid tokens
// and bare /admin return a neutral 404 without leaking the real path.
function AdminGate({ candidateToken }: { candidateToken: string }) {
  const { pathname } = useLocation();

  const [state, setState] = useState<{
    status: 'checking' | 'ready' | 'denied';
    config: AdminConfig | null;
  }>(() => {
    const initial = getAdminConfig();
    if (initial && initial.token === candidateToken) {
      return { status: 'ready', config: initial };
    }
    return { status: 'checking', config: null };
  });

  useEffect(() => {
    const existing = getAdminConfig();
    if (existing && existing.token === candidateToken) {
      setState({ status: 'ready', config: existing });
      return;
    }

    let active = true;
    setState({ status: 'checking', config: null });
    void verifyAdminEntry(pathname).then((cfg) => {
      if (!active) return;
      setState(cfg ? { status: 'ready', config: cfg } : { status: 'denied', config: null });
    });
    return () => {
      active = false;
    };
  }, [candidateToken, pathname]);

  if (state.status === 'checking') {
    return null;
  }

  if (state.status === 'denied' || !state.config) {
    return <NeutralNotFound />;
  }

  const cfg = state.config;
  return (
    <Routes>
      <Route
        path={`/${cfg.token}/*`}
        element={
          <Suspense fallback={null}>
            <AdminApp basename={cfg.path} />
          </Suspense>
        }
      />
      <Route path="*" element={<NeutralNotFound />} />
    </Routes>
  );
}

function RootRouter() {
  const { pathname } = useLocation();

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return <NeutralNotFound />;
  }

  const candidateToken = extractAdminCandidateToken(pathname);
  if (candidateToken) {
    return <AdminGate candidateToken={candidateToken} />;
  }

  return <App />;
}

function StaticDemoRouter() {
  const { pathname } = useLocation();

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={null}>
              <AdminApp basename="/admin" />
            </Suspense>
          }
        />
        <Route path="*" element={<NeutralNotFound />} />
      </Routes>
    );
  }

  return <App />;
}

// On GitHub Pages (HashRouter + 404.html fallback), gracefully convert direct
// non-hash URLs like /map-history-redesign/<token> or /map-history-redesign/map
// into #/<token> or #/map.
if (useHashRouter && typeof window !== 'undefined' && !window.location.hash) {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  const currentPath = window.location.pathname;
  if (currentPath.startsWith(base) && currentPath.length > base.length) {
    const sub = currentPath.slice(base.length).replace(/^\/+/, '');
    if (sub && sub !== 'index.html' && sub !== '404.html') {
      window.location.replace(`${base}#/${sub}${window.location.search}`);
    }
  }
}

function Shell() {
  if (isStaticDemo) {
    return (
      <HashRouter>
        <StaticDemoRouter />
      </HashRouter>
    );
  }

  if (useHashRouter) {
    return (
      <HashRouter>
        <RootRouter />
      </HashRouter>
    );
  }

  return (
    <BrowserRouter>
      <RootRouter />
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Shell />
  </React.StrictMode>,
);
