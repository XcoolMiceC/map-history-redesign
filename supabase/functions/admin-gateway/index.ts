// Supabase Edge Function: admin-gateway
// Handles privileged operations that must NEVER run in the browser:
//   - Constant-time verification of the obfuscated 24-hex admin UI route (/gate/:token)
//   - Staff-only admin entry discovery (/entry)
//   - Controlled resident signup with email_confirm=true & locked role='user' (/register)
//   - Admin-only user management (POST/PUT/DELETE /users, POST /users/:id/revoke-sessions)
//   - Staff-only live dashboard overview (/overview)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ADMIN_PATH_TOKEN = (Deno.env.get('ADMIN_PATH_TOKEN') ?? '').trim();

const ALLOWED_ORIGINS = new Set([
  'https://xcoolmicec.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
]);

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : 'https://xcoolmicec.github.io';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Vary': 'Origin',
  };
}

function jsonResponse(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

// Lightweight in-isolate rate limiter for /gate and /register
const rateHits = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const rec = rateHits.get(key);
  if (!rec || now > rec.resetAt) {
    rateHits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  rec.count += 1;
  return rec.count <= max;
}

const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

interface CallerProfile {
  id: string;
  user_num: number;
  email: string;
  name: string;
  role: 'user' | 'moderator' | 'admin';
  created_at: string;
}

async function authenticateCaller(req: Request): Promise<CallerProfile | null> {
  const authHeader = req.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) return null;
  const jwt = match[1];

  // Verify the JWT directly against Supabase Auth (supports ES256 & HS256 signing keys
  // and validates session revocation on the server).
  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${jwt}`,
      Accept: 'application/json',
    },
  });
  if (!userRes.ok) return null;
  const authUser = (await userRes.json().catch(() => null)) as { id?: string } | null;
  if (!authUser?.id) return null;

  const { data: profile, error } = await adminClient
    .from('profiles')
    .select('id, user_num, email, name, role, created_at')
    .eq('id', authUser.id)
    .single();

  if (error || !profile) return null;
  return profile as CallerProfile;
}

async function findProfileByIdOrNum(idParam: string): Promise<CallerProfile | null> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idParam);
  const query = adminClient.from('profiles').select('id, user_num, email, name, role, created_at');
  const { data } = isUuid
    ? await query.eq('id', idParam).single()
    : await query.eq('user_num', Number(idParam)).single();
  return (data as CallerProfile | null) ?? null;
}

function formatUserRow(p: CallerProfile) {
  return {
    id: p.user_num,
    uid: p.id,
    email: p.email,
    name: p.name,
    role: p.role,
    created_at: p.created_at,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }

  const url = new URL(req.url);
  // Strip /functions/v1/admin-gateway or /admin-gateway prefix
  const relPath =
    url.pathname.replace(/^\/(?:functions\/v1\/)?admin-gateway/i, '').replace(/\/+$/, '') || '/';
  const segments = relPath.split('/').filter(Boolean);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';

  try {
    // 1. GET /gate/:token — verify 24-hex obfuscated admin route token
    if (req.method === 'GET' && segments[0] === 'gate' && segments[1]) {
      if (!checkRateLimit(`gate:${ip}`, 30, 10 * 60_000)) {
        return jsonResponse(req, { error: 'Not found' }, 404);
      }
      if (!ADMIN_PATH_TOKEN || !constantTimeEqual(segments[1].toLowerCase(), ADMIN_PATH_TOKEN.toLowerCase())) {
        return jsonResponse(req, { error: 'Not found' }, 404);
      }
      return jsonResponse(req, { ok: true, path: `/${ADMIN_PATH_TOKEN}` });
    }

    // 2. POST /register — safe resident registration (always role='user', email_confirm=true)
    if (req.method === 'POST' && segments[0] === 'register') {
      if (!checkRateLimit(`reg:${ip}`, 10, 15 * 60_000)) {
        return jsonResponse(req, { error: 'Слишком много попыток регистрации. Попробуйте позже.' }, 429);
      }
      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      const name = String(body.name ?? '').trim();
      const email = String(body.email ?? '').trim().toLowerCase();
      const password = String(body.password ?? '');

      if (!name || name.length > 100) {
        return jsonResponse(req, { error: 'Укажите корректное имя' }, 400);
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return jsonResponse(req, { error: 'Укажите корректный email' }, 400);
      }
      if (password.length < 6 || password.length > 128) {
        return jsonResponse(req, { error: 'Пароль должен содержать минимум 6 символов' }, 400);
      }

      const { data: created, error } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name },
        app_metadata: { role: 'user' },
      });

      if (error || !created?.user) {
        const msg = error?.message?.toLowerCase().includes('already')
          ? 'Пользователь с таким email уже зарегистрирован'
          : error?.message || 'Не удалось создать аккаунт';
        return jsonResponse(req, { error: msg }, 400);
      }

      return jsonResponse(req, { success: true, uid: created.user.id }, 201);
    }

    // All routes below require an authenticated staff or admin JWT
    const caller = await authenticateCaller(req);
    if (!caller) {
      return jsonResponse(req, { error: 'Требуется авторизация' }, 401);
    }
    const isStaff = caller.role === 'admin' || caller.role === 'moderator';
    const isAdmin = caller.role === 'admin';

    // 3. GET /entry — return obfuscated admin path to authenticated staff only
    if (req.method === 'GET' && segments[0] === 'entry') {
      if (!isStaff || !ADMIN_PATH_TOKEN) {
        return jsonResponse(req, { error: 'Недостаточно прав' }, 403);
      }
      return jsonResponse(req, { path: `/${ADMIN_PATH_TOKEN}` });
    }

    // 4. GET /overview — live admin dashboard stats & recent changes
    if (req.method === 'GET' && segments[0] === 'overview') {
      if (!isStaff) {
        return jsonResponse(req, { error: 'Недостаточно прав' }, 403);
      }

      const [pendingRes, approvedPlacesRes, publishedEventsRes, publishedRoutesRes, recentEventsRes, recentPlacesRes, recentRoutesRes] =
        await Promise.all([
          adminClient.from('user_places').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
          adminClient.from('user_places').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
          adminClient.from('afisha_events').select('id', { count: 'exact', head: true }).eq('status', 'published'),
          adminClient.from('cultural_routes').select('id', { count: 'exact', head: true }).eq('status', 'published'),
          adminClient.from('afisha_events').select('id, title, created_at, updated_at').order('updated_at', { ascending: false }).limit(6),
          adminClient.from('user_places').select('id, title, created_at, updated_at').order('updated_at', { ascending: false }).limit(6),
          adminClient.from('cultural_routes').select('id, title, created_at, updated_at').order('updated_at', { ascending: false }).limit(6),
        ]);

      const changes: Array<{
        resource: 'users' | 'places' | 'afisha' | 'routes';
        id: string | number;
        title: string;
        createdAt: string;
        updatedAt: string;
      }> = [
        ...(recentEventsRes.data ?? []).map((e) => ({
          resource: 'afisha' as const,
          id: e.id,
          title: e.title,
          createdAt: e.created_at,
          updatedAt: e.updated_at,
        })),
        ...(recentPlacesRes.data ?? []).map((p) => ({
          resource: 'places' as const,
          id: `user-${p.id}`,
          title: p.title,
          createdAt: p.created_at,
          updatedAt: p.updated_at,
        })),
        ...(recentRoutesRes.data ?? []).map((r) => ({
          resource: 'routes' as const,
          id: r.id,
          title: r.title,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        })),
      ];

      let accounts: { sessions: number; yesterday: number; userCount: number; newUsers: number } | undefined;
      if (isAdmin) {
        const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
        const [usersCountRes, newUsersRes, recentUsersRes, authListRes] = await Promise.all([
          adminClient.from('profiles').select('id', { count: 'exact', head: true }),
          adminClient.from('profiles').select('id', { count: 'exact', head: true }).gte('created_at', sevenDaysAgo),
          adminClient.from('profiles').select('user_num, name, created_at').order('created_at', { ascending: false }).limit(5),
          adminClient.auth.admin.listUsers({ page: 1, perPage: 200 }),
        ]);

        const now = Date.now();
        const dayMs = 86_400_000;
        const authUsers = authListRes.data?.users ?? [];
        const todayLogins = authUsers.filter(
          (u) => u.last_sign_in_at && now - new Date(u.last_sign_in_at).getTime() < dayMs,
        ).length;
        const yesterdayLogins = authUsers.filter((u) => {
          if (!u.last_sign_in_at) return false;
          const age = now - new Date(u.last_sign_in_at).getTime();
          return age >= dayMs && age < dayMs * 2;
        }).length;

        accounts = {
          sessions: todayLogins,
          yesterday: yesterdayLogins,
          userCount: usersCountRes.count ?? 0,
          newUsers: newUsersRes.count ?? 0,
        };

        for (const u of recentUsersRes.data ?? []) {
          changes.push({
            resource: 'users',
            id: u.user_num,
            title: u.name,
            createdAt: u.created_at,
            updatedAt: u.created_at,
          });
        }
      }

      changes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

      return jsonResponse(req, {
        accounts,
        pending: pendingRes.count ?? 0,
        eventCount: publishedEventsRes.count ?? 0,
        placeCount: approvedPlacesRes.count ?? 0,
        routeCount: publishedRoutesRes.count ?? 0,
        changes: changes.slice(0, 8),
      });
    }

    // 5. /users* — admin-only real user CRUD & session revocation
    if (segments[0] === 'users') {
      if (!isAdmin) {
        return jsonResponse(req, { error: 'Доступно только администратору' }, 403);
      }

      // POST /users — create user
      if (req.method === 'POST' && !segments[1]) {
        const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
        const name = String(body.name ?? '').trim();
        const email = String(body.email ?? '').trim().toLowerCase();
        const password = String(body.password ?? '');
        const role = ['user', 'moderator', 'admin'].includes(String(body.role))
          ? (String(body.role) as 'user' | 'moderator' | 'admin')
          : 'user';

        if (!name || !email || password.length < 6) {
          return jsonResponse(req, { error: 'Укажите имя, email и пароль (минимум 6 символов)' }, 400);
        }

        const { data: created, error } = await adminClient.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { name },
          app_metadata: { role },
        });
        if (error || !created?.user) {
          return jsonResponse(req, { error: error?.message || 'Не удалось создать пользователя' }, 400);
        }

        // Ensure role & name are synced in public.profiles immediately
        await adminClient
          .from('profiles')
          .update({ name, role })
          .eq('id', created.user.id);

        const profile = await findProfileByIdOrNum(created.user.id);
        return jsonResponse(req, { success: true, data: profile ? formatUserRow(profile) : { id: 0, email, name, role } }, 201);
      }

      // POST /users/:id/revoke-sessions
      if (req.method === 'POST' && segments[1] && segments[2] === 'revoke-sessions') {
        const target = await findProfileByIdOrNum(segments[1]);
        if (!target) return jsonResponse(req, { error: 'Пользователь не найден' }, 404);
        const { error } = await adminClient.auth.admin.signOut(target.id, 'global');
        if (error) {
          return jsonResponse(req, { error: error.message }, 500);
        }
        return jsonResponse(req, { success: true, revoked: 1 });
      }

      // PUT /users/:id — update user profile & role
      if (req.method === 'PUT' && segments[1]) {
        const target = await findProfileByIdOrNum(segments[1]);
        if (!target) return jsonResponse(req, { error: 'Пользователь не найден' }, 404);

        const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
        const nextName = body.name !== undefined ? String(body.name).trim() : target.name;
        const nextEmail = body.email !== undefined ? String(body.email).trim().toLowerCase() : target.email;
        const nextRole =
          body.role && ['user', 'moderator', 'admin'].includes(String(body.role))
            ? (String(body.role) as 'user' | 'moderator' | 'admin')
            : target.role;

        if (target.id === caller.id && nextRole !== 'admin') {
          return jsonResponse(req, { error: 'Нельзя снять права администратора с самого себя' }, 400);
        }

        const { error: authErr } = await adminClient.auth.admin.updateUserById(target.id, {
          email: nextEmail,
          user_metadata: { name: nextName },
          app_metadata: { role: nextRole },
        });
        if (authErr) return jsonResponse(req, { error: authErr.message }, 400);

        const { data: updated, error: profErr } = await adminClient
          .from('profiles')
          .update({ name: nextName, email: nextEmail, role: nextRole })
          .eq('id', target.id)
          .select('id, user_num, email, name, role, created_at')
          .single();

        if (profErr || !updated) {
          return jsonResponse(req, { error: profErr?.message || 'Ошибка обновления' }, 500);
        }
        return jsonResponse(req, { success: true, data: formatUserRow(updated as CallerProfile) });
      }

      // DELETE /users/:id
      if (req.method === 'DELETE' && segments[1]) {
        const target = await findProfileByIdOrNum(segments[1]);
        if (!target) return jsonResponse(req, { error: 'Пользователь не найден' }, 404);
        if (target.id === caller.id) {
          return jsonResponse(req, { error: 'Нельзя удалить собственный аккаунт' }, 400);
        }
        const { error } = await adminClient.auth.admin.deleteUser(target.id);
        if (error) return jsonResponse(req, { error: error.message }, 500);
        return jsonResponse(req, { success: true });
      }
    }

    return jsonResponse(req, { error: 'Not found' }, 404);
  } catch (err) {
    console.error('admin-gateway error:', err);
    return jsonResponse(req, { error: 'Внутренняя ошибка сервера' }, 500);
  }
});
