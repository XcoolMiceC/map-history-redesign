// Real production Supabase adapter (PostgreSQL + RLS + Supabase Auth + Storage + admin-gateway Edge Function).
// Active whenever VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured.
// Zero service_role or admin secrets ever touch the browser.

import type { FavoriteRow, Place, Role, Route, User } from '../types';
import type {
  ActiveSessionRow,
  AdminStats,
  AfishaEventDto,
  ApiResult,
  AuthResponse,
  AuthSessionInfo,
  CulturalRouteDto,
  PlacePayload,
} from '../api';
import { edgeGatewayUrl, SUPABASE_ANON_KEY, supabase } from './supabaseClient';

const BASE = import.meta.env.BASE_URL || '/';

function assetUrl(relative: string): string {
  return `${BASE}${relative.replace(/^\//, '')}`;
}

function resolveMediaUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  if (BASE !== '/' && raw.startsWith(BASE)) return raw;
  if (raw.startsWith('/images/')) return assetUrl(raw);
  return raw;
}

const SYSTEM_ALIAS_BY_TITLE: Record<string, { id: string; period?: string }> = {
  'Челябинский государственный Молодёжный театр': { id: 'theatre', period: '1903–1980' },
  'Культурный кластер «Кировка»': { id: 'kirovka', period: '1930–1990' },
  'Набережная реки Миасс': { id: 'miass', period: '1940–1985' },
  'Детская библиотека №17': { id: 'library', period: '1950–1990' },
};

const SYSTEM_PLACES: Place[] = [
  {
    id: 'theatre',
    type: 'system',
    category: 'theatre',
    title: 'Челябинский государственный Молодёжный театр',
    shortTitle: 'Молодёжный театр',
    address: 'ул. Кирова, 116',
    coords: [55.1644, 61.4026],
    images: {
      today: assetUrl('images/theatre-today.webp'),
      history: assetUrl('images/theatre-history.webp'),
    },
    today: {
      badge: 'Сегодня · 2027',
      desc: 'Ведущий театр для детей, подростков и семей в самом центре Кировки: современная сцена, классические и экспериментальные постановки, театральные лаборатории и открытые встречи со зрителями.',
    },
    history: {
      badge: '1903–1980 · Архив',
      desc: 'Народный дом открылся в ноябре 1903 года. Здесь размещался самый крупный в городе театрально-концертный зал, библиотека-читальня и первый детский сад.',
      period: '1903–1980',
    },
  },
  {
    id: 'kirovka',
    type: 'system',
    category: 'family',
    title: 'Культурный кластер «Кировка»',
    shortTitle: 'Кластер «Кировка»',
    address: 'ул. Кирова, 94',
    coords: [55.1618, 61.4011],
    today: {
      badge: 'Сегодня · 2027',
      desc: 'Главная пешеходная улица Челябинска и открытое городское пространство с купеческими особняками, бронзовыми скульптурами, кофейнями, уличными музыкантами и вечерней иллюминацией.',
    },
    history: {
      badge: '1930–1990 · Архив',
      desc: 'В прошлом — главная торговая магистраль Уфимская с купеческими домами, типографиями и первыми городскими фотоателье середины XX века.',
      period: '1930–1990',
    },
  },
  {
    id: 'miass',
    type: 'system',
    category: 'walk',
    title: 'Набережная реки Миасс',
    shortTitle: 'Набережная Миасса',
    address: 'ул. Труда, 153',
    coords: [55.1691, 61.4048],
    today: {
      badge: 'Сегодня · 2027',
      desc: 'Обновлённая прогулочная набережная в центре Челябинска с амфитеатром у воды, смотровыми площадками, светомузыкальным фонтаном, велодорожками и видом на историческое Заречье.',
    },
    history: {
      badge: '1940–1985 · Архив',
      desc: 'Рядом с Хлебной площадью располагались деревянные пристани, торговые ряды и первые каменные мосты, связывавшие центр с Заречьем.',
      period: '1940–1985',
    },
  },
  {
    id: 'library',
    type: 'system',
    category: 'family',
    title: 'Детская библиотека №17',
    shortTitle: 'Библиотека №17',
    address: 'ул. Свободы, 88',
    coords: [55.1629, 61.4112],
    today: {
      badge: 'Сегодня · 2027',
      desc: 'Уютное семейное читательское пространство с обновлённым фондом, детскими клубами, настольными играми серии «Удивительный Челябинск» и творческими мастерскими для ребят от 0+.',
    },
    history: {
      badge: '1950–1990 · Архив',
      desc: 'Открыта в послевоенные годы как районный читальный зал и кружок юных краеведов, где школьники собирали первые фотоальбомы города.',
      period: '1950–1990',
    },
  },
];

const AFISHA_CATEGORY_NAMES: Record<string, string> = {
  theatre: 'Театр',
  music: 'Музыка',
  exhibitions: 'Выставки',
  festivals: 'Фестивали',
  workshops: 'Мастер-классы',
  tours: 'Экскурсии',
  other: 'Другое',
};

function requireClient() {
  if (!supabase) throw new Error('Supabase client is not configured');
  return supabase;
}

interface ProfileRow {
  id: string;
  user_num: number;
  email: string;
  name: string;
  role: Role;
  created_at: string;
}

interface PlaceRow {
  id: number;
  user_id: string;
  title: string;
  short_title: string;
  address: string;
  lat: number;
  lon: number;
  category: string;
  description_today: string;
  description_history: string;
  image_today: string | null;
  image_history: string | null;
  status: 'pending' | 'approved' | 'rejected';
  reject_reason: string | null;
  moderated_at: string | null;
  created_at: string;
  updated_at: string;
  profiles?: { name?: string; email?: string; user_num?: number } | null;
}

interface AfishaRow {
  id: number;
  title: string;
  description: string;
  venue: string;
  place_id: string | null;
  category: string;
  price: string;
  image: string | null;
  starts_at: string;
  status: 'draft' | 'published';
  created_at: string;
  updated_at: string;
}

