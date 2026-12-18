import { Heart, MapPin, X } from 'lucide-react';
import { useApp } from '@/context';
import { getCategoryLabel } from '@/lib/markers';

export function FavoritesPage() {
  const { places, favorites, toggleFavorite, showPlaceOnMap, navigateTo } = useApp();

  const favoritePlaces = places.filter((p) => favorites.includes(p.id));

  return (
    <main id="main-content" className="page-view">
      <div className="page-container">
        <header className="page-header">
          <h1 className="page-title">Избранное</h1>
          <p className="page-subtitle">Места и исторические точки Челябинска, которые вы сохранили</p>
        </header>

        {favoritePlaces.length === 0 ? (
          <div className="paper-card favorites-empty mx-auto max-w-xl">
            <span
              className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl border border-border bg-background text-accent"
              aria-hidden="true"
            >
              <Heart className="size-7" />
            </span>
            <h2 className="font-display text-3xl font-semibold text-foreground">
              Пока ничего не добавлено
            </h2>
            <p className="mx-auto mt-2 mb-6 max-w-md text-sm leading-relaxed text-muted-foreground">
              Отмечайте интересные места сердечком на карте — они появятся здесь для быстрого
              доступа на прогулке.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => navigateTo('map')}
            >
              Перейти к карте
            </button>
          </div>
        ) : (
          <div className="favorites-grid">
            {favoritePlaces.map((place) => (
              <article key={place.id} className="my-place-card">
                <div className="my-place-card-header">
                  <div>
                    <span className="place-badge">{getCategoryLabel(place.category)}</span>
                    <h2 className="my-place-card-title mt-2">{place.title}</h2>
                  </div>
                </div>
                <div className="my-place-card-address flex items-center gap-1.5">
                  <MapPin className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
                  <span>{place.address}</span>
                </div>
                <p className="my-place-card-desc">
                  {(place.today?.desc || place.history?.desc || '').slice(0, 140)}
                  {(place.today?.desc || place.history?.desc || '').length > 140 ? '…' : ''}
                </p>
                <div className="my-place-card-footer">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => showPlaceOnMap(place.id)}
                  >
                    Показать на карте
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => toggleFavorite(place.id)}
                    title="Убрать из избранного"
                    aria-label={`Убрать «${place.shortTitle || place.title}» из избранного`}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
