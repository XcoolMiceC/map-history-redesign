import crypto from 'crypto';
import type { Env } from '../env.js';

// Hidden admin path: derived from ADMIN_PATH_SECRET via HMAC so the URL
// itself can't be brute-forced and rotating the secret rotates the path.
// Returns null when no secret is configured — in that case /admin is left
// to the SPA (dev convenience); production should always set the secret.

export const ADMIN_PREFIX = '/admin/';
const TOKEN_LEN = 24; // hex chars — 96 bits of entropy

export interface AdminPath {
  /** Full path the staff should visit, e.g. /admin/a1b2c3... */
  path: string;
  /** The secret token segment, for matching incoming requests */
  token: string;
}

export function deriveAdminPath(env: Env): AdminPath | null {
  if (!env.ADMIN_PATH_SECRET) return null;
  const digest = crypto
    .createHmac('sha256', env.ADMIN_PATH_SECRET)
    .update('chelyabinsk-admin-path-v1')
    .digest('hex');
  const token = digest.slice(0, TOKEN_LEN);
  return { path: `${ADMIN_PREFIX}${token}`, token };
}
