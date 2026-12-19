import crypto from 'crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

// CSRF protection for cookie-authenticated mutations.
//
// The auth cookie is httpOnly + sameSite=strict, which already blocks most
// cross-site POSTs. This adds a second layer: the server sets a readable
// `csrf_token` cookie; mutating requests must echo it back in the
// `X-CSRF-Token` header. A cross-site attacker can't read the cookie
// (same-origin policy) so can't forge the header.
//
// GET/HEAD/OPTIONS are exempt. /api/auth/login and /api/auth/register are
// exempt too — there's no session to protect yet (login CSRF is a
// different, minor threat we accept for now).

const CSRF_COOKIE = 'csrf_token';
const CSRF_HEADER = 'x-csrf-token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const EXEMPT_PATHS = new Set(['/api/auth/login', '/api/auth/register']);

// Per-request storage — Fastify decorateRequest shares the reference
// across requests, so we use a Symbol-keyed WeakMap instead.
const csrfTokens = new WeakMap<FastifyRequest, string>();

function tokensMatch(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export async function csrfPlugin(app: FastifyInstance) {
  // Called directly from buildApp (not via app.register) so hooks apply
  // globally. Kept as a function for testability.
  // Issue/refresh the CSRF cookie on every request that doesn't have one.
  app.addHook('onRequest', async (req: FastifyRequest, reply: FastifyReply) => {
    const existing = req.cookies?.[CSRF_COOKIE];
    const token = existing ?? crypto.randomBytes(32).toString('hex');
    csrfTokens.set(req, token);
    if (!existing) {
      reply.setCookie(CSRF_COOKIE, token, {
        httpOnly: false, // must be readable by JS to echo into the header
        sameSite: 'strict',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
      });
    }
  });

  app.addHook('preHandler', async (req: FastifyRequest, reply: FastifyReply) => {
    if (SAFE_METHODS.has(req.method)) return;
    if (EXEMPT_PATHS.has(req.url.split('?')[0] ?? '')) return;

    const headerToken = req.headers[CSRF_HEADER];
    const cookieToken = csrfTokens.get(req);

    if (!headerToken || typeof headerToken !== 'string' || !cookieToken) {
      return reply.status(403).send({ error: 'CSRF token missing' });
    }
    if (!tokensMatch(headerToken, cookieToken)) {
      return reply.status(403).send({ error: 'CSRF token mismatch' });
    }
  });
}
