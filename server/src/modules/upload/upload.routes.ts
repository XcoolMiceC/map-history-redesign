import type { FastifyInstance } from 'fastify';
import type { AuthGuards } from '../../security/auth.js';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '../../../uploads');

const DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/;

export async function uploadRoutes(app: FastifyInstance, opts: { auth: AuthGuards }) {
  const { requireAuth } = opts.auth;

  // POST /api/upload — base64 data URL -> uploads/<uuid>.<ext>
  app.post('/upload', { preHandler: requireAuth }, async (req, reply) => {
    const body = req.body as { data?: string } | undefined;
    const data = body?.data || '';
    const match = DATA_URL_RE.exec(data);
    if (!match) {
      return reply.status(400).send({ error: 'Нужен файл изображения (png, jpg, webp или gif)' });
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const base64Payload = match[2];
    if (!base64Payload) {
      return reply.status(400).send({ error: 'Нужен файл изображения (png, jpg, webp или gif)' });
    }

    const name = `${crypto.randomUUID()}.${ext}`;
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, name), Buffer.from(base64Payload, 'base64'));

    return reply.send({ success: true, url: `/uploads/${name}` });
  });
}
