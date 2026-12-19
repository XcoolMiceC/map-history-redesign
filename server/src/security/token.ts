import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import type { PrismaClient } from '@prisma/client';
import type { Env } from '../env.js';

export interface TokenPayload {
  userId: number;
  jti: string;
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days, matches cookie maxAge

export interface SessionMeta {
  userAgent: string | null;
  ipAddress: string | null;
}

export function makeTokenService(env: Env, prisma: PrismaClient) {
  function sign(userId: number, jti: string): string {
    return jwt.sign({ userId, jti } satisfies TokenPayload, env.JWT_SECRET, { expiresIn: '7d' });
  }

  return {
    /** Create a session row + sign a JWT for it. */
    async generate(userId: number, meta: SessionMeta = { userAgent: null, ipAddress: null }) {
      const jti = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
      await prisma.session.create({
        data: { jti, userId, userAgent: meta.userAgent, ipAddress: meta.ipAddress, expiresAt },
      });
      return { token: sign(userId, jti), jti, expiresAt };
    },

    /**
     * Verify signature AND that the backing session is still active
     * (not revoked, not expired). Returns payload or null.
     */
    async verify(token: string): Promise<TokenPayload | null> {
      let payload: TokenPayload;
      try {
        payload = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
      } catch {
        return null;
      }
      if (!payload?.jti) return null;

      const session = await prisma.session.findUnique({ where: { jti: payload.jti } });
      if (!session || session.revokedAt || session.expiresAt < new Date()) {
        return null;
      }
      return payload;
    },

    /**
     * Verify signature only, without touching the DB — used by guards that
     * run on every request and shouldn't pay a session lookup each time.
     * Callers that need revocation checks should use verify().
     */
    verifySignature(token: string): TokenPayload | null {
      try {
        return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
      } catch {
        return null;
      }
    },

    async revoke(jti: string) {
      await prisma.session.updateMany({
        where: { jti, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },

    async revokeAllForUser(userId: number) {
      const res = await prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return res.count;
    },

    async listActiveForUser(userId: number) {
      return prisma.session.findMany({
        where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, jti: true, userAgent: true, ipAddress: true,
          createdAt: true, expiresAt: true,
        },
      });
    },

    async cleanupExpired() {
      // Best-effort: drop long-dead rows so the table doesn't grow forever.
      await prisma.session.deleteMany({
        where: { expiresAt: { lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } },
      });
    },
  };
}

export type TokenService = ReturnType<typeof makeTokenService>;
