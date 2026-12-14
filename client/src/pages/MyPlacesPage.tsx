import { useEffect, useState } from 'react';
import { useApp } from '../context';
import { api } from '../api';
import type { Place } from '../types';
import { showToast } from '../utils';

export function MyPlacesPage() {
  const { user, openPlaceModal, navigateTo } = useApp();
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMyPlaces = async () => {
    if (!user) {
      navigateTo('map');
      return;
    }
    setLoading(true);
    const result = await api.places.getMy();
    if (result.ok) setPlaces(result.data);
    setLoading(false);
  };

  useEffect(() => {
    void loadMyPlaces();
  }, [user]);

  if (!user) {
    return (
      <div className="page-view" style={{ display: 'block' }}>
        <div className="page-container">
          <p className="page-subtitle">Войдите, чтобы увидеть свои метки</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-view" style={{ display: 'block' }}>
      <div className="page-container">
        <div className="page-header">
          <h1 className="page-title">Мои метки</h1>
          <p className="page-subtitle">Места, которые вы добавили на карту</p>
        </div>

        {loading ? (
          <p className="page-subtitle">Загрузка...</p>
        ) : places.length === 0 ? (
          <div className="my-places-empty">
            <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--ink-muted)', marginBottom: 16 }}>
              <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10z" />
              <circle cx="12" cy="11" r="2" />
            </svg>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: 'var(--ink-primary)' }}>У вас пока нет меток</h3>
            <p style={{ fontSize: 14, color: 'var(--ink-muted)', maxWidth: 400, margin: '0 auto 24px' }}>
              Добавьте свои любимые места на карту Челябинска
            </p>
            <button className="btn-primary" onClick={() => openPlaceModal(null)}>
              Добавить метку
            </button>
          </div>
        ) : (
          <div className="my-places-grid">
            {places.map((place) => (
              <div key={place.id} className="my-place-card" onClick={() => openPlaceModal(place)} style={{ cursor: 'pointer' }}>
                <div className="my-place-card-header">
                  <div>
                    <h3 className="my-place-card-title">{place.title}</h3>
                    <span className={`place-badge ${place.isPublic ? '' : 'private'}`}>
                      {place.isPublic ? 'Публичная' : 'Приватная'}
                    </span>
                    {place.status === 'pending' && (
                      <span className="place-badge private" style={{ marginLeft: 6 }}>На проверке</span>
                    )}
                    {place.status === 'rejected' && (
                      <span className="place-badge private" style={{ marginLeft: 6, color: '#c0392b' }}>Отклонена</span>
                    )}
                  </div>
                </div>
                {place.status === 'rejected' && place.rejectReason && (
                  <div style={{ fontSize: 12, color: '#c0392b', margin: '6px 0' }}>
                    Причина: {place.rejectReason}
                  </div>
                )}
                <div className="my-place-card-address">{place.address}</div>
                <div className="my-place-card-desc">
                  {place.today?.desc ? place.today.desc.substring(0, 100) + (place.today.desc.length > 100 ? '...' : '') : 'Нет описания'}
                </div>
                <div className="my-place-card-footer">
                  <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    {place.coords[0].toFixed(4)}, {place.coords[1].toFixed(4)}
                  </span>
                  <div className="place-actions">
                    <button
                      className="btn-icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateTo('map');
                        // TODO: center map on place
                        showToast('Открыто на карте');
                      }}
                      title="Показать на карте"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10z" />
                        <circle cx="12" cy="11" r="2" />
                      </svg>
                    </button>
                    <button
                      className="btn-icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        openPlaceModal(place);
                      }}
                      title="Редактировать"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