interface RouteStopRow {
  id: number;
  route_id: number;
  num: number;
  title: string;
  desc_text: string;
  place_id: string | null;
  lat: number | null;
  lon: number | null;
}

interface RouteRow {
  id: number;
  slug: string;
  title: string;
  audience: string;
  description: string;
  duration: string;
  budget: string;
  status: 'draft' | 'published';
  created_at: string;
  updated_at: string;
  route_stops?: RouteStopRow[];
}

function toPublicUser(p: ProfileRow): User {
  return {
    id: p.user_num,
    email: p.email,
    name: p.name,
    role: p.role,
    created_at: p.created_at,
  };
}

function formatPlace(
  row: PlaceRow,
  ownUserNum?: number,
  usePublicAlias = false,
): Place & Record<string, unknown> {
  const author = row.profiles;
  const imgToday = resolveMediaUrl(row.image_today);
  const imgHistory = resolveMediaUrl(row.image_history);
  const alias = usePublicAlias ? SYSTEM_ALIAS_BY_TITLE[row.title] : undefined;
  return {
    id: alias ? alias.id : `user-${row.id}`,
    dbId: row.id,
    type: 'user',
    userId: author?.user_num ?? ownUserNum,
    userUid: row.user_id,
    authorName: author?.name || '',
    authorEmail: author?.email || '',
    category: row.category,
    title: row.title,
    shortTitle: row.short_title,
    address: row.address,
    coords: [row.lat, row.lon],
    lat: row.lat,
    lon: row.lon,
    status: row.status,
    rejectReason: row.reject_reason,
    images: {
      today: imgToday,
      history: imgHistory,
    },
    imageToday: imgToday,
    imageHistory: imgHistory,
    descriptionToday: row.description_today || '',
    descriptionHistory: row.description_history || '',
    today: {
      badge: 'Сегодня · 2027',
      desc: row.description_today || '',
    },
    history: {
      badge: alias?.period ? `${alias.period} · Архив` : 'Что было раньше · Архив',
      desc: row.description_history || '',
      period: alias?.period,
    },
    createdAt: row.created_at,
    created_at: row.created_at,
    updatedAt: row.updated_at,
    moderatedAt: row.moderated_at,
  };
}

function formatAfisha(row: AfishaRow): AfishaEventDto & { updatedAt: string } {
  return {
    id: `evt-${row.id}`,
    dbId: row.id,
    title: row.title,
    description: row.description || '',
    venue: row.venue || '',
    placeId: row.place_id,
    category: row.category || 'other',
    categoryName: AFISHA_CATEGORY_NAMES[row.category] || row.category,
    price: row.price || '',
    image: resolveMediaUrl(row.image),
    date: row.starts_at,
    startsAt: row.starts_at,
    status: row.status,
    updatedAt: row.updated_at,
  };
}

function formatRoute(row: RouteRow): CulturalRouteDto & { updatedAt: string } {
  const stops = [...(row.route_stops ?? [])].sort((a, b) => a.num - b.num);
  return {
    id: row.slug,
    dbId: row.id,
    slug: row.slug,
    title: row.title,
    audience: row.audience || '',
    description: row.description || '',
    duration: row.duration || '',
    budget: row.budget || '',
    status: row.status,
    updatedAt: row.updated_at,
    stops: stops.map((s) => ({
      num: s.num,
      title: s.title,
      desc: s.desc_text || '',
      placeId: s.place_id,
      coords: s.lat != null && s.lon != null ? [s.lat, s.lon] : null,
    })),
  };
}

