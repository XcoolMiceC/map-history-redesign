import type { DataProvider, RaRecord } from 'react-admin';
import { fetchUtils } from 'react-admin';

const httpClient = fetchUtils.fetchJson;

// ---------------------------------------------------------------------------
// Server data shapes -> the shapes the admin UI works with
// ---------------------------------------------------------------------------

type AnyRec = Record<string, unknown>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rec = RaRecord & AnyRec;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type GetListP = Parameters<DataProvider['getList']>[1];
type GetOneP = Parameters<DataProvider['getOne']>[1];
type GetManyP = Parameters<DataProvider['getMany']>[1];
type UpdateP = Parameters<DataProvider['update']>[1];
type CreateP = Parameters<DataProvider['create']>[1];
type DeleteP = Parameters<DataProvider['delete']>[1];
type DeleteManyP = Parameters<DataProvider['deleteMany']>[1];
type UpdateManyP = Parameters<DataProvider['updateMany']>[1];

export const categoryNames: Record<string, string> = {
  theatre: 'Театр',
  family: 'Семья',
  walk: 'Прогулка',
  museum: 'Музей',
  park: 'Парк',
  restaurant: 'Кафе/Ресторан',
  other: 'Другое',
};

export const statusNames: Record<string, string> = {
  pending: 'На проверке',
  approved: 'Одобрена',
  rejected: 'Отклонена',
};

// A place as the server returns it: snake_case columns plus a formatted
// `coords: [lat, lon]` array. The admin works with camelCase.
export function normalizePlace(raw: AnyRec): AnyRec {
  const p = { ...raw };
  if (p.coords && !p.lat) {
    p.lat = (p.coords as number[])[0];
    p.lon = (p.coords as number[])[1];
  }
  if (p.short_title !== undefined && p.shortTitle === undefined) p.shortTitle = p.short_title;
  if (p.created_at !== undefined && p.createdAt === undefined) p.createdAt = p.created_at;
  if (p.userId === undefined && p.user_id !== undefined) {
    p.userId = p.user_id;
    p.userName = p.authorName;
  }
  return p;
}

// What the server expects when creating/updating a place
function toPayload(data: AnyRec): AnyRec {
  const payload: AnyRec = {
    title: data.title,
    shortTitle: data.shortTitle ?? data.short_title,
    address: data.address,
    lat: Number(data.lat),
    lon: Number(data.lon),
    category: data.category,
    descriptionToday: data.descriptionToday ?? '',
    descriptionHistory: data.descriptionHistory ?? '',
  };
  // Keep the existing photos when the edit form doesn't send new ones
  if (data.imageToday !== undefined) payload.imageToday = data.imageToday;
  if (data.imageHistory !== undefined) payload.imageHistory = data.imageHistory;
  return payload;
}

// Map a react-admin filter to the query params the server understands
function filterParams(filter: AnyRec = {}): URLSearchParams {
  const q = new URLSearchParams();
  const parts: string[] = [];
  if (filter.title) parts.push(String(filter.title));
  if (filter.address) parts.push(String(filter.address));
  if (filter.userEmail) parts.push(String(filter.userEmail));
  if (parts.length) q.set('search', parts.join(' '));
  if (filter.category) q.set('category', String(filter.category));
  if (filter.status) q.set('status', String(filter.status));
  return q;
}

function placeId(id: string | number): string {
  const s = String(id);
  return s.startsWith('user-') ? s : `user-${s}`;
}

// ---------------------------------------------------------------------------

