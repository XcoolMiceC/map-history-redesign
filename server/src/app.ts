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
import {
  deriveAdminPath,
  isAdminUrlPath,
  isValidAdminToken,
  looksLikeObfuscatedAdminPath,
  type AdminPath,
} from './security/adminPath.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { placesRoutes, placesModeratorRoutes } from './modules/places/places.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { favoritesRoutes } from './modules/favorites/favorites.routes.js';
import { uploadRoutes } from './modules/upload/upload.routes.js';
import { contentPublicRoutes, contentAdminRoutes } from './modules/content/content.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

declare module 'fastify' {
  interface FastifyInstance {
    adminPath: AdminPath;
    hasClientDist: boolean;
  }
}

// Simple per-IP rate limit for verifying obfuscated admin tokens (stops brute force).
const gateHits = new Map<string, { count: number; windowStart: number }>();
const GATE_WINDOW_MS = 10 * 60 * 1000;
const GATE_MAX_ATTEMPTS = 25;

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
  fs.mkdirSync(uploadsDir, { recursive: true });
  await app.register(fastifyStatic, {
    root: uploadsDir,
    prefix: '/uploads/',
    decorateReply: false, // client dist registers its own sendFile below
  });

  // Always-obfuscated admin UI path & privileged API prefix
  const adminPath = deriveAdminPath(env);
  app.decorate('adminPath', adminPath);

  // Build shared auth/role guards once and inject into route modules.
  const tokens = makeTokenService(env, app.prisma);
  const auth = makeAuthGuards(tokens);
  const roles = makeRoleGuards(app.prisma, auth);

  // --- Public & authenticated user API (/api/*) ---

  // Auth module (already has its own rate limiter hook)
  await app.register(authRoutes, { prefix: '/api/auth', env });

  // Staff-only endpoint so logged-in admins/moderators get the obfuscated admin link
  // in the site Topbar without ever exposing it to public visitors.
  app.get('/api/auth/admin-entry', { preHandler: roles.requireModerator }, async () => ({
    path: adminPath.path,
    apiPrefix: adminPath.apiPrefix,
  }));

  // Constant-time token verification used by the SPA (especially in Vite dev mode)
  // to unlock the admin shell only when the caller already knows the secret URL token.
  app.get<{ Params: { token: string } }>('/api/admin-gate/:token', async (req, reply) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    let rec = gateHits.get(ip);
    if (!rec || now - rec.windowStart > GATE_WINDOW_MS) {
      rec = { count: 0, windowStart: now };
      gateHits.set(ip, rec);
    }
    rec.count += 1;
    if (rec.count > GATE_MAX_ATTEMPTS) {
      return reply.status(404).send({ error: 'Not found' });
    }

    if (!isValidAdminToken(req.params.token, adminPath.token)) {
      return reply.status(404).send({ error: 'Not found' });
    }

    // Valid token: reset counter so normal reloads don't accumulate
    gateHits.delete(ip);
    return reply.send({
      ok: true,
      path: adminPath.path,
      apiPrefix: adminPath.apiPrefix,
    });
  });

  // Places (public + user places)
  await app.register(placesRoutes, { prefix: '/api', prisma: app.prisma, auth });

  // Favorites
  await app.register(favoritesRoutes, { prefix: '/api', prisma: app.prisma, auth });

  // Upload
  await app.register(uploadRoutes, { prefix: '/api', auth });

  // Public afisha + cultural routes
  await app.register(contentPublicRoutes, { prefix: '/api', prisma: app.prisma });

  // --- Obfuscated Admin & Moderator API (/api/_<secret>/*) ---
  // Direct requests to /api/admin/* or /api/moderator/* return 404.
  await app.register(adminRoutes, { prefix: adminPath.apiPrefix, prisma: app.prisma, roles, tokens });
  await app.register(placesModeratorRoutes, { prefix: adminPath.apiPrefix, prisma: app.prisma, roles });
  await app.register(contentAdminRoutes, { prefix: adminPath.apiPrefix, prisma: app.prisma, roles });

  // Serve the built React client (production mode). In dev the Vite server
  // on :5173 handles the frontend and proxies /api here, so we skip this
  // when client/dist doesn't exist.
  const clientDist = findClientDist();
  app.decorate('hasClientDist', Boolean(clientDist));

  if (clientDist) {
    // Public HTML has NO admin-path or admin-api meta tags (never leaked to visitors).
    const indexHtmlPath = path.join(clientDist, 'index.html');
    const publicIndexHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
    const adminMetaTags = [
      `<meta name="admin-path" content="${adminPath.path}">`,
      `<meta name="admin-api" content="${adminPath.apiPrefix}">`,
    ].join('\n  ');
    // Fix relative asset links for nested /admin/<token>/* routes and drop the landing hero preload
    const adminIndexHtml = publicIndexHtml
      .replace(/\s*<link[^>]*hero-present\.jpg[^>]*\/?>/gi, '')
      .replace(/href="\.\/favicon\.png"/g, 'href="/favicon.png"')
      .replace('</head>', `  ${adminMetaTags}\n  </head>`);

    await app.register(fastifyStatic, {
      root: clientDist,
      prefix: '/',
      index: false, // we serve index.html ourselves
    });

    // Explicit route for / — public HTML with zero admin metadata
    app.get('/', (_req, reply) => {
      reply.type('text/html; charset=utf-8');
      return reply.send(publicIndexHtml);
    });

    // SPA fallback:
    // - /admin or /admin/* -> strict 404 (never reveals or redirects to real path)
    // - /<valid-token>/* -> serves adminIndexHtml with injected admin meta tags
    // - /<wrong-24-hex-token>/* -> strict 404
    // - All other non-file routes -> serves clean publicIndexHtml
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api') || req.url.startsWith('/uploads')) {
        return reply.status(404).send({ error: 'Not found' });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return reply.status(404).send({ error: 'Not found' });
      }
      const pathname = req.url.split('?')[0] ?? '';
      if (path.extname(pathname)) {
        return reply.status(404).send({ error: 'Not found' });
      }

      if (pathname === '/admin' || pathname.startsWith('/admin/')) {
        return reply.status(404).send({ error: 'Not found' });
      }

      if (isAdminUrlPath(pathname, adminPath)) {
        reply.type('text/html; charset=utf-8');
        return reply.send(adminIndexHtml);
      }

      if (looksLikeObfuscatedAdminPath(pathname)) {
        return reply.status(404).send({ error: 'Not found' });
      }

      reply.type('text/html; charset=utf-8');
      return reply.send(publicIndexHtml);
    });
  } else {
    app.setNotFoundHandler((_req, reply) => {
      return reply.status(404).send({ error: 'Not found' });
    });
  }

  return app;
}
