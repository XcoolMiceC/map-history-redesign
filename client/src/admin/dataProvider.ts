import type { DataProvider, DeleteParams, RaRecord } from 'react-admin';
import { fetchUtils } from 'react-admin';

const httpClient = fetchUtils.fetchJson;

export const dataProvider: DataProvider = {
  getList: async (resource, params) => {
    const { page = 1, perPage = 25 } = params.pagination || {};
    const { field, order } = params.sort || {};
    const filter = params.filter || {};

    // Build query params
    const query = new URLSearchParams();
    if (field) query.append('sort', `${field}:${order}`);
    if (Object.keys(filter).length > 0) {
      Object.entries(filter).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          query.append(key, String(value));
        }
      });
    }
    query.append('page', String(page));
    query.append('perPage', String(perPage));

    const url = `/api/${resource}?${query.toString()}`;
    const { json } = await httpClient(url);

    // Expect response: { data: [...], total: number }
    if (Array.isArray(json)) {
      return { data: json, total: json.length };
    }
    return { data: json.data || [], total: json.total || json.data?.length || 0 };
  },

  getOne: async (resource, params) => {
    const { json } = await httpClient(`/api/${resource}/${params.id}`);
    return { data: json };
  },

  getMany: async (resource, params) => {
    const { json } = await httpClient(`/api/${resource}?ids=${params.ids.join(',')}`);
    return { data: Array.isArray(json) ? json : json.data || [] };
  },

  getManyReference: async (resource, params) => {
    const { page = 1, perPage = 25 } = params.pagination || {};
    const query = new URLSearchParams();
    query.append(params.target, String(params.id));
    query.append('page', String(page));
    query.append('perPage', String(perPage));

    const { json } = await httpClient(`/api/${resource}?${query.toString()}`);
    return {
      data: Array.isArray(json) ? json : json.data || [],
      total: json.total || json.data?.length || 0,
    };
  },

  update: async (resource, params) => {
    const { json } = await httpClient(`/api/${resource}/${params.id}`, {
      method: 'PUT',
      body: JSON.stringify(params.data),
    });
    // Handle both formats: { data: {...} } and { success: true, place: {...} }
    return { data: json.data || json.place || json };
  },

  updateMany: async (resource, params) => {
    const results = await Promise.all(
      params.ids.map((id) =>
        httpClient(`/api/${resource}/${id}`, {
          method: 'PUT',
          body: JSON.stringify(params.data),
        }).then(({ json }) => json.data || json),
      ),
    );
    return { data: results.map((r) => r.id) };
  },

  create: async (resource, params) => {
    const { json } = await httpClient(`/api/${resource}`, {
      method: 'POST',
      body: JSON.stringify(params.data),
    });
    return { data: json.data || json };
  },

  delete: async <RecordType extends RaRecord = RaRecord>(resource: string, params: DeleteParams<RecordType>) => {
    await httpClient(`/api/${resource}/${params.id}`, { method: 'DELETE' });
    return { data: { id: params.id } as unknown as RecordType };
  },

  deleteMany: async (resource, params) => {
    await Promise.all(
      params.ids.map((id) =>
        httpClient(`/api/${resource}/${id}`, { method: 'DELETE' }),
      ),
    );
    return { data: params.ids };
  },
};
