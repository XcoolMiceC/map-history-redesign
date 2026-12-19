import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, HashRouter, useLocation, Navigate } from 'react-router-dom';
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
  return meta?.getAttribute('content') || '/admin';
}

const ADMIN_PATH = getAdminPath();

// Decide which shell to render based on the current path.
// /admin (no token) redirects to the real hidden path; the hidden path
// itself renders the admin SPA.
function Root() {
  const { pathname } = useLocation();
  const isAdminPath = pathname === ADMIN_PATH || pathname.startsWith(ADMIN_PATH + '/');

  if (isAdminPath) {
    return (
      <Suspense fallback={null}>
        <AdminApp />
      </Suspense>
    );
  }

  // Bare /admin with no token — bounce to the real path (or 404-ish if
  // the secret isn't configured, in which case ADMIN_PATH === '/admin'
  // and we never get here).
  if (!isStaticDemo && pathname === '/admin') {
    return <Navigate to={ADMIN_PATH} replace />;
  }

  return isStaticDemo ? <HashRouter><App /></HashRouter> : <App />;
}

// Wrap in a Router only when not static demo; HashRouter is used inside
// Root for the static build, BrowserRouter for the normal SPA.
function Shell() {
  if (isStaticDemo) {
    return (
      <HashRouter>
        <Root />
      </HashRouter>
    );
  }
  return (
    <BrowserRouter>
      <Root />
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Shell />
  </React.StrictMode>,
);
