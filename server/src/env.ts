import { z } from 'zod';

// Fails fast on startup rather than silently falling back to an insecure
// default (the old auth.js had `JWT_SECRET || 'hardcoded-secret'`, which we
// are deliberately not carrying over).
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be set to a long random value'),
  // Phase 3 (hidden /admin path) reads this; optional for now so auth/places
  // work without it during the migration.
  ADMIN_PATH_SECRET: z.string().min(16).optional(),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid environment configuration:');
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
  }
  return parsed.data;
}
