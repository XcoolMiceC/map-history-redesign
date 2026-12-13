import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context';
import { api } from '../api';
import { showToast } from '../utils';

const NAV_TABS = [
  { id: 'map', path: '/', label: 'Карта' },
  { id: 'afisha', path: '/afisha', label: 'Афиша' },
  { id: 'routes', path: '/routes', label: 'Маршруты' },
  { id: 'favorites', path: '/favorites', label: 'Избранное' },
];

export function Topbar() {
  const { user, setUser, openAuthModal, openPlaceModal, navigateTo, currentPage } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = location.pathname === '/' ? 'map' : location.pathname.replace('/', '');

  const handleLogout = async () => {
    await api.auth.logout();
    setUser(null);
    setMenuOpen(false);
    showToast('Вы вышли из системы');
    navigate('/');
  };

  return (
    <header className="topbar">
      <a
        href="/"
        className="brand"
        onClick={(e) => {
          e.preventDefault();
          navigate('/');
        }}
      >
        <svg className="brand-mark" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M16 4C9.4 4 4 9.4 4 16C4 22.6 9.4 28 16 28C21.5 28 26 23.5 26 18C26 13.6 22.4 10 18 10C14.7 10 12 12.7 12 16C12 18.2 13.8 20 16 20C17.7 20 19 18.7 19 17"
            stroke="#292727"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
        <div>
          <div className="brand-text">Культурный Челябинск</div>
          <div className="brand-sub">Культурная столица · 2027</div>
        </div>
      </a>

      <nav className="nav-tabs" aria-label="Разделы приложения">
        {NAV_TABS.map((tab) => (
          <button
            key={tab.id}
            className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => navigate(tab.path)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="topbar-actions">
        {!user ? (
          <div style={{ display: 'flex', gap: 12 }}>
            <button className="btn-secondary" onClick={() => openAuthModal('login')}>
              Войти
            </button>
            <button className="btn-primary" onClick={() => openAuthModal('register')}>
              Регистрация
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="btn-primary" onClick={() => openPlaceModal(null)}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10z" />
                <circle cx="12" cy="11" r="2" />
              </svg>
              Добавить метку
            </button>
            <div className="user-dropdown" style={{ position: 'relative' }}>
              <button className="user-avatar" onClick={() => setMenuOpen((v) => !v)}>
                <span>{user.name}</span>
              </button>
              {menuOpen && (
                <div className="user-dropdown-menu open">
                  <a
                    href="#"
                    className="dropdown-item"
                    onClick={(e) => {
                      e.preventDefault();
                      setMenuOpen(false);
                      navigateTo('my-places');
                    }}
                  >
                    Мои метки
                  </a>
                  <a
                    href="#"
                    className="dropdown-item"
                    onClick={(e) => {
                      e.preventDefault();
                      void handleLogout();
                    }}
                  >
                    Выйти
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
