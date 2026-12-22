import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { PrismaClient } from '@prisma/client';
import type { Env } from '../env.js';
import type { AdminPath } from './adminPath.js';

const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

function generateReadablePassword(): string {
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i += 1) {
    raw += PASSWORD_ALPHABET[bytes[i]! % PASSWORD_ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export interface BootstrapAdminResult {
  email: string;
  name: string;
  /** Plaintext password when newly created or rotated on startup; null when keeping existing prod password */
  password: string | null;
  status: 'created' | 'updated' | 'existing';
}

/**
 * Ensures an administrator profile exists on server startup.
 *
 * - First boot (or no admin with ADMIN_EMAIL yet): creates the admin account with
 *   ADMIN_PASSWORD (from .env) or a fresh cryptographically random password.
 * - Subsequent boots:
 *   - If ADMIN_PASSWORD is set in .env (or ADMIN_RESET_PASSWORD=true) -> keeps
 *     the password synced so printed credentials always work.
 *   - In development without ADMIN_PASSWORD -> generates a fresh session password
 *     for the bootstrap account on each launch and prints it in the terminal.
 *   - In production without ADMIN_PASSWORD / ADMIN_RESET_PASSWORD -> preserves
 *     the existing password hash without overwriting it.
 */
export async function ensureBootstrapAdmin(
  prisma: PrismaClient,
  env: Env,
): Promise<BootstrapAdminResult> {
  const email = env.ADMIN_EMAIL.toLowerCase();
  const name = env.ADMIN_NAME;

  const existingByEmail = await prisma.user.findUnique({ where: { email } });

  if (!existingByEmail) {
    const plainPassword = env.ADMIN_PASSWORD ?? generateReadablePassword();
    const passwordHash = await bcrypt.hash(plainPassword, 10);
    await prisma.user.create({
      data: {
        email,
        name,
        password: passwordHash,
        role: 'admin',
      },
    });
    return { email, name, password: plainPassword, status: 'created' };
  }

  // Account exists — make sure it has admin role
  const needsRoleFix = existingByEmail.role !== 'admin';

  if (env.ADMIN_PASSWORD) {
    const matches = await bcrypt.compare(env.ADMIN_PASSWORD, existingByEmail.password);
    if (!matches || needsRoleFix) {
      const passwordHash = matches ? existingByEmail.password : await bcrypt.hash(env.ADMIN_PASSWORD, 10);
      await prisma.user.update({
        where: { id: existingByEmail.id },
        data: { role: 'admin', password: passwordHash },
      });
      return {
        email,
        name: existingByEmail.name,
        password: env.ADMIN_PASSWORD,
        status: 'updated',
      };
    }
    return {
      email,
      name: existingByEmail.name,
      password: env.ADMIN_PASSWORD,
      status: 'existing',
    };
  }

  if (env.NODE_ENV === 'development' || env.ADMIN_RESET_PASSWORD) {
    const plainPassword = generateReadablePassword();
    const passwordHash = await bcrypt.hash(plainPassword, 10);
    await prisma.user.update({
      where: { id: existingByEmail.id },
      data: { role: 'admin', password: passwordHash },
    });
    return {
      email,
      name: existingByEmail.name,
      password: plainPassword,
      status: 'updated',
    };
  }

  if (needsRoleFix) {
    await prisma.user.update({
      where: { id: existingByEmail.id },
      data: { role: 'admin' },
    });
  }

  return {
    email,
    name: existingByEmail.name,
    password: null,
    status: 'existing',
  };
}

export function printAdminStartupBanner(opts: {
  env: Env;
  adminPath: AdminPath;
  adminAccount: BootstrapAdminResult;
  hasClientDist: boolean;
}) {
  const { env, adminPath, adminAccount, hasClientDist } = opts;
  const serverBase = `http://localhost:${env.PORT}`;
  const devBase = env.DEV_CLIENT_URL.replace(/\/+$/, '');

  const lines: string[] = [
    '',
    '====================================================================',
    '  🔐 АДМИН-ПАНЕЛЬ (ОБФУСЦИРОВАННЫЙ ДОСТУП)',
    '====================================================================',
  ];

  if (env.NODE_ENV === 'development') {
    lines.push(`  Ссылка (Vite dev):   ${devBase}${adminPath.path}`);
  }
  if (hasClientDist || env.NODE_ENV !== 'development') {
    lines.push(`  Ссылка (Server):     ${serverBase}${adminPath.path}`);
  }
  lines.push(`  API-префикс админки: ${adminPath.apiPrefix}`);
  lines.push(
    adminPath.ephemeral
      ? '  Режим пути:          случайный на этот запуск (задайте ADMIN_PATH_SECRET для постоянного)'
      : '  Режим пути:          постоянный (из ADMIN_PATH_SECRET)',
  );
  lines.push('--------------------------------------------------------------------');
  lines.push(`  Профиль админа:      ${adminAccount.name} (${adminAccount.status === 'created' ? 'создан при запуске' : 'готов к входу'})`);
  lines.push(`  Логин (Email):       ${adminAccount.email}`);
  lines.push(
    adminAccount.password
      ? `  Пароль:              ${adminAccount.password}`
      : '  Пароль:              (сохранён ранее; для сброса задайте ADMIN_RESET_PASSWORD=true)',
  );
  lines.push('====================================================================');
  lines.push('');

  console.log(lines.join('\n'));
}
