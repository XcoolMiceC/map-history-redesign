import type { FastifyReply, FastifyRequest } from 'fastify';
import type { TokenService, TokenPayload } from './token.js';

declare module 'fastify' {
  interface FastifyRequest {
    userId?: number;
    sessionJti?: string;
    sessionPayload?: TokenPayload;
  }
}

function readToken(req: FastifyRequest): string | undefined {
  return req.cookies?.auth_token;
}

/**
 * Builds the auth guards, bound to one TokenService instance.
 * requireAuth does a full session check (signature + not revoked) —
 * this is the guard for anything that mutates state or exposes user data.
 * optionalAuth only checks the JWT signature so public list endpoints
 * stay cheap; req.userId is still set for personalization.
 */
export function makeAuthGuards(tokens: TokenService) {
  async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
    const token = readToken(req);
    if (!token) {
      return reply.status(401).send({ error: 'Необходима авторизация' });
    }
    const payload = await tokens.verify(token);
    if (!payload) {
      return reply.status(401).send({ error: 'Неверный или отозванный токен' });
    }
    req.userId = payload.userId;
    req.sessionJti = payload.jti;
    req.sessionPayload = payload;
  }

  async function optionalAuth(req: FastifyRequest) {
    const token = readToken(req);
    if (!token) return;
    // Signature-only check: cheap, and public endpoints don't need to
    // honor revocation for read-only personalization.
    const payload = tokens.verifySignature(token);
    if (payload) {
      req.userId = payload.userId;
      req.sessionJti = payload.jti;
    }
  }

  return { requireAuth, optionalAuth };
}

export type AuthGuards = ReturnType<typeof makeAuthGuards>;
