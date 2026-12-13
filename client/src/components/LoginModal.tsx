import { useState } from 'react';
import { api } from '../api';
import type { User } from '../types';

interface Props {
  type: 'login' | 'register' | null;
  onClose: () => void;
  onSuccess: (user: User) => void;
  onSwitch: (type: 'login' | 'register') => void;
}

export function LoginModal({ type, onClose, onSuccess, onSwitch }: Props) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!type) return null;

  const isLogin = type === 'login';

  const reset = () => {
    setName('');
    setEmail('');
    setPassword('');
    setError('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSwitch = (next: 'login' | 'register') => {
    reset();
    onSwitch(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = isLogin
      ? await api.auth.login(email, password)
      : await api.auth.register(name, email, password);

    setLoading(false);

    if (result.ok) {
      let user: User | undefined;
      if (isLogin) {
        user = (result.data as { user?: User }).user;
      } else {
        user = (result.data as { user: User }).user;
      }
      if (user) onSuccess(user);
    } else {
      setError((result.data as { error?: string }).error || 'Ошибка');
    }
  };

  return (
    <div
      className="modal-backdrop open"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-head">
          <h2 className="modal-title">{isLogin ? 'Вход' : 'Регистрация'}</h2>
          <button className="modal-close" onClick={handleClose} aria-label="Закрыть">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <p className="modal-sub">
          {isLogin
            ? 'Войдите в свой аккаунт, чтобы добавлять собственные метки'
            : 'Создайте аккаунт, чтобы добавлять свои метки на карту'}
        </p>
        <form className="form-stack" onSubmit={handleSubmit}>
          {!isLogin && (
            <input
              type="text"
              className="form-field"
              placeholder="Ваше имя"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}
          <input
            type="email"
            className="form-field"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            className="form-field"
            placeholder={isLogin ? 'Пароль' : 'Пароль (минимум 6 символов)'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <div className="form-error">{error}</div>}
          <button type="submit" className="btn-submit" disabled={loading}>
            {loading ? 'Загрузка...' : isLogin ? 'Войти' : 'Зарегистрироваться'}
          </button>
        </form>
        <p style={{ marginTop: 16, textAlign: 'center', fontSize: 14, color: 'var(--ink-muted)' }}>
          {isLogin ? (
            <>
              Нет аккаунта?{' '}
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  handleSwitch('register');
                }}
                style={{ color: 'var(--tab-today)', textDecoration: 'none', fontWeight: 600 }}
              >
                Зарегистрируйтесь
              </a>
            </>
          ) : (
            <>
              Уже есть аккаунт?{' '}
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  handleSwitch('login');
                }}
                style={{ color: 'var(--tab-today)', textDecoration: 'none', fontWeight: 600 }}
              >
                Войдите
              </a>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
