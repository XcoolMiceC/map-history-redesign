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

const AdminApp = lazy(() =>
  import('./admin/AdminApp').then((m) => ({ default: m.AdminApp })),
);

const isStaticDemo = import.meta.env.VITE_STATIC_DEMO === 'true';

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

// Guards /admin/* so bare /admin and invalid tokens return a neutral 404
// without ever revealing or redirecting to the real obfuscated admin endpoint.
function AdminGate() {
  const { pathname } = useLocation();
  const candidateToken = extractAdminCandidateToken(pathname);

  const [state, setState] = useState<{
    status: 'checking' | 'ready' | 'denied';
    config: AdminConfig | null;
  }>(() => {
    if (!candidateToken) return { status: 'denied', config: null };
    const initial = getAdminConfig();
    if (initial && initial.token === candidateToken) {
      return { status: 'ready', config: initial };
    }
    return { status: 'checking', config: null };
  });

  useEffect(() => {
    if (!candidateToken) {
      setState({ status: 'denied', config: null });
      return;
    }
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
        path={`${cfg.token}/*`}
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

function Shell() {
  if (isStaticDemo) {
    return (
      <HashRouter>
        <App />
      </HashRouter>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin/*" element={<AdminGate />} />
        <Route path="/admin" element={<NeutralNotFound />} />
        <Route path="/*" element={<App />} />
      </Routes>
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Shell />
  </React.StrictMode>,
);
