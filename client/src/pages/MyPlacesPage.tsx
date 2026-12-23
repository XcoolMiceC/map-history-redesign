import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Edit3, History, MapPin, Sparkles } from 'lucide-react';
import { useApp } from '@/context';
import { api, apiUrl, type AfishaEventDto } from '@/api';
import { getCategoryLabel } from '@/lib/markers';
import { formatDate } from '@/utils';
import type { Place } from '@/types';

export function MyPlacesPage() {
  const { user, openPlaceModal, navigateTo, showPlaceOnMap } = useApp();
  const navigate = useNavigate();
  const [places, setPlaces] = useState<Place[]>([]);
  const [afishaEvents, setAfishaEvents] = useState<AfishaEventDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadMyPlaces = async () => {
      if (!user) {
        navigateTo('map');
        return;
      }
      setLoading(true);
      const [placesRes, afishaRes] = await Promise.all([api.places.getMy(), api.afisha.list()]);
      if (placesRes.ok) setPlaces(placesRes.data);
      if (afishaRes.ok) setAfishaEvents(afishaRes.data);
      setLoading(false);
    };
    void loadMyPlaces();
  }, [user, navigateTo]);

  const eventsByPlaceId = useMemo<Record<string, AfishaEventDto[]>>(() => {
    const grouped: Record<string, AfishaEventDto[]> = {};
    for (const ev of afishaEvents) {
      if (!ev.placeId) continue;
      if (!grouped[ev.placeId]) grouped[ev.placeId] = [];
      grouped[ev.placeId].push(ev);
    }
    return grouped;
  }, [afishaEvents]);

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
            {places.map((place) => {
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
                      <h2 className="my-place-card-title">{place.title}</h2>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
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

                  <div className="my-3 flex flex-col gap-2 text-xs">
                    <div className="rounded-xl border border-border bg-background/70 p-2.5">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-foreground">
                        <Sparkles className="size-3 shrink-0" aria-hidden="true" />
                        <span>Сегодня · 2027</span>
                      </div>
                      <p className="mt-1 line-clamp-2 leading-relaxed text-foreground/85">
                        {place.today?.desc?.trim() || 'Нет современного описания'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-border bg-background/70 p-2.5">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-accent">
                        <History className="size-3 shrink-0" aria-hidden="true" />
                        <span>Что было раньше · Архив</span>
                      </div>
                      <p className="mt-1 line-clamp-2 leading-relaxed text-foreground/85">
                        {place.history?.desc?.trim() || 'Нет архивного описания'}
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
                        title="Редактировать и загрузить фото"
                        aria-label={`Редактировать «${place.title}»`}
                      >
                        <Edit3 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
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
