import { useApp } from '../context';
import { showToast } from '../utils';

export function FavoritesPage() {
  const { places, favorites, toggleFavorite, showPlaceOnMap, navigateTo } = useApp();

  const favoritePlaces = places.filter((p) => favorites.includes(p.id));

  return (
    <div className="page-view" style={{ display: 'block' }}>
      <div className="page-container">
        <div className="page-header">
          <h1 className="page-title">Избранное</h1>
          <p className="page-subtitle">Места и события, которые вы сохранили</p>
        </div>

        {favoritePlaces.length === 0 ? (
          <div className="favorites-empty">
            <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--ink-muted)', marginBottom: 16 }}>
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: 'var(--ink-primary)' }}>Пока ничего не добавлено</h3>
            <p style={{ fontSize: 14, color: 'var(--ink-muted)', maxWidth: 400, margin: '0 auto 24px' }}>
              Сохраняйте интересные места и события, чтобы они всегда были под рукой
            </p>
            <button className="btn-primary" onClick={() => navigateTo('map')}>
              Перейти к карте
            </button>
          </div>
        ) : (
          <div className="favorites-grid">
            {favoritePlaces.map((place) => (
              <div key={place.id} className="my-place-card">
                <div className="my-place-card-header">
                  <h3 className="my-place-card-title">{place.title}</h3>
                </div>
                <div className="my-place-card-address">{place.address}</div>
                <div className="my-place-card-desc">
                  {(place.today?.desc || '').slice(0, 120)}
                </div>
                <div className="my-place-card-footer">
                  <button className="btn-secondary" onClick={() => showPlaceOnMap(place.id)}>
                    Показать на карте
                  </button>
                  <button
                    className="btn-icon"
                    onClick={() => toggleFavorite(place.id)}
                    title="Убрать из избранного"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
