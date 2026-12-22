import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { App } from './App';

const AdminApp = lazy(() =>
  import('./admin/AdminApp').then((m) => ({ default: m.AdminApp })),
);

const isStaticDemo = import.meta.env.VITE_STATIC_DEMO === 'true';

// The server injects <meta name="admin-path" content="/admin/<token>"> into
// index.html when ADMIN_PATH_SECRET is set. Falls back to plain /admin in
// dev (no secret configured).
function getAdminPath(): string {
  const meta = document.querySelector('meta[name="admin-path"]');
  const raw = meta?.getAttribute('content') || '/admin';
  return raw.replace(/\/+$/, '') || '/admin';
}

const ADMIN_PATH = getAdminPath();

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
        <Route
          path={`${ADMIN_PATH}/*`}
          element={
            <Suspense fallback={null}>
              <AdminApp basename={ADMIN_PATH} />
            </Suspense>
          }
        />
        {ADMIN_PATH !== '/admin' && (
          <Route path="/admin" element={<Navigate to={ADMIN_PATH} replace />} />
        )}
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
