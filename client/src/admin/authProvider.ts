import type { AuthProvider } from 'react-admin';
import { api } from '../api';

export const authProvider: AuthProvider = {
  login: async ({ username, password }) => {
    // username = email
    const result = await api.auth.login(username, password);
    if (!result.ok) {
      throw new Error((result.data as { error?: string }).error || 'Ошибка входа');
    }
    // /api/auth/login не возвращает роль — берём её из /api/auth/me
    const me = await api.auth.me();
    const user = me.ok ? me.data.user : null;
    if (!user || (user.role !== 'admin' && user.role !== 'moderator')) {
      await api.auth.logout();
      throw new Error('Недостаточно прав для доступа к админке');
    }
    return Promise.resolve();
  },

  logout: async () => {
    await api.auth.logout();
    return Promise.resolve();
  },

  checkAuth: async () => {
    const result = await api.auth.me();
    if (!result.ok) {
      throw new Error('Не авторизован');
    }
    const user = result.data.user;
    if (!user || (user.role !== 'admin' && user.role !== 'moderator')) {
      throw new Error('Недостаточно прав');
    }
    return Promise.resolve();
  },

  checkError: (error) => {
    const status = error?.status;
    if (status === 401 || status === 403) {
      return Promise.reject();
    }
    return Promise.resolve();
  },

  getIdentity: async () => {
    const result = await api.auth.me();
    if (!result.ok) throw new Error('Не авторизован');
    const user = result.data.user;
    return Promise.resolve({ id: user.id, fullName: user.name, email: user.email });
  },

  getPermissions: async () => {
    const result = await api.auth.me();
    if (!result.ok) return Promise.resolve('user');
    return Promise.resolve(result.data.user.role);
  },
};
