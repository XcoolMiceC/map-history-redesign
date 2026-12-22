import bcrypt from 'bcryptjs';
import type { PrismaClient } from '@prisma/client';
import type { TokenService } from '../../security/token.js';

const BCRYPT_ROUNDS = 10;
const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export class AuthError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export interface SessionMeta {
  userAgent: string | null;
  ipAddress: string | null;
}

export function makeAuthService(prisma: PrismaClient, tokens: TokenService) {
  return {
    async register(email: string, password: string, name: string, meta: SessionMeta) {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        throw new AuthError('Пользователь с таким email уже существует', 400);
      }

      const hashed = await bcrypt.hash(password, BCRYPT_ROUNDS);
      const user = await prisma.user.create({ data: { email, password: hashed, name } });

      const session = await tokens.generate(user.id, meta);
      return {
        token: session.token,
        jti: session.jti,
        expiresAt: session.expiresAt,
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
      };
    },

    async login(email: string, password: string, meta: SessionMeta) {
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        throw new AuthError('Неверный email или пароль', 401);
      }

      const valid = await bcrypt.compare(password, user.password);
      if (!valid) {
        throw new AuthError('Неверный email или пароль', 401);
      }

      const session = await tokens.generate(user.id, meta);
      return {
        token: session.token,
        jti: session.jti,
        expiresAt: session.expiresAt,
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
      };
    },

    async findById(id: number) {
      return prisma.user.findUnique({
        where: { id },
        select: { id: true, email: true, name: true, role: true, createdAt: true },
      });
    },

    cookieOptions() {
      return {
        httpOnly: true,
        maxAge: COOKIE_MAX_AGE_MS / 1000,
        sameSite: 'lax' as const,
        secure: String(process.env.COOKIE_SECURE ?? '').toLowerCase() === 'true',
        path: '/',
      };
    },
  };
}

export type AuthService = ReturnType<typeof makeAuthService>;
