import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Heart, History, MapPin, Sparkles, X } from 'lucide-react';
import { api, apiUrl, type AfishaEventDto } from '@/api';
import { useApp } from '@/context';
import { getCategoryLabel } from '@/lib/markers';
import { formatDate } from '@/utils';

export function FavoritesPage() {
  const { places, favorites, toggleFavorite, showPlaceOnMap, navigateTo } = useApp();
  const navigate = useNavigate();
  const [afishaEvents, setAfishaEvents] = useState<AfishaEventDto[]>([]);

  useEffect(() => {
    let active = true;
    void api.afisha.list().then((res) => {
      if (active && res.ok) setAfishaEvents(res.data);
    });
    return () => {
      active = false;
    };
  }, []);

  const eventsByPlaceId = useMemo<Record<string, AfishaEventDto[]>>(() => {
    const grouped: Record<string, AfishaEventDto[]> = {};
    for (const ev of afishaEvents) {
      if (!ev.placeId) continue;
      if (!grouped[ev.placeId]) grouped[ev.placeId] = [];
      grouped[ev.placeId].push(ev);
    }
    return grouped;
  }, [afishaEvents]);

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
            {favoritePlaces.map((place) => {
              const thumb = place.images?.today || place.images?.history;
              const placeEvents = eventsByPlaceId[place.id] ?? [];
              return (
                <article key={place.id} className="my-place-card">
                  {thumb && (
                    <div className="mb-3 aspect-[16/9] overflow-hidden rounded-xl border border-border bg-muted">
                      <img
                        src={apiUrl(thumb)}
                        alt={place.title}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    </div>
                  )}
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

                  <div className="my-3 flex flex-col gap-2 text-xs">
                    <div className="rounded-xl border border-border bg-background/70 p-2.5">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-foreground">
                        <Sparkles className="size-3 shrink-0" aria-hidden="true" />
                        <span>Сегодня · 2027</span>
                      </div>
                      <p className="mt-1 line-clamp-2 leading-relaxed text-foreground/85">
                        {place.today?.desc?.trim() || 'Современное культурное пространство Челябинска.'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-border bg-background/70 p-2.5">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-accent">
                        <History className="size-3 shrink-0" aria-hidden="true" />
                        <span>Что было раньше · Архив</span>
                      </div>
                      <p className="mt-1 line-clamp-2 leading-relaxed text-foreground/85">
                        {place.history?.desc?.trim() || 'Историческая справка об этом месте пополняется.'}
                      </p>
                    </div>

                    {placeEvents.length > 0 && (
                      <div className="rounded-xl border border-border bg-background/70 p-2.5">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-foreground">
                          <Calendar className="size-3 shrink-0 text-accent" aria-hidden="true" />
                          <span>Мероприятия ({placeEvents.length})</span>
                        </div>
                        <div className="mt-1.5 flex flex-col gap-1">
                          {placeEvents.slice(0, 2).map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => navigate(`/afisha?event=${encodeURIComponent(ev.id)}`)}
                              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-card px-2 py-1 text-left transition-colors hover:border-foreground/45"
                            >
                              <span className="truncate font-semibold text-foreground">{ev.title}</span>
                              <span className="shrink-0 font-mono text-[10px] text-accent tabular-nums">
                                {formatDate(ev.date)}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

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
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
