import type { FastifyInstance, FastifyRequest } from 'fastify';
import jwt from 'jsonwebtoken';
import { makeAuthService, AuthError } from './auth.service.js';
import { registerSchema, loginSchema } from './auth.schemas.js';
import { makeTokenService } from '../../security/token.js';
import { makeAuthGuards } from '../../security/auth.js';
import { authRateLimiter, loginGuard, recordLoginFailure, recordLoginSuccess } from '../../security/bruteForce.js';
import type { Env } from '../../env.js';

function sessionMeta(req: FastifyRequest) {
  return {
    userAgent: req.headers['user-agent'] ?? null,
    ipAddress: req.ip ?? null,
  };
}

export async function authRoutes(app: FastifyInstance, opts: { env: Env }) {
  const prisma = app.prisma;
  const tokens = makeTokenService(opts.env, prisma);
  const auth = makeAuthService(prisma, tokens);
  const { requireAuth } = makeAuthGuards(tokens);

  // Shared rate limit across every /api/auth/* route in this plugin scope.
  app.addHook('onRequest', authRateLimiter);

  app.post('/register', async (req, reply) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message ?? 'Некорректные данные' });
    }

    try {
      const { token, user } = await auth.register(parsed.data.email, parsed.data.password, parsed.data.name, sessionMeta(req));
      reply.setCookie('auth_token', token, auth.cookieOptions());
      return reply.send({ success: true, user });
    } catch (error) {
      if (error instanceof AuthError) {
        return reply.status(error.status).send({ error: error.message });
      }
      req.log.error(error, 'Registration error');
      return reply.status(500).send({ error: 'Ошибка регистрации' });
    }
  });

  app.post('/login', { preHandler: loginGuard }, async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Email и пароль обязательны' });
    }

    try {
      const { token, user } = await auth.login(parsed.data.email, parsed.data.password, sessionMeta(req));
      recordLoginSuccess(req);
      reply.setCookie('auth_token', token, auth.cookieOptions());
      return reply.send({ success: true, user });
    } catch (error) {
      if (error instanceof AuthError) {
        recordLoginFailure(req);
        return reply.status(error.status).send({ error: error.message });
      }
      req.log.error(error, 'Login error');
      return reply.status(500).send({ error: 'Ошибка входа' });
    }
  });

  app.post('/logout', { preHandler: requireAuth }, async (req, reply) => {
    if (req.sessionJti) {
      await tokens.revoke(req.sessionJti);
    }
    reply.clearCookie('auth_token', { path: '/' });
    return reply.send({ success: true });
  });

  app.post('/logout-all', { preHandler: requireAuth }, async (req, reply) => {
    const revoked = await tokens.revokeAllForUser(req.userId!);
    reply.clearCookie('auth_token', { path: '/' });
    return reply.send({ success: true, revoked });
  });

  // Refresh: if the current token is still valid (signature ok, session
  // active), issue a fresh token + session and rotate the cookie. This
  // extends the sliding window without requiring re-login.
  app.post('/refresh', async (req, reply) => {
    const token = req.cookies?.auth_token;
    if (!token) {
      return reply.status(401).send({ error: 'Нет активной сессии' });
    }

    // Signature-only check first — if the JWT itself is expired we can't
    // refresh (the session row may still be alive but the token is dead).
    let payload: { userId: number; jti: string };
    try {
      payload = jwt.verify(token, opts.env.JWT_SECRET) as { userId: number; jti: string };
    } catch {
      return reply.status(401).send({ error: 'Токен истёк' });
    }

    // Check the session is still active.
    const session = await prisma.session.findUnique({ where: { jti: payload.jti } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      return reply.status(401).send({ error: 'Сессия отозвана' });
    }

    // Revoke the old session and issue a new one (rotation).
    await tokens.revoke(payload.jti);
    const fresh = await tokens.generate(payload.userId, sessionMeta(req));
    reply.setCookie('auth_token', fresh.token, auth.cookieOptions());

    const user = await auth.findById(payload.userId);
    return reply.send({
      success: true,
      user: user ? { id: user.id, email: user.email, name: user.name, role: user.role } : null,
    });
  });

  app.get('/me', { preHandler: requireAuth }, async (req, reply) => {
    const user = await auth.findById(req.userId!);
    if (!user) {
      return reply.status(404).send({ error: 'Пользователь не найден' });
    }

    // Session info for the client (active session count, expiry).
    const sessions = await tokens.listActiveForUser(req.userId!);
    const sessionInfo = {
      authType: 'jwt',
      activeSessions: sessions.length,
      accessExpiresAt: sessions.find((s) => s.jti === req.sessionJti)?.expiresAt.toISOString() ?? null,
      accessTtlSeconds: 0,
    };

    return reply.send({ user: { ...user, role: user.role }, session: sessionInfo });
  });

  // GET /api/auth/sessions — list active sessions for the current user.
  app.get('/sessions', { preHandler: requireAuth }, async (req) => {
    const sessions = await tokens.listActiveForUser(req.userId!);
    return {
      sessions: sessions.map((s) => ({
        id: s.id,
        jti: s.jti,
        user_agent: s.userAgent,
        ip_address: s.ipAddress,
        created_at: s.createdAt.toISOString(),
        expires_at: s.expiresAt.toISOString(),
      })),
    };
  });
}
