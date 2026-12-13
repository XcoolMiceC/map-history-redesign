import type { FavoriteRow, Place, Route, User } from './types';

interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T;
}

async function request<T>(path: string, options?: RequestInit): Promise<ApiResult<T>> {
  const response = await fetch(path, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  let data: T;
  try {
    data = (await response.json()) as T;
  } catch {
    data = {} as T;
  }
  return { ok: response.ok, status: response.status, data };
}

export interface PlacePayload {
  title: string;
  shortTitle: string;
  address: string;
  lat: number;
  lon: number;
  category: string;
  descriptionToday: string;
  descriptionHistory: string;
  isPublic: boolean;
  imageToday?: string | null;
  imageHistory?: string | null;
}

export const api = {
  auth: {
    login(email: string, password: string) {
      return request<User & { success: boolean }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
    },
    register(name: string, email: string, password: string) {
      return request<{ success: boolean; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
    },
    logout() {
      return request<{ success: boolean }>('/api/auth/logout', { method: 'POST' });
    },
    me() {
      return request<{ user: User }>('/api/auth/me');
    },
  },

  places: {
    getAll(category: string | null, search: string | null) {
      const params = new URLSearchParams();
      if (category) params.append('category', category);
      if (search) params.append('search', search);
      const query = params.toString();
      return request<Place[]>(`/api/places${query ? `?${query}` : ''}`);
    },
    getById(id: string) {
      return request<Place>(`/api/places/${id}`);
    },
    create(placeData: PlacePayload) {
      return request<{ success: boolean; place: Place }>('/api/user-places', {
        method: 'POST',
        body: JSON.stringify(placeData),
      });
    },
    update(id: string, placeData: PlacePayload) {
      return request<{ success: boolean; place: Place }>(`/api/user-places/${id}`, {
        method: 'PUT',
        body: JSON.stringify(placeData),
      });
    },
    delete(id: string) {
      return request<{ success: boolean }>(`/api/user-places/${id}`, { method: 'DELETE' });
    },
    getMy() {
      return request<Place[]>('/api/user-places/my');
    },
  },

  favorites: {
    getAll() {
      return request<FavoriteRow[]>('/api/favorites');
    },
    add(placeId: string, placeType = 'system') {
      return request<{ success: boolean }>('/api/favorites', {
        method: 'POST',
        body: JSON.stringify({ placeId, placeType }),
      });
    },
    remove(placeId: string, placeType = 'system') {
      return request<{ success: boolean }>(`/api/favorites/${placeId}?placeType=${placeType}`, {
        method: 'DELETE',
      });
    },
  },

  routes: {
    getAll() {
      return request<Route[]>('/api/routes');
    },
    getById(id: string) {
      return request<Route>(`/api/routes/${id}`);
    },
  },

  upload(dataUrl: string) {
    return request<{ success: boolean; url: string }>('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ data: dataUrl }),
    });
  },
};
