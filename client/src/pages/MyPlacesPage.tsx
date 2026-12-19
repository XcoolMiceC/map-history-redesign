import { useEffect, useState } from 'react';
import { Edit3, MapPin } from 'lucide-react';
import { useApp } from '@/context';
import { api } from '@/api';
import { getCategoryLabel } from '@/lib/markers';
import type { Place } from '@/types';

export function MyPlacesPage() {
  const { user, openPlaceModal, navigateTo, showPlaceOnMap } = useApp();
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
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
    void loadMyPlaces();
  }, [user, navigateTo]);

  if (!user) {
    return (
      <main id="main-content" className="page-view">
        <div className="page-container">
          <p className="page-subtitle">Войдите, чтобы увидеть свои метки</p>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" className="page-view">
      <div className="page-container">
        <header className="page-header">
          <h1 className="page-title">Мои метки</h1>
          <p className="page-subtitle">Места, которые вы добавили на карту Челябинска</p>
        </header>

        {loading ? (
          <p className="page-subtitle">Загрузка…</p>
        ) : places.length === 0 ? (
          <div className="paper-card my-places-empty mx-auto max-w-xl">
            <span
              className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl border border-border bg-background text-accent"
              aria-hidden="true"
            >
              <MapPin className="size-7" />
            </span>
            <h2 className="font-display text-3xl font-semibold text-foreground">
              У вас пока нет меток
            </h2>
            <p className="mx-auto mt-2 mb-6 max-w-md text-sm text-muted-foreground">
              Добавьте свои любимые исторические и культурные точки на карту города.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => openPlaceModal(null)}
            >
              Добавить метку
            </button>
          </div>
        ) : (
          <div className="my-places-grid">
            {places.map((place) => (
              <article key={place.id} className="my-place-card">
                <div className="my-place-card-header">
                  <div>
                    <h2 className="my-place-card-title">{place.title}</h2>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className={`place-badge ${place.isPublic ? '' : 'private'}`}>
                        {place.isPublic ? 'Публичная' : 'Приватная'}
                      </span>
                      {place.status === 'pending' && (
                        <span className="place-badge private">На проверке</span>
                      )}
                      {place.status === 'rejected' && (
                        <span className="place-badge private">Отклонена</span>
                      )}
                    </div>
                  </div>
                </div>
                {place.status === 'rejected' && place.rejectReason && (
                  <div className="my-2 text-xs font-medium text-accent">
                    Причина: {place.rejectReason}
                  </div>
                )}
                <div className="my-place-card-address">{place.address}</div>
                <p className="my-place-card-desc">
                  {place.today?.desc
                    ? place.today.desc.substring(0, 110) +
                      (place.today.desc.length > 110 ? '…' : '')
                    : 'Нет описания'}
                </p>
                <div className="my-place-card-footer">
                  <span className="font-mono text-xs text-muted-foreground">
                    {getCategoryLabel(place.category)}
                  </span>
                  <div className="place-actions">
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => showPlaceOnMap(place.id)}
                      title="Показать на карте"
                      aria-label={`Показать «${place.title}» на карте`}
                    >
                      <MapPin className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => openPlaceModal(place)}
                      title="Редактировать"
                      aria-label={`Редактировать «${place.title}»`}
                    >
                      <Edit3 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
