import type { FastifyReply, FastifyRequest } from 'fastify';

// Same two-layer brute-force protection as the old server's rateLimit.js:
//  1. authRateLimiter — general per-IP request cap on /api/auth/* (stops
//     scripted spam across many emails from one IP).
//  2. loginGuard — lockout per IP+email after repeated failed logins
//     (protects one account from password guessing).
// In-memory Maps are fine for a single Node process; move to Redis if this
// ever runs as more than one instance.

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_REQUESTS = 30;

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_LOCK_MS = 15 * 60 * 1000;

const CLEANUP_INTERVAL_MS = 10 * 60 * 1000;

function clientIp(req: FastifyRequest): string {
  return req.ip || 'unknown';
}

// --- 1. General per-IP rate limit on auth routes ----------------------------

interface RequestCounter {
  count: number;
  windowStart: number;
}

const requestCounters = new Map<string, RequestCounter>();

export async function authRateLimiter(req: FastifyRequest, reply: FastifyReply) {
  const key = clientIp(req);
  const now = Date.now();
  let rec = requestCounters.get(key);

  if (!rec || now - rec.windowStart > RATE_WINDOW_MS) {
    rec = { count: 0, windowStart: now };
    requestCounters.set(key, rec);
  }

  rec.count += 1;

  if (rec.count > RATE_MAX_REQUESTS) {
    const retryAfterSec = Math.ceil((rec.windowStart + RATE_WINDOW_MS - now) / 1000);
    reply.header('Retry-After', String(Math.max(retryAfterSec, 1)));
    return reply.status(429).send({ error: 'Слишком много запросов. Попробуйте позже.' });
  }
}

// --- 2. Lockout after repeated failed logins ---------------------------------

interface LoginRecord {
  count: number;
  firstAttempt: number;
  lockedUntil: number;
}

const loginAttempts = new Map<string, LoginRecord>();

function getRecord(key: string, now: number): LoginRecord {
  let rec = loginAttempts.get(key);
  if (!rec || (rec.lockedUntil === 0 && now - rec.firstAttempt > LOGIN_WINDOW_MS)) {
    rec = { count: 0, firstAttempt: now, lockedUntil: 0 };
    loginAttempts.set(key, rec);
  }
  return rec;
}

function secondsLocked(key: string): number {
  const rec = loginAttempts.get(key);
  if (!rec || rec.lockedUntil === 0) return 0;
  const remaining = rec.lockedUntil - Date.now();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

export interface LoginGuardKeys {
  ipKey: string;
  emailKey: string | null;
}

/** Attach to the request so recordLoginFailure/Success know which keys to touch. */
declare module 'fastify' {
  interface FastifyRequest {
    loginGuardKeys?: LoginGuardKeys;
  }
}

/** preHandler on POST /api/auth/login — rejects if IP or IP+email is locked out. */
export async function loginGuard(req: FastifyRequest, reply: FastifyReply) {
  const ip = clientIp(req);
  const body = req.body as { email?: unknown } | undefined;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

  req.loginGuardKeys = {
    ipKey: `ip:${ip}`,
    emailKey: email ? `ip-email:${ip}:${email}` : null,
  };

  const lockedSeconds = Math.max(
    secondsLocked(req.loginGuardKeys.ipKey),
    req.loginGuardKeys.emailKey ? secondsLocked(req.loginGuardKeys.emailKey) : 0,
  );

  if (lockedSeconds > 0) {
    reply.header('Retry-After', String(lockedSeconds));
    return reply.status(429).send({
      error: `Слишком много неудачных попыток входа. Повторите через ${Math.ceil(lockedSeconds / 60)} мин.`,
    });
  }
}

export function recordLoginFailure(req: FastifyRequest): void {
  const keys = req.loginGuardKeys;
  if (!keys) return;
  const now = Date.now();

  for (const key of [keys.ipKey, keys.emailKey]) {
    if (!key) continue;
    const rec = getRecord(key, now);
    rec.count += 1;
    if (rec.count >= LOGIN_MAX_ATTEMPTS) {
      rec.lockedUntil = now + LOGIN_LOCK_MS;
    }
  }
}

export function recordLoginSuccess(req: FastifyRequest): void {
  const keys = req.loginGuardKeys;
  if (!keys) return;
  loginAttempts.delete(keys.ipKey);
  if (keys.emailKey) loginAttempts.delete(keys.emailKey);
}

const cleanupTimer = setInterval(() => {
  const now = Date.now();

  for (const [key, rec] of requestCounters) {
    if (now - rec.windowStart > RATE_WINDOW_MS) requestCounters.delete(key);
  }

  for (const [key, rec] of loginAttempts) {
    const expired =
      rec.lockedUntil === 0 ? now - rec.firstAttempt > LOGIN_WINDOW_MS : now > rec.lockedUntil;
    if (expired) loginAttempts.delete(key);
  }
}, CLEANUP_INTERVAL_MS);

cleanupTimer.unref();
