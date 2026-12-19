import type { FastifyReply, FastifyRequest } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { AuthGuards } from './auth.js';

const MODERATOR_ROLES = ['moderator', 'admin'] as const;

/** Builds requireModerator/requireAdmin guards on top of requireAuth. */
export function makeRoleGuards(prisma: PrismaClient, auth: AuthGuards) {
  async function requireModerator(req: FastifyRequest, reply: FastifyReply) {
    await auth.requireAuth(req, reply);
    if (reply.sent) return;

    const user = await prisma.user.findUnique({ where: { id: req.userId! }, select: { role: true } });
    if (!user || !MODERATOR_ROLES.includes(user.role as (typeof MODERATOR_ROLES)[number])) {
      return reply.status(403).send({ error: 'Недостаточно прав. Требуется роль модератора или администратора' });
    }
  }

  async function requireAdmin(req: FastifyRequest, reply: FastifyReply) {
    await auth.requireAuth(req, reply);
    if (reply.sent) return;

    const user = await prisma.user.findUnique({ where: { id: req.userId! }, select: { role: true } });
    if (!user || user.role !== 'admin') {
      return reply.status(403).send({ error: 'Недостаточно прав. Требуется роль администратора' });
    }
  }

  return { requireModerator, requireAdmin };
}

export type RoleGuards = ReturnType<typeof makeRoleGuards>;
