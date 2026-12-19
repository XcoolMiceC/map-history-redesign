import type { FastifyInstance, FastifyReply } from 'fastify';
import type { AuthGuards } from '../../security/auth.js';
import { addFavoriteSchema } from './favorites.schemas.js';
import type { PrismaClient } from '@prisma/client';

type PlaceIdParams = { Params: { placeId: string } };

export async function favoritesRoutes(app: FastifyInstance, opts: { prisma: PrismaClient; auth: AuthGuards }) {
  const { requireAuth } = opts.auth;
  const { prisma } = opts;

  // POST /api/favorites
  app.post('/favorites', { preHandler: requireAuth }, async (req, reply: FastifyReply) => {
    const parsed = addFavoriteSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.issues[0]?.message ?? 'Некорректные данные' });
    }
    const { placeId, placeType } = parsed.data;

    try {
      // createMany + skipDuplicates isn't reliably typed across Prisma versions
      // for SQLite; use upsert on the compound unique key instead (idempotent,
      // matches the old INSERT OR IGNORE behavior).
      await prisma.favorite.upsert({
        where: {
          userId_placeId_placeType: { userId: req.userId!, placeId, placeType },
        },
        update: {},
        create: { userId: req.userId!, placeId, placeType },
      });
      return reply.send({ success: true });
    } catch (error) {
      req.log.error(error, 'Add favorite error');
      return reply.status(500).send({ error: 'Ошибка добавления в избранное' });
    }
  });

  // DELETE /api/favorites/:placeId?placeType=system
  app.delete<PlaceIdParams>('/favorites/:placeId', { preHandler: requireAuth }, async (req, reply: FastifyReply) => {
    const { placeId } = req.params;
    const { placeType } = req.query as { placeType?: string };
    const type = placeType || 'system';

    try {
      await prisma.favorite.deleteMany({
        where: { userId: req.userId!, placeId, placeType: type },
      });
      return reply.send({ success: true });
    } catch (error) {
      req.log.error(error, 'Remove favorite error');
      return reply.status(500).send({ error: 'Ошибка удаления из избранного' });
    }
  });

  // GET /api/favorites
  app.get('/favorites', { preHandler: requireAuth }, async (req) => {
    const favorites = await prisma.favorite.findMany({
      where: { userId: req.userId! },
      select: { placeId: true, placeType: true },
    });
    return favorites.map((f) => ({ place_id: f.placeId, place_type: f.placeType }));
  });
}
