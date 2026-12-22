import { loadEnv } from './env.js';
import { buildApp } from './app.js';
import { ensureBootstrapAdmin, printAdminStartupBanner } from './security/bootstrapAdmin.js';

const env = loadEnv();

const app = await buildApp(env);

try {
  const adminAccount = await ensureBootstrapAdmin(app.prisma, env);

  await app.listen({ port: env.PORT, host: '0.0.0.0' });
  app.log.info(`🏛️  Cultural Chelyabinsk API running at http://localhost:${env.PORT}`);

  printAdminStartupBanner({
    env,
    adminPath: app.adminPath,
    adminAccount,
    hasClientDist: app.hasClientDist,
  });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
