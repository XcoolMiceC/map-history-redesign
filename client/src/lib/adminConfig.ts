// Client-side resolver for obfuscated admin UI path & privileged API prefix.
//
// In production, Fastify injects <meta name="admin-path"> and <meta name="admin-api">
// ONLY into HTML served at the valid secret URL `/admin/<uiToken>`.
// In Vite dev mode, the SPA verifies the token segment via GET /api/admin-gate/:token
// (rate-limited, constant-time on the server) without ever hardcoding secrets in JS.

export interface AdminConfig {
  path: string;
  token: string;
  apiPrefix: string;
}

const TOKEN_PATH_RE = /^\/admin\/([a-f0-9]{16,64})(?:\/|$)/i;

function readInitialMetaConfig(): AdminConfig | null {
  if (typeof document === 'undefined') return null;
  const pathMeta = document.querySelector('meta[name="admin-path"]')?.getAttribute('content')?.trim();
  const apiMeta = document.querySelector('meta[name="admin-api"]')?.getAttribute('content')?.trim();
  if (!pathMeta || !apiMeta) return null;
  const cleanPath = pathMeta.replace(/\/+$/, '');
  const match = TOKEN_PATH_RE.exec(cleanPath);
  if (!match) return null;
  return {
    path: cleanPath,
    token: match[1],
    apiPrefix: apiMeta.replace(/\/+$/, ''),
  };
}

let activeConfig: AdminConfig | null = readInitialMetaConfig();

export function extractAdminCandidateToken(pathname: string): string | null {
  const match = TOKEN_PATH_RE.exec(pathname);
  return match ? match[1] : null;
}

export function getAdminConfig(): AdminConfig | null {
  return activeConfig;
}

export function getAdminApiBase(): string {
  return activeConfig?.apiPrefix || '/api';
}

export function setAdminConfig(next: { path: string; apiPrefix: string }): AdminConfig | null {
  const cleanPath = next.path.replace(/\/+$/, '');
  const match = TOKEN_PATH_RE.exec(cleanPath);
  if (!match) return null;
  activeConfig = {
    path: cleanPath,
    token: match[1],
    apiPrefix: next.apiPrefix.replace(/\/+$/, ''),
  };
  return activeConfig;
}

export async function verifyAdminEntry(pathname: string): Promise<AdminConfig | null> {
  const candidateToken = extractAdminCandidateToken(pathname);
  if (!candidateToken) return null;

  // Production fast-path: Fastify already verified & injected matching meta tags
  if (activeConfig && activeConfig.token === candidateToken) {
    return activeConfig;
  }

  try {
    const res = await fetch(`/api/admin-gate/${encodeURIComponent(candidateToken)}`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; path?: string; apiPrefix?: string };
    if (!data.ok || !data.path || !data.apiPrefix) return null;
    return setAdminConfig({ path: data.path, apiPrefix: data.apiPrefix });
  } catch {
    return null;
  }
}

export async function fetchStaffAdminEntry(): Promise<AdminConfig | null> {
  if (activeConfig) return activeConfig;
  try {
    const res = await fetch('/api/auth/admin-entry', { credentials: 'include' });
    if (!res.ok) return null;
    const data = (await res.json()) as { path?: string; apiPrefix?: string };
    if (!data.path || !data.apiPrefix) return null;
    return setAdminConfig({ path: data.path, apiPrefix: data.apiPrefix });
  } catch {
    return null;
  }
}
