import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import type { Env } from './env.js';
import { prismaPlugin } from './plugins/prisma.js';
import { makeTokenService } from './security/token.js';
import { makeAuthGuards } from './security/auth.js';
import { makeRoleGuards } from './security/roles.js';
import { csrfPlugin } from './security/csrf.js';
import { deriveAdminPath } from './security/adminPath.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { placesRoutes } from './modules/places/places.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { favoritesRoutes } from './modules/favorites/favorites.routes.js';
import { uploadRoutes } from './modules/upload/upload.routes.js';
import { contentRoutes } from './modules/content/content.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// client/dist sits next to server/ in the repo; resolve robustly whether
// we're running from src/ (tsx) or dist/ (compiled).
function findClientDist(): string | null {
  const candidates = [
    path.join(__dirname, '../../client/dist'), // src/ → server/ → repo root → client/dist
    path.join(__dirname, '../../../client/dist'), // dist/ → server/dist → server → repo root
    path.join(process.cwd(), '../client/dist'),
    path.join(process.cwd(), 'client/dist'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) return dir;
  }
  return null;
}

export async function buildApp(env: Env) {
  const app = Fastify({
    logger:
      env.NODE_ENV === 'development'
        ? { transport: { target: 'pino-pretty', options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' } } }
        : true,
  });

  await app.register(prismaPlugin);
  await app.register(cookie);
  // csrfPlugin adds onRequest/preHandler hooks — call it directly (not via
  // register) so the hooks apply to all subsequently-registered routes
  // instead of being encapsulated inside the plugin scope.
  await csrfPlugin(app);

  // The Vite dev server (5173) talks to this API on a different origin in
  // dev; in prod both are served from the same origin so CORS is a no-op.
  await app.register(cors, {
    origin: env.NODE_ENV === 'development' ? ['http://localhost:5173'] : false,
    credentials: true,
  });

  // Serve user-uploaded images
  const uploadsDir = path.join(__dirname, '../../uploads');
  await app.register(fastifyStatic, {
    root: uploadsDir,
    prefix: '/uploads/',
    decorateReply: false, // client dist registers its own sendFile below
  });

  // Hidden admin path (derived from ADMIN_PATH_SECRET).
  const adminPath = deriveAdminPath(env);

  // Build shared auth/role guards once and inject into route modules.
  const tokens = makeTokenService(env, app.prisma);
  const auth = makeAuthGuards(tokens);
  const roles = makeRoleGuards(app.prisma, auth);

  // Auth module (already has its own rate limiter hook)
  await app.register(authRoutes, { prefix: '/api/auth', env });

  // Places, moderation, routes (public + user + moderator)
  await app.register(placesRoutes, { prefix: '/api', prisma: app.prisma, auth, roles });

  // Admin user management + stats
  await app.register(adminRoutes, { prefix: '/api', prisma: app.prisma, roles, tokens });

  // Favorites
  await app.register(favoritesRoutes, { prefix: '/api', prisma: app.prisma, auth });

  // Upload
  await app.register(uploadRoutes, { prefix: '/api', auth });

  // Afisha + cultural routes (public reads, moderator writes)
  await app.register(contentRoutes, { prefix: '/api', prisma: app.prisma, roles });

  // Serve the built React client (production mode). In dev the Vite server
  // on :5173 handles the frontend and proxies /api here, so we skip this
  // when client/dist doesn't exist.
  const clientDist = findClientDist();
  if (clientDist) {
    // Read index.html once and inject the admin-path meta tag if configured.
    const indexHtmlPath = path.join(clientDist, 'index.html');
    let indexHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
    if (adminPath) {
      const meta = `<meta name="admin-path" content="${adminPath.path}">`;
      indexHtml = indexHtml.replace('</head>', `  ${meta}\n  </head>`);
    }

    await app.register(fastifyStatic, {
      root: clientDist,
      prefix: '/',
      index: false, // we serve index.html ourselves with the injected meta
    });

    // Explicit route for / — @fastify/static returns 403 for directories
    // when index:false, so we handle the root ourselves.
    app.get('/', (_req, reply) => {
      reply.type('text/html; charset=utf-8');
      return reply.send(indexHtml);
    });

    // SPA fallback: any GET that isn't a real file under clientDist gets
    // the SPA shell. @fastify/static calls setNotFoundHandler for paths it
    // can't resolve, so this catches /admin, /map, /favorites, etc.
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api') || req.url.startsWith('/uploads')) {
        return reply.status(404).send({ error: 'Not found' });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return reply.status(404).send({ error: 'Not found' });
      }
      // Don't serve index.html for paths that look like files (have an
      // extension) — those should 404 if the static plugin didn't find them.
      const pathname = req.url.split('?')[0] ?? '';
      if (path.extname(pathname)) {
        return reply.status(404).send({ error: 'Not found' });
      }
      reply.type('text/html; charset=utf-8');
      return reply.send(indexHtml);
    });
  } else {
    app.setNotFoundHandler((_req, reply) => {
      return reply.status(404).send({ error: 'Not found' });
    });
  }

  return app;
}