function parseNumericId(raw: string | number): number {
  const cleaned = String(raw).replace(/^(user-|evt-)/, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

function makeSlug(title: string): string {
  const suffix = Math.random().toString(36).slice(2, 8);
  const latin = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return latin ? `${latin}-${suffix}` : `route-${suffix}`;
}

async function getAccessToken(): Promise<string | null> {
  const sb = requireClient();
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

async function getCurrentProfile(): Promise<ProfileRow | null> {
  const sb = requireClient();
  const { data: sessionData } = await sb.auth.getSession();
  const uid = sessionData.session?.user?.id;
  if (!uid) return null;

  const { data, error } = await sb
    .from('profiles')
    .select('id, user_num, email, name, role, created_at')
    .eq('id', uid)
    .single();

  if (error || !data) return null;
  return data as ProfileRow;
}

export async function callAdminGateway(
  subpath: string,
  options: { method?: string; body?: unknown; requireAuth?: boolean } = {},
): Promise<{ ok: boolean; status: number; json: Record<string, unknown> }> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.requireAuth !== false) {
    const token = await getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(edgeGatewayUrl(subpath), {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { error: text };
  }
  return { ok: res.ok, status: res.status, json };
}

function makeError(status: number, message: string): never {
  const err = new Error(message) as Error & { status: number; body: { error: string } };
  err.status = status;
  err.body = { error: message };
  throw err;
}

function okResp(json: unknown, status = 200) {
  return {
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    body: JSON.stringify(json),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    json: json as any,
  };
}

// ---------------------------------------------------------------------------
// Public & Auth API implementation backed by Supabase
// ---------------------------------------------------------------------------

export const supabaseApi = {
  auth: {
    async login(email: string, password: string): Promise<ApiResult<AuthResponse>> {
      const sb = requireClient();
      const { error } = await sb.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) {
        const msg =
          error.message.toLowerCase().includes('invalid')
            ? 'Неверный email или пароль'
            : error.message;
        return {
          ok: false,
          status: 401,
          data: { success: false, error: msg } as AuthResponse,
        };
      }
      const profile = await getCurrentProfile();
      if (!profile) {
        return {
          ok: false,
          status: 500,
          data: { success: false, error: 'Профиль пользователя не найден' } as AuthResponse,
        };
      }
      return {
        ok: true,
        status: 200,
        data: { success: true, user: toPublicUser(profile) },
      };
    },

    async register(name: string, email: string, password: string): Promise<ApiResult<AuthResponse>> {
      const regRes = await callAdminGateway('/register', {
        method: 'POST',
        requireAuth: false,
        body: { name, email, password },
      });
      if (!regRes.ok) {
        return {
          ok: false,
          status: regRes.status,
          data: {
            success: false,
            error: String(regRes.json.error || 'Не удалось создать аккаунт'),
          } as AuthResponse,
        };
      }
      return supabaseApi.auth.login(email, password);
    },

    async logout(): Promise<ApiResult<{ success: boolean }>> {
      const sb = requireClient();
      await sb.auth.signOut();
      return { ok: true, status: 200, data: { success: true } };
    },

    async logoutAll(): Promise<ApiResult<{ success: boolean }>> {
      const sb = requireClient();
      await sb.auth.signOut({ scope: 'global' });
      return { ok: true, status: 200, data: { success: true } };
    },

    async me(): Promise<ApiResult<{ user: User; session?: AuthSessionInfo }>> {
      const sb = requireClient();
      const { data: sessionData } = await sb.auth.getSession();
      if (!sessionData.session) {
        return { ok: false, status: 401, data: {} as { user: User; session?: AuthSessionInfo } };
      }
      const { data: userCheck, error: userErr } = await sb.auth.getUser();
      if (userErr || !userCheck.user) {
        await sb.auth.signOut();
        return { ok: false, status: 401, data: {} as { user: User; session?: AuthSessionInfo } };
      }
      const profile = await getCurrentProfile();
      if (!profile) {
        return { ok: false, status: 401, data: {} as { user: User; session?: AuthSessionInfo } };
      }
      return {
        ok: true,
        status: 200,
        data: {
          user: toPublicUser(profile),
          session: {
            authType: 'supabase-jwt',
            activeSessions: 1,
            accessExpiresAt: sessionData.session.expires_at
              ? new Date(sessionData.session.expires_at * 1000).toISOString()
              : null,
            accessTtlSeconds: 3600,
          },
        },
      };
    },

    async sessions(): Promise<ApiResult<{ sessions: ActiveSessionRow[] }>> {
      return { ok: true, status: 200, data: { sessions: [] } };
    },
  },

  admin: {
    async stats(): Promise<ApiResult<AdminStats>> {
      const res = await callAdminGateway('/overview');
      if (!res.ok) return { ok: false, status: res.status, data: {} as AdminStats };
      const ov = res.json as {
        pending?: number;
        placeCount?: number;
        accounts?: { userCount?: number; sessions?: number };
      };
      return {
        ok: true,
        status: 200,
        data: {
          places: {
            total: (ov.placeCount ?? 0) + (ov.pending ?? 0),
            pending: ov.pending ?? 0,
            approved: ov.placeCount ?? 0,
            rejected: 0,
            publicCount: SYSTEM_PLACES.length + (ov.placeCount ?? 0),
            systemCount: SYSTEM_PLACES.length,
          },
          users: { total: ov.accounts?.userCount ?? 0, admins: 1, moderators: 0 },
          sessions: { activeTotal: ov.accounts?.sessions ?? 0, myActive: 1 },
          recentPending: [],
        },
      };
    },

    async revokeUserSessions(userId: number | string): Promise<ApiResult<{ success: boolean; revoked: number }>> {
      const res = await callAdminGateway(`/users/${encodeURIComponent(String(userId))}/revoke-sessions`, {
        method: 'POST',
      });
      return {
        ok: res.ok,
        status: res.status,
        data: { success: Boolean(res.json.success), revoked: Number(res.json.revoked ?? 0) },
      };
    },
  },

  places: {
    async getAll(category: string | null, search: string | null): Promise<ApiResult<Place[]>> {
      const sb = requireClient();
      const [me, placesRes] = await Promise.all([
        getCurrentProfile(),
        sb.from('user_places').select('*').order('created_at', { ascending: false }),
      ]);

      const dbPlaces =
        placesRes.error || !placesRes.data
          ? []
          : (placesRes.data as PlaceRow[])
              // Hide other users' pending/rejected places from the public map even when logged in as staff
              .filter((r) => r.status === 'approved' || (me && r.user_id === me.id))
              .map((r) => formatPlace(r, me && r.user_id === me.id ? me.user_num : undefined, true));

      const presentIds = new Set(dbPlaces.map((p) => p.id));
      const fallbackSystem = SYSTEM_PLACES.filter((p) => !presentIds.has(p.id));
      let result: Place[] = [...fallbackSystem, ...dbPlaces];
      if (category && category !== 'all') {
        result = result.filter((p) => p.category === category);
      }
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        result = result.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.shortTitle.toLowerCase().includes(q) ||
            p.address.toLowerCase().includes(q) ||
            (p.today?.desc || '').toLowerCase().includes(q) ||
            (p.history?.desc || '').toLowerCase().includes(q),
        );
      }
      return { ok: true, status: 200, data: result };
    },

    async getById(id: string): Promise<ApiResult<Place>> {
      const sb = requireClient();
      const aliasTitle = Object.entries(SYSTEM_ALIAS_BY_TITLE).find(([, v]) => v.id === id)?.[0];
      if (aliasTitle) {
        const { data } = await sb.from('user_places').select('*').eq('title', aliasTitle).limit(1).maybeSingle();
        if (data) return { ok: true, status: 200, data: formatPlace(data as PlaceRow, undefined, true) };
        const sys = SYSTEM_PLACES.find((p) => p.id === id);
        return { ok: !!sys, status: sys ? 200 : 404, data: (sys ?? {}) as Place };
      }
      const numId = parseNumericId(id);
      if (Number.isNaN(numId)) return { ok: false, status: 404, data: {} as Place };
      const { data, error } = await sb.from('user_places').select('*').eq('id', numId).single();
      if (error || !data) return { ok: false, status: 404, data: {} as Place };
      return { ok: true, status: 200, data: formatPlace(data as PlaceRow, undefined, true) };
    },

    async getMy(): Promise<ApiResult<Place[]>> {
      const profile = await getCurrentProfile();
      if (!profile) return { ok: true, status: 200, data: [] };
      const sb = requireClient();
      const { data, error } = await sb
        .from('user_places')
        .select('*')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false });
      if (error || !data) return { ok: true, status: 200, data: [] };
      return { ok: true, status: 200, data: (data as PlaceRow[]).map((r) => formatPlace(r, profile.user_num)) };
    },

    async create(placeData: PlacePayload): Promise<ApiResult<{ success: boolean; place: Place }>> {
      const profile = await getCurrentProfile();
      if (!profile) return { ok: false, status: 401, data: { success: false, place: {} as Place } };
      const isStaff = profile.role === 'admin' || profile.role === 'moderator';
      const sb = requireClient();
      const { data, error } = await sb
        .from('user_places')
        .insert({
          user_id: profile.id,
          title: placeData.title.trim(),
          short_title: (placeData.shortTitle || placeData.title).trim(),
          address: placeData.address.trim(),
          lat: Number(placeData.lat),
          lon: Number(placeData.lon),
          category: placeData.category || 'other',
          description_today: placeData.descriptionToday || '',
          description_history: placeData.descriptionHistory || '',
          image_today: placeData.imageToday ?? null,
          image_history: placeData.imageHistory ?? null,
          status: isStaff ? 'approved' : 'pending',
          moderated_at: isStaff ? new Date().toISOString() : null,
        })
        .select('*')
        .single();

      if (error || !data) {
        return { ok: false, status: 400, data: { success: false, place: {} as Place } };
      }
      return { ok: true, status: 201, data: { success: true, place: formatPlace(data as PlaceRow) } };
    },

    async update(id: string, placeData: PlacePayload): Promise<ApiResult<{ success: boolean; place: Place }>> {
      const numId = parseNumericId(id);
      const sb = requireClient();
      const patch: Record<string, unknown> = {
        title: placeData.title.trim(),
        short_title: (placeData.shortTitle || placeData.title).trim(),
        address: placeData.address.trim(),
        lat: Number(placeData.lat),
        lon: Number(placeData.lon),
        category: placeData.category || 'other',
        description_today: placeData.descriptionToday ?? '',
        description_history: placeData.descriptionHistory ?? '',
      };
      if (placeData.imageToday !== undefined) patch.image_today = placeData.imageToday;
      if (placeData.imageHistory !== undefined) patch.image_history = placeData.imageHistory;

      const { data, error } = await sb
        .from('user_places')
        .update(patch)
        .eq('id', numId)
        .select('*')
        .single();

      if (error || !data) {
        return { ok: false, status: 400, data: { success: false, place: {} as Place } };
      }
      return { ok: true, status: 200, data: { success: true, place: formatPlace(data as PlaceRow) } };
    },

    async delete(id: string): Promise<ApiResult<{ success: boolean }>> {
      const numId = parseNumericId(id);
      const sb = requireClient();
      const { error } = await sb.from('user_places').delete().eq('id', numId);
      return { ok: !error, status: error ? 400 : 200, data: { success: !error } };
    },
  },

  favorites: {
    async getAll(): Promise<ApiResult<FavoriteRow[]>> {
      const profile = await getCurrentProfile();
      if (!profile) return { ok: true, status: 200, data: [] };
      const sb = requireClient();
      const { data, error } = await sb
        .from('favorites')
        .select('place_id, place_type')
        .eq('user_id', profile.id);
      if (error || !data) return { ok: true, status: 200, data: [] };
      return { ok: true, status: 200, data: data as FavoriteRow[] };
    },

    async add(placeId: string, placeType = 'system'): Promise<ApiResult<{ success: boolean }>> {
      const profile = await getCurrentProfile();
      if (!profile) return { ok: false, status: 401, data: { success: false } };
      const sb = requireClient();
      const { error } = await sb.from('favorites').upsert(
        { user_id: profile.id, place_id: placeId, place_type: placeType },
        { onConflict: 'user_id,place_id,place_type' },
      );
      return { ok: !error, status: error ? 400 : 200, data: { success: !error } };
    },

    async remove(placeId: string): Promise<ApiResult<{ success: boolean }>> {
      const profile = await getCurrentProfile();
      if (!profile) return { ok: false, status: 401, data: { success: false } };
      const sb = requireClient();
      const { error } = await sb
        .from('favorites')
        .delete()
        .eq('user_id', profile.id)
        .eq('place_id', placeId);
      return { ok: !error, status: error ? 400 : 200, data: { success: !error } };
    },
  },

  routes: {
    async getAll(): Promise<ApiResult<Route[]>> {
      const res = await supabaseApi.culturalRoutes.list();
      return {
        ok: res.ok,
        status: res.status,
        data: res.data.map((r) => ({
          id: r.slug,
          title: r.title,
          audience: r.audience,
          duration: r.duration,
          budget: r.budget,
          stops: r.stops.map((s) => ({
            num: s.num,
            title: s.title,
            desc: s.desc,
            placeId: s.placeId ?? '',
          })),
        })),
      };
    },

    async getById(id: string): Promise<ApiResult<Route>> {
      const res = await supabaseApi.routes.getAll();
      const found = res.data.find((r) => r.id === id) ?? res.data[0];
      return { ok: !!found, status: found ? 200 : 404, data: (found ?? {}) as Route };
    },
  },

  async upload(dataUrl: string): Promise<ApiResult<{ success: boolean; url: string }>> {
    const profile = await getCurrentProfile();
    if (!profile) return { ok: false, status: 401, data: { success: false, url: '' } };

    const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/i.exec(dataUrl);
    if (!match) {
      return { ok: false, status: 400, data: { success: false, url: '' } };
    }
    const contentType = match[1].toLowerCase();
    const ext = contentType === 'image/jpeg' ? 'jpg' : contentType.split('/')[1];
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: contentType });

    const sb = requireClient();
    const objectPath = `${profile.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from('uploads').upload(objectPath, blob, {
      contentType,
      upsert: true,
    });
    if (error) {
      return { ok: false, status: 400, data: { success: false, url: '' } };
    }
    const { data: pub } = sb.storage.from('uploads').getPublicUrl(objectPath);
    return { ok: true, status: 200, data: { success: true, url: pub.publicUrl } };
  },

  afisha: {
    async list(): Promise<ApiResult<AfishaEventDto[]>> {
      const sb = requireClient();
      const { data, error } = await sb
        .from('afisha_events')
        .select('*')
        .eq('status', 'published')
        .order('starts_at', { ascending: true });
      if (error || !data) return { ok: false, status: 500, data: [] };
      return { ok: true, status: 200, data: (data as AfishaRow[]).map(formatAfisha) };
    },

    async adminList(): Promise<ApiResult<AfishaEventDto[]>> {
      const sb = requireClient();
      const { data, error } = await sb
        .from('afisha_events')
        .select('*')
        .order('starts_at', { ascending: true });
      if (error || !data) return { ok: false, status: 403, data: [] };
      return { ok: true, status: 200, data: (data as AfishaRow[]).map(formatAfisha) };
    },

    async create(payload: Record<string, unknown>): Promise<ApiResult<{ success: boolean; event: AfishaEventDto; error?: string }>> {
      try {
        const res = await handleSupabaseAdminRequest('/api/afisha', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        return { ok: true, status: 201, data: res.json };
      } catch (err) {
        return {
          ok: false,
          status: (err as { status?: number }).status || 400,
          data: { success: false, event: {} as AfishaEventDto, error: (err as Error).message },
        };
      }
    },

    async update(id: number, payload: Record<string, unknown>): Promise<ApiResult<{ success: boolean; event: AfishaEventDto; error?: string }>> {
      try {
        const res = await handleSupabaseAdminRequest(`/api/afisha/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        return { ok: true, status: 200, data: res.json };
      } catch (err) {
        return {
          ok: false,
          status: (err as { status?: number }).status || 400,
          data: { success: false, event: {} as AfishaEventDto, error: (err as Error).message },
        };
      }
    },

    async remove(id: number): Promise<ApiResult<{ success: boolean; error?: string }>> {
      try {
        await handleSupabaseAdminRequest(`/api/afisha/${id}`, { method: 'DELETE' });
        return { ok: true, status: 200, data: { success: true } };
      } catch (err) {
        return {
          ok: false,
          status: (err as { status?: number }).status || 400,
          data: { success: false, error: (err as Error).message },
        };
      }
    },
  },

  culturalRoutes: {
    async list(): Promise<ApiResult<CulturalRouteDto[]>> {
      const sb = requireClient();
      const { data, error } = await sb
        .from('cultural_routes')
        .select('*, route_stops(*)')
        .eq('status', 'published')
        .order('created_at', { ascending: false });
      if (error || !data) return { ok: false, status: 500, data: [] };
      return { ok: true, status: 200, data: (data as RouteRow[]).map(formatRoute) };
    },

    async getById(id: string): Promise<ApiResult<CulturalRouteDto>> {
      const sb = requireClient();
      const isNum = /^\d+$/.test(id);
      const query = sb.from('cultural_routes').select('*, route_stops(*)');
      const { data, error } = isNum
        ? await query.eq('id', Number(id)).single()
        : await query.eq('slug', id).single();
      if (error || !data) return { ok: false, status: 404, data: {} as CulturalRouteDto };
      return { ok: true, status: 200, data: formatRoute(data as RouteRow) };
    },

    async adminList(): Promise<ApiResult<CulturalRouteDto[]>> {
      const sb = requireClient();
      const { data, error } = await sb
        .from('cultural_routes')
        .select('*, route_stops(*)')
        .order('created_at', { ascending: false });
      if (error || !data) return { ok: false, status: 403, data: [] };
      return { ok: true, status: 200, data: (data as RouteRow[]).map(formatRoute) };
    },

    async create(payload: Record<string, unknown>): Promise<ApiResult<{ success: boolean; route: CulturalRouteDto; error?: string }>> {
      try {
        const res = await handleSupabaseAdminRequest('/api/routes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        return { ok: true, status: 201, data: res.json };
      } catch (err) {
        return {
          ok: false,
          status: (err as { status?: number }).status || 400,
          data: { success: false, route: {} as CulturalRouteDto, error: (err as Error).message },
        };
      }
    },

    async update(id: number, payload: Record<string, unknown>): Promise<ApiResult<{ success: boolean; route: CulturalRouteDto; error?: string }>> {
      try {
        const res = await handleSupabaseAdminRequest(`/api/routes/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        return { ok: true, status: 200, data: res.json };
      } catch (err) {
        return {
          ok: false,
          status: (err as { status?: number }).status || 400,
          data: { success: false, route: {} as CulturalRouteDto, error: (err as Error).message },
        };
      }
    },

    async remove(id: number): Promise<ApiResult<{ success: boolean; error?: string }>> {
      try {
        await handleSupabaseAdminRequest(`/api/routes/${id}`, { method: 'DELETE' });
        return { ok: true, status: 200, data: { success: true } };
      } catch (err) {
        return {
          ok: false,
          status: (err as { status?: number }).status || 400,
          data: { success: false, error: (err as Error).message },
        };
      }
    },
  },
};

// ---------------------------------------------------------------------------
// React-Admin HTTP Adapter backed by Supabase PostgreSQL + admin-gateway
// ---------------------------------------------------------------------------

export async function handleSupabaseAdminRequest(
  rawUrl: string,
  options: { method?: string; body?: string } = {},
) {
  const sb = requireClient();
  const actor = await getCurrentProfile();
  if (!actor || (actor.role !== 'admin' && actor.role !== 'moderator')) {
    makeError(401, 'Требуется вход в панель администратора');
  }

  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? (JSON.parse(options.body) as Record<string, unknown>) : {};

  const parsed = new URL(rawUrl, 'http://supabase.local');
  const params = parsed.searchParams;
  const relPath =
    parsed.pathname.replace(/^\/api(?:\/[a-f0-9]{20})?/i, '').replace(/\/+$/, '') || '/';
  const segments = relPath.split('/').filter(Boolean);
  const resource = segments[0] ?? '';
  const idSeg = segments[1];
  const subAction = segments[2];

  // --- GET /overview ---
  if (resource === 'overview' && method === 'GET') {
    const res = await callAdminGateway('/overview');
    if (!res.ok) makeError(res.status, String(res.json.error || 'Не удалось загрузить сводку'));
    return okResp(res.json);
  }

  // --- GET /search?q=... ---
  if (resource === 'search' && method === 'GET') {
    const q = (params.get('q') || '').trim();
    if (!q) return okResp([]);
    const pat = `%${q.replace(/[%_]/g, '')}%`;

    const [afishaRes, placesRes, routesRes, usersRes] = await Promise.all([
      sb.from('afisha_events').select('id, title').or(`title.ilike.${pat},venue.ilike.${pat}`).limit(5),
      sb.from('user_places').select('id, title').or(`title.ilike.${pat},address.ilike.${pat}`).limit(5),
      sb.from('cultural_routes').select('id, title').or(`title.ilike.${pat},audience.ilike.${pat}`).limit(5),
      actor.role === 'admin'
        ? sb.from('profiles').select('user_num, name, email').or(`name.ilike.${pat},email.ilike.${pat}`).limit(5)
        : Promise.resolve({ data: [] as Array<{ user_num: number; name: string; email: string }> }),
    ]);

    const out: Array<{ resource: 'users' | 'places' | 'afisha' | 'routes'; id: string | number; title: string }> = [
      ...(afishaRes.data ?? []).map((e) => ({ resource: 'afisha' as const, id: e.id, title: e.title })),
      ...(placesRes.data ?? []).map((p) => ({ resource: 'places' as const, id: `user-${p.id}`, title: p.title })),
      ...(routesRes.data ?? []).map((r) => ({ resource: 'routes' as const, id: r.id, title: r.title })),
      ...(usersRes.data ?? []).map((u) => ({
        resource: 'users' as const,
        id: u.user_num,
        title: `${u.name} (${u.email})`,
      })),
    ];
    return okResp(out.slice(0, 12));
  }

  // --- QUEUE ---
  if (resource === 'queue') {
    if (method === 'GET' && !idSeg) {
      const { data, error } = await sb
        .from('user_places')
        .select('*, profiles(name, email, user_num)')
        .eq('status', 'pending')
        .order('created_at', { ascending: true });
      if (error) makeError(400, error.message);
      return okResp((data as PlaceRow[]).map((r) => formatPlace(r)));
    }

    if (idSeg) {
      const numId = parseNumericId(idSeg);
      if (method === 'GET' && !subAction) {
        const { data, error } = await sb
          .from('user_places')
          .select('*, profiles(name, email, user_num)')
          .eq('id', numId)
          .single();
        if (error || !data) makeError(404, 'Метка не найдена');
        return okResp(formatPlace(data as PlaceRow));
      }
      if (method === 'POST' && subAction === 'approve') {
        const { data, error } = await sb
          .from('user_places')
          .update({
            status: 'approved',
            reject_reason: null,
            moderated_at: new Date().toISOString(),
          })
          .eq('id', numId)
          .select('*, profiles(name, email, user_num)')
          .single();
        if (error || !data) makeError(400, error?.message || 'Ошибка одобрения');
        return okResp({ success: true, place: formatPlace(data as PlaceRow) });
      }
      if (method === 'POST' && subAction === 'reject') {
        const { data, error } = await sb
          .from('user_places')
          .update({
            status: 'rejected',
            reject_reason: String(body.reason ?? '').trim() || 'Отклонено модератором',
            moderated_at: new Date().toISOString(),
          })
          .eq('id', numId)
          .select('*, profiles(name, email, user_num)')
          .single();
        if (error || !data) makeError(400, error?.message || 'Ошибка отклонения');
        return okResp({ success: true, place: formatPlace(data as PlaceRow) });
      }
    }
  }

  // --- PLACES ---
  if (resource === 'places') {
    if (method === 'GET' && !idSeg) {
      const { data, error } = await sb
        .from('user_places')
        .select('*, profiles(name, email, user_num)')
        .order('created_at', { ascending: false });
      if (error) makeError(400, error.message);

      let rows = (data as PlaceRow[]).map((r) => formatPlace(r));
      const idsParam = params.get('ids');
      if (idsParam) {
        const idSet = new Set(idsParam.split(',').map((s) => parseNumericId(s)));
        rows = rows.filter((p) => idSet.has(Number(p.dbId)));
        return okResp({ data: rows, total: rows.length });
      }
      const search = (params.get('search') || '').trim().toLowerCase();
      if (search) {
        rows = rows.filter((p) =>
          `${p.title} ${p.shortTitle} ${p.address} ${p.authorName} ${p.authorEmail}`
            .toLowerCase()
            .includes(search),
        );
      }
      const category = params.get('category');
      if (category) rows = rows.filter((p) => p.category === category);
      const status = params.get('status');
      if (status) rows = rows.filter((p) => p.status === status);

      const sortParam = params.get('sort') || 'created_at:DESC';
      const [sField, sOrder] = sortParam.split(':');
      const dir = sOrder?.toUpperCase() === 'ASC' ? 1 : -1;
      rows.sort((a, b) => String(a[sField] ?? '').localeCompare(String(b[sField] ?? ''), 'ru') * dir);

      const total = rows.length;
      const page = Math.max(1, Number(params.get('page')) || 1);
      const perPage = Math.max(1, Number(params.get('perPage')) || 25);
      const start = (page - 1) * perPage;
      return okResp({ data: rows.slice(start, start + perPage), total });
    }

    if (method === 'POST' && !idSeg) {
      const { data, error } = await sb
        .from('user_places')
        .insert({
          user_id: actor.id,
          title: String(body.title ?? '').trim(),
          short_title: String(body.shortTitle ?? body.title ?? '').trim(),
          address: String(body.address ?? '').trim(),
          lat: Number(body.lat),
          lon: Number(body.lon),
          category: String(body.category || 'other'),
          description_today: String(body.descriptionToday ?? ''),
          description_history: String(body.descriptionHistory ?? ''),
          image_today: (body.imageToday as string | null | undefined) ?? null,
          image_history: (body.imageHistory as string | null | undefined) ?? null,
          status: 'approved',
          moderated_at: new Date().toISOString(),
        })
        .select('*, profiles(name, email, user_num)')
        .single();
      if (error || !data) makeError(400, error?.message || 'Ошибка создания метки');
      return okResp({ success: true, place: formatPlace(data as PlaceRow) }, 201);
    }

    if (idSeg) {
      const numId = parseNumericId(idSeg);
      if (method === 'GET') {
        const { data, error } = await sb
          .from('user_places')
          .select('*, profiles(name, email, user_num)')
          .eq('id', numId)
          .single();
        if (error || !data) makeError(404, 'Метка не найдена');
        return okResp(formatPlace(data as PlaceRow));
      }
      if (method === 'PUT') {
        const patch: Record<string, unknown> = {};
        if (body.title !== undefined) patch.title = String(body.title).trim();
        if (body.shortTitle !== undefined) patch.short_title = String(body.shortTitle).trim();
        if (body.address !== undefined) patch.address = String(body.address).trim();
        if (body.lat !== undefined) patch.lat = Number(body.lat);
        if (body.lon !== undefined) patch.lon = Number(body.lon);
        if (body.category !== undefined) patch.category = String(body.category);
        if (body.descriptionToday !== undefined) patch.description_today = String(body.descriptionToday);
        if (body.descriptionHistory !== undefined) patch.description_history = String(body.descriptionHistory);
        if (body.imageToday !== undefined) patch.image_today = body.imageToday ?? null;
        if (body.imageHistory !== undefined) patch.image_history = body.imageHistory ?? null;
        if (body.status !== undefined) {
          patch.status = String(body.status);
          patch.moderated_at = new Date().toISOString();
        }
        if (body.rejectReason !== undefined) {
          patch.reject_reason = body.rejectReason ? String(body.rejectReason) : null;
        }
        const { data, error } = await sb
          .from('user_places')
          .update(patch)
          .eq('id', numId)
          .select('*, profiles(name, email, user_num)')
          .single();
        if (error || !data) makeError(400, error?.message || 'Ошибка обновления метки');
        return okResp({ success: true, place: formatPlace(data as PlaceRow) });
      }
      if (method === 'DELETE') {
        const { error } = await sb.from('user_places').delete().eq('id', numId);
        if (error) makeError(400, error.message);
        return okResp({ success: true });
      }
    }
  }

  // --- USERS ---
  if (resource === 'users') {
    if (actor.role !== 'admin') makeError(403, 'Только для администратора');

    if (method === 'GET' && !idSeg) {
      const { data, error } = await sb
        .from('profiles')
        .select('id, user_num, email, name, role, created_at')
        .order('created_at', { ascending: false });
      if (error) makeError(400, error.message);

      let rows = (data as ProfileRow[]).map(toPublicUser) as Array<User & Record<string, unknown>>;
      const search = (params.get('search') || '').trim().toLowerCase();
      if (search) {
        rows = rows.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(search));
      }
      const role = params.get('role');
      if (role) rows = rows.filter((u) => u.role === role);

      const total = rows.length;
      const page = Math.max(1, Number(params.get('page')) || 1);
      const perPage = Math.max(1, Number(params.get('perPage')) || 25);
      const start = (page - 1) * perPage;
      return okResp({ data: rows.slice(start, start + perPage), total });
    }

    if (method === 'GET' && idSeg) {
      const { data, error } = await sb
        .from('profiles')
        .select('id, user_num, email, name, role, created_at')
        .eq('user_num', Number(idSeg))
        .single();
      if (error || !data) makeError(404, 'Пользователь не найден');
      return okResp(toPublicUser(data as ProfileRow));
    }

    // Mutations go through privileged admin-gateway Edge Function
    const gwPath = idSeg
      ? subAction
        ? `/users/${encodeURIComponent(idSeg)}/${encodeURIComponent(subAction)}`
        : `/users/${encodeURIComponent(idSeg)}`
      : '/users';
    const gwRes = await callAdminGateway(gwPath, {
      method,
      body: method === 'DELETE' ? undefined : body,
    });
    if (!gwRes.ok) makeError(gwRes.status, String(gwRes.json.error || 'Ошибка операции'));
    return okResp(gwRes.json, gwRes.status);
  }

  // --- AFISHA ---
  if (resource === 'afisha') {
    if (method === 'GET' && !idSeg) {
      const { data, error } = await sb
        .from('afisha_events')
        .select('*')
        .order('starts_at', { ascending: true });
      if (error) makeError(400, error.message);
      return okResp((data as AfishaRow[]).map(formatAfisha));
    }
    if (method === 'POST' && !idSeg) {
      const { data, error } = await sb
        .from('afisha_events')
        .insert({
          title: String(body.title ?? '').trim(),
          description: String(body.description ?? ''),
          venue: String(body.venue ?? '').trim(),
          place_id: body.placeId ? String(body.placeId) : null,
          category: String(body.category || 'other'),
          price: String(body.price ?? '').trim(),
          image: body.image ? String(body.image) : null,
          starts_at: String(body.startsAt || new Date().toISOString()),
          status: body.status === 'draft' ? 'draft' : 'published',
        })
        .select('*')
        .single();
      if (error || !data) makeError(400, error?.message || 'Ошибка создания события');
      return okResp({ success: true, event: formatAfisha(data as AfishaRow) }, 201);
    }
    if (idSeg) {
      const eid = parseNumericId(idSeg);
      if (method === 'GET') {
        const { data, error } = await sb.from('afisha_events').select('*').eq('id', eid).single();
        if (error || !data) makeError(404, 'Событие не найдено');
        return okResp(formatAfisha(data as AfishaRow));
      }
      if (method === 'PUT') {
        const patch: Record<string, unknown> = {};
        if (body.title !== undefined) patch.title = String(body.title).trim();
        if (body.description !== undefined) patch.description = String(body.description);
        if (body.venue !== undefined) patch.venue = String(body.venue).trim();
        if (body.placeId !== undefined) patch.place_id = body.placeId ? String(body.placeId) : null;
        if (body.category !== undefined) patch.category = String(body.category);
        if (body.price !== undefined) patch.price = String(body.price).trim();
        if (body.image !== undefined) patch.image = body.image ? String(body.image) : null;
        if (body.startsAt !== undefined) patch.starts_at = String(body.startsAt);
        if (body.status !== undefined) patch.status = body.status === 'draft' ? 'draft' : 'published';
        const { data, error } = await sb
          .from('afisha_events')
          .update(patch)
          .eq('id', eid)
          .select('*')
          .single();
        if (error || !data) makeError(400, error?.message || 'Ошибка обновления события');
        return okResp({ success: true, event: formatAfisha(data as AfishaRow) });
      }
      if (method === 'DELETE') {
        const { error } = await sb.from('afisha_events').delete().eq('id', eid);
        if (error) makeError(400, error.message);
        return okResp({ success: true });
      }
    }
  }

  // --- ROUTES ---
  if (resource === 'routes') {
    if (method === 'GET' && !idSeg) {
      const { data, error } = await sb
        .from('cultural_routes')
        .select('*, route_stops(*)')
        .order('created_at', { ascending: false });
      if (error) makeError(400, error.message);
      return okResp((data as RouteRow[]).map(formatRoute));
    }

    if (method === 'POST' && !idSeg) {
      const slug = body.slug ? String(body.slug) : makeSlug(String(body.title ?? ''));
      const { data: created, error } = await sb
        .from('cultural_routes')
        .insert({
          slug,
          title: String(body.title ?? '').trim(),
          audience: String(body.audience ?? '').trim(),
          description: String(body.description ?? '').trim(),
          duration: String(body.duration ?? '').trim(),
          budget: String(body.budget ?? '').trim(),
          status: body.status === 'draft' ? 'draft' : 'published',
        })
        .select('*')
        .single();
      if (error || !created) makeError(400, error?.message || 'Ошибка создания маршрута');

      const rawStops = Array.isArray(body.stops) ? (body.stops as Array<Record<string, unknown>>) : [];
      if (rawStops.length > 0) {
        const { error: stopsErr } = await sb.from('route_stops').insert(
          rawStops.map((s, i) => ({
            route_id: created.id,
            num: i + 1,
            title: String(s.title ?? '').trim(),
            desc_text: String(s.desc ?? '').trim(),
            place_id: s.placeId ? String(s.placeId) : null,
            lat: s.lat != null ? Number(s.lat) : null,
            lon: s.lon != null ? Number(s.lon) : null,
          })),
        );
        if (stopsErr) makeError(400, stopsErr.message);
      }

      const { data: full } = await sb
        .from('cultural_routes')
        .select('*, route_stops(*)')
        .eq('id', created.id)
        .single();
      return okResp({ success: true, route: formatRoute((full ?? created) as RouteRow) }, 201);
    }

    if (idSeg) {
      const rid = parseNumericId(idSeg);
      if (method === 'GET') {
        const query = sb.from('cultural_routes').select('*, route_stops(*)');
        const { data, error } = Number.isNaN(rid)
          ? await query.eq('slug', idSeg).single()
          : await query.eq('id', rid).single();
        if (error || !data) makeError(404, 'Маршрут не найден');
        return okResp(formatRoute(data as RouteRow));
      }
      if (method === 'PUT') {
        const patch: Record<string, unknown> = {};
        if (body.title !== undefined) patch.title = String(body.title).trim();
        if (body.audience !== undefined) patch.audience = String(body.audience).trim();
        if (body.description !== undefined) patch.description = String(body.description).trim();
        if (body.duration !== undefined) patch.duration = String(body.duration).trim();
        if (body.budget !== undefined) patch.budget = String(body.budget).trim();
        if (body.status !== undefined) patch.status = body.status === 'draft' ? 'draft' : 'published';

        const { error } = await sb.from('cultural_routes').update(patch).eq('id', rid);
        if (error) makeError(400, error.message);

        if (Array.isArray(body.stops)) {
          await sb.from('route_stops').delete().eq('route_id', rid);
          const rawStops = body.stops as Array<Record<string, unknown>>;
          if (rawStops.length > 0) {
            const { error: stopsErr } = await sb.from('route_stops').insert(
              rawStops.map((s, i) => ({
                route_id: rid,
                num: i + 1,
                title: String(s.title ?? '').trim(),
                desc_text: String(s.desc ?? '').trim(),
                place_id: s.placeId ? String(s.placeId) : null,
                lat: s.lat != null ? Number(s.lat) : null,
                lon: s.lon != null ? Number(s.lon) : null,
              })),
            );
            if (stopsErr) makeError(400, stopsErr.message);
          }
        }

        const { data: full } = await sb
          .from('cultural_routes')
          .select('*, route_stops(*)')
          .eq('id', rid)
          .single();
        if (!full) makeError(404, 'Маршрут не найден');
        return okResp({ success: true, route: formatRoute(full as RouteRow) });
      }
      if (method === 'DELETE') {
        const { error } = await sb.from('cultural_routes').delete().eq('id', rid);
        if (error) makeError(400, error.message);
        return okResp({ success: true });
      }
    }
  }

  makeError(404, `Неизвестный маршрут админки: ${method} ${relPath}`);
}