const impl = {
  getList: async (resource: string, params: GetListP) => {
    const { page = 1, perPage = 25 } = params.pagination || {};
    const { field, order } = params.sort || {};
    const query = filterParams(params.filter);

    // Admin-managed content resources (afisha events, cultural routes)
    // return flat arrays from the server; we page them client-side.
    if (resource === 'admin/afisha' || resource === 'admin/routes') {
      const { json } = await httpClient(`/api/${resource}`);
      const all = (Array.isArray(json) ? json : []) as AnyRec[];
      const start = (page - 1) * perPage;
      return { data: all.slice(start, start + perPage) as Rec[], total: all.length };
    }

    if (resource === 'moderator/queue') {
      // The queue endpoint ignores paging; the list is short by nature
      const { json } = await httpClient('/api/moderator/queue');
      const all = ((Array.isArray(json) ? json : []) as AnyRec[]).map(normalizePlace as (r: AnyRec) => Rec);
      const start = (page - 1) * perPage;
      return { data: all.slice(start, start + perPage) as Rec[], total: all.length };
    }

    query.append('page', String(page));
    query.append('perPage', String(perPage));
    if (field && order) query.append('sort', `${field}:${order}`);

    const { json } = await httpClient(`/api/${resource}?${query.toString()}`);
    const rows: AnyRec[] = Array.isArray(json) ? json : json.data || [];
    const data = (resource.startsWith('moderator/') ? rows.map(normalizePlace) : rows) as Rec[];
    return { data, total: json.total ?? data.length };
  },

  getOne: async (resource: string, params: GetOneP) => {
    if (resource === 'admin/afisha' || resource === 'admin/routes') {
      const { json } = await httpClient(`/api/${resource}`);
      const rows = (Array.isArray(json) ? json : []) as AnyRec[];
      const found = rows.find((r) => String(r.dbId) === String(params.id) || r.id === params.id);
      if (!found) throw new Error('Запись не найдена');
      return { data: found as Rec };
    }
    const id = resource.startsWith('moderator/') ? placeId(params.id) : params.id;
    const { json } = await httpClient(`/api/${resource}/${id}`);
    return { data: (resource.startsWith('moderator/') ? normalizePlace(json) : json) as Rec };
  },

  getMany: async (resource: string, params: GetManyP) => {
    const { json } = await httpClient(`/api/${resource}?ids=${params.ids.join(',')}`);
    const rows: AnyRec[] = Array.isArray(json) ? json : json.data || [];
    return { data: rows as Rec[] };
  },

  getManyReference: async () => ({ data: [] as never[], total: 0 }),

  update: async (resource: string, params: UpdateP) => {
    const body = resource.startsWith('moderator/') ? toPayload(params.data) : params.data;
    const id = resource.startsWith('moderator/') ? placeId(params.id) : params.id;
    const { json } = await httpClient(`/api/${resource}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
    const record = json.place || json.data || json;
    return { data: (resource.startsWith('moderator/') ? normalizePlace(record) : record) as Rec };
  },

  updateMany: async (resource: string, params: UpdateManyP) => {
    const results = await Promise.all(
      params.ids.map((id: string | number) =>
        httpClient(`/api/${resource}/${placeId(id)}`, {
          method: 'PUT',
          body: JSON.stringify(toPayload(params.data)),
        }).then(({ json }) => normalizePlace(json.place || json) as Rec),
      ),
    );
    return { data: results.map((r) => r.id) as (string | number)[] };
  },

  create: async (resource: string, params: CreateP) => {
    const { json } = await httpClient(`/api/${resource}`, {
      method: 'POST',
      body: JSON.stringify(params.data),
    });
    return { data: (json.data || json.place || json) as Rec };
  },

  delete: async (resource: string, params: DeleteP) => {
    const id = resource.startsWith('moderator/') ? placeId(params.id) : params.id;
    await httpClient(`/api/${resource}/${id}`, { method: 'DELETE' });
    return { data: { id: params.id } as unknown as RaRecord };
  },

  deleteMany: async (resource: string, params: DeleteManyP) => {
    await Promise.all(
      params.ids.map((id: string | number) =>
        httpClient(`/api/${resource}/${placeId(id)}`, { method: 'DELETE' }),
      ),
    );
    return { data: params.ids };
  },
};

export const dataProvider = impl as unknown as DataProvider;
