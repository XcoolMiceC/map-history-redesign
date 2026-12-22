import crypto from 'crypto';
import type { Env } from '../env.js';

// Obfuscated admin UI and API endpoints.
//
// Both the browser entry URL (`/admin/<uiToken>`) and the privileged API prefix
// (`/api/_<apiToken>`) are derived via HMAC-SHA256 from ADMIN_PATH_SECRET so
// neither `/admin` nor `/api/admin/*` can be guessed or scanned.
//
// If ADMIN_PATH_SECRET is not set in .env, a fresh 256-bit random seed is
// generated at startup so endpoints stay obfuscated even in local dev.

export const ADMIN_PREFIX = '/admin/';
const UI_TOKEN_LEN = 24; // 96 bits of entropy
const API_TOKEN_LEN = 20; // 80 bits of entropy

export interface AdminPath {
  /** Full browser path staff should visit, e.g. /admin/a1b2c3... */
  path: string;
  /** The secret UI URL segment */
  token: string;
  /** Obfuscated API prefix for all admin/moderator endpoints, e.g. /api/_d4e5f6... */
  apiPrefix: string;
  /** The secret API segment */
  apiToken: string;
  /** True when derived from a per-boot random secret instead of ADMIN_PATH_SECRET */
  ephemeral: boolean;
}

export function deriveAdminPath(env: Env): AdminPath {
  const ephemeral = !env.ADMIN_PATH_SECRET;
  const secret = env.ADMIN_PATH_SECRET ?? crypto.randomBytes(32).toString('hex');

  const uiDigest = crypto
    .createHmac('sha256', secret)
    .update('chelyabinsk-admin-ui-path-v2')
    .digest('hex');

  const apiDigest = crypto
    .createHmac('sha256', secret)
    .update('chelyabinsk-admin-api-prefix-v2')
    .digest('hex');

  const token = uiDigest.slice(0, UI_TOKEN_LEN);
  const apiToken = apiDigest.slice(0, API_TOKEN_LEN);

  return {
    path: `${ADMIN_PREFIX}${token}`,
    token,
    apiPrefix: `/api/_${apiToken}`,
    apiToken,
    ephemeral,
  };
}

export function isValidAdminToken(candidate: string, expected: string): boolean {
  if (!candidate || candidate.length !== expected.length) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isAdminUrlPath(pathname: string, adminPath: AdminPath): boolean {
  const clean = pathname.split('?')[0] ?? '';
  return clean === adminPath.path || clean.startsWith(`${adminPath.path}/`);
}
