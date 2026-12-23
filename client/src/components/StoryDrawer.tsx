import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Calendar,
  Clock,
  Edit3,
  Heart,
  History,
  MapPin,
  Navigation,
  Sparkles,
  X,
} from 'lucide-react';
import type { Place } from '@/types';
import { api, apiUrl, type AfishaEventDto } from '@/api';
import { useApp } from '@/context';
import { GradualBlur } from '@/components/effects/GradualBlur';
import { getCategoryLabel, getMarkerIcon } from '@/lib/markers';
import { formatDate, formatTime } from '@/utils';

const AFISHA_CATEGORY_LABELS: Record<string, string> = {
  theatre: 'Театр',
  music: 'Музыка',
  exhibitions: 'Выставки',
  festivals: 'Фестивали',
  workshops: 'Мастер-классы',
  tours: 'Экскурсии',
  other: 'Другое',
};

interface StoryDrawerProps {
  place: Place | null;
  open: boolean;
  onClose: () => void;
  onRouteFromMe?: (place: Place) => void;
  placeEvents?: AfishaEventDto[];
}

export function StoryDrawer({
  place,
  open,
  onClose,
  onRouteFromMe,
  placeEvents,
}: StoryDrawerProps) {
  const { currentLayer, favorites, toggleFavorite, user, openPlaceModal } = useApp();
  const navigate = useNavigate();

  const [photoEra, setPhotoEra] = useState<'today' | 'history'>(currentLayer);
  const [fetchedEvents, setFetchedEvents] = useState<AfishaEventDto[] | null>(null);

  useEffect(() => {
    setPhotoEra(currentLayer);
  }, [currentLayer, place?.id]);

  // If caller did not pass placeEvents, load published afisha events lazily for this place
  useEffect(() => {
    if (!open || !place || placeEvents !== undefined) return;
    let active = true;
    void api.afisha.list().then((res) => {
      if (!active) return;
      if (res.ok) {
        setFetchedEvents(res.data.filter((e) => e.placeId === place.id));
      } else {
        setFetchedEvents([]);
      }
    });
    return () => {
      active = false;
    };
  }, [open, place, placeEvents]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const events = useMemo<AfishaEventDto[]>(() => {
    if (!place) return [];
    const list = placeEvents ?? fetchedEvents ?? [];
    return list;
  }, [place, placeEvents, fetchedEvents]);

  if (!open || !place) return null;

  const isFav = favorites.includes(place.id);
  const canEdit =
    !!user &&
    place.type === 'user' &&
    (place.userId === user.id || user.role === 'admin' || user.role === 'moderator');

  const todayImg = place.images?.today ? apiUrl(place.images.today) : '';
  const historyImg = place.images?.history ? apiUrl(place.images.history) : '';
  const hasTodayImg = Boolean(todayImg);
  const hasHistoryImg = Boolean(historyImg);
  const hasBothImgs = hasTodayImg && hasHistoryImg;
  const hasAnyImg = hasTodayImg || hasHistoryImg;

  const showingHistoryPhoto = photoEra === 'history';
  const activeImgSrc = showingHistoryPhoto
    ? historyImg || todayImg
    : todayImg || historyImg;
  const useSyntheticSepia = showingHistoryPhoto && !hasHistoryImg && hasTodayImg;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`История места: ${place.title}`}
      className="fixed inset-0 z-[75] flex justify-end"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-primary/52"
      />

      <aside className="relative z-10 flex h-full w-full max-w-[540px] flex-col overflow-hidden border-l border-border bg-background text-foreground shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={getMarkerIcon(place.category)}
              alt=""
              width={28}
              height={28}
              decoding="async"
              className="size-7 shrink-0"
            />
            <div className="min-w-0">
              <div className="truncate font-mono text-xs font-medium text-muted-foreground">
                {getCategoryLabel(place.category)}
              </div>
              <div className="truncate text-sm font-semibold text-foreground">
                {place.shortTitle || place.title}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onRouteFromMe && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRouteFromMe(place);
                }}
                title="Построить маршрут от меня"
                aria-label="Построить маршрут от меня"
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-foreground"
              >
                <Navigation className="size-3.5 text-accent" aria-hidden="true" />
                <span className="hidden sm:inline">Маршрут</span>
              </button>
            )}

            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openPlaceModal(place);
                }}
                title="Редактировать метку и фото"
                aria-label="Редактировать метку и фото"
                className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-foreground"
              >
                <Edit3 className="size-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleFavorite(place.id)}
              aria-label={isFav ? 'Убрать из избранного' : 'Добавить в избранное'}
              className={`inline-flex size-10 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                isFav
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-border bg-card text-foreground hover:border-foreground'
              }`}
            >
              <Heart
                className={`size-4 ${isFav ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть историю"
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 overflow-y-auto px-5 pt-6 pb-16 sm:px-7">
          <div className="mb-2 flex items-center gap-1.5 font-mono text-xs font-medium text-muted-foreground">
            <MapPin className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span>{place.address}</span>
          </div>

          <h2 className="font-display text-3xl leading-[1.08] font-semibold tracking-tight text-foreground sm:text-4xl">
            {place.title}
          </h2>

          {/* Photo Block with Today / Archive switcher when both photos are uploaded */}
          <div className="mt-5">
            {hasAnyImg && activeImgSrc ? (
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-border bg-muted">
                <img
                  key={`${place.id}-${photoEra}`}
                  src={activeImgSrc}
                  alt={`${place.title} — ${showingHistoryPhoto ? 'архив' : 'сегодня'}`}
                  decoding="async"
                  style={
                    useSyntheticSepia
                      ? { filter: 'sepia(0.88) contrast(1.06) brightness(0.92)' }
                      : undefined
                  }
                  className="size-full object-cover"
                />
                {hasBothImgs ? (
                  <div className="absolute right-3 bottom-3 inline-flex rounded-full border border-white/25 bg-black/60 p-1 backdrop-blur-sm">
                    <button
                      type="button"
                      onClick={() => setPhotoEra('today')}
                      className={`cursor-pointer rounded-full px-3 py-1 font-mono text-[11px] font-semibold transition-colors ${
                        photoEra === 'today'
                          ? 'bg-white text-foreground'
                          : 'text-white/85 hover:text-white'
                      }`}
                    >
                      Сегодня
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoEra('history')}
                      className={`cursor-pointer rounded-full px-3 py-1 font-mono text-[11px] font-semibold transition-colors ${
                        photoEra === 'history'
                          ? 'bg-white text-foreground'
                          : 'text-white/85 hover:text-white'
                      }`}
                    >
                      Архив
                    </button>
                  </div>
                ) : (
                  <span className="absolute right-3 bottom-3 rounded-full bg-black/60 px-2.5 py-1 font-mono text-[10px] font-semibold text-white backdrop-blur-sm">
                    {hasHistoryImg && !hasTodayImg ? 'Архивный снимок' : 'Сегодня · 2027'}
                  </span>
                )}
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-primary px-3 py-1 font-mono text-xs font-semibold text-primary-foreground">
                    {place.history?.period || 'Хроника города'}
                  </span>
                  <img
                    src={getMarkerIcon(place.category)}
                    alt=""
                    className="size-10 opacity-90"
                  />
                </div>
                <div className="mt-7 flex items-end justify-between gap-3">
                  <div>
                    <div className="font-mono text-xs text-muted-foreground">
                      Карточка объекта
                    </div>
                    <div className="mt-1 font-display text-2xl font-semibold text-foreground">
                      {place.shortTitle || place.title}
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openPlaceModal(place);
                      }}
                      className="shrink-0 cursor-pointer rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-foreground"
                    >
                      + Добавить фото
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 3 Clean Separate Blocks: Today · Archive · Events */}
          <div className="mt-6 grid grid-cols-1 gap-3.5">
            {/* 1. Today / Contemporary history */}
            <section
              className={`rounded-2xl border p-4 ${
                currentLayer === 'today'
                  ? 'border-foreground/40 bg-card shadow-xs'
                  : 'border-border bg-card'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-foreground" aria-hidden="true" />
                  <span className="font-mono text-xs font-bold text-foreground">
                    Сегодня · 2027
                  </span>
                </div>
                <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                  Современность
                </span>
              </div>

              <p className="mt-2.5 text-sm leading-relaxed text-foreground/90">
                {place.today?.desc?.trim()
                  ? place.today.desc
                  : 'Современное культурное пространство Челябинска — точка притяжения для прогулок и знакомства с городом в 2027 году.'}
              </p>
            </section>

            {/* 2. Archive / What was before */}
            <section
              className={`rounded-2xl border p-4 ${
                currentLayer === 'history'
                  ? 'border-accent/55 bg-card shadow-xs'
                  : 'border-border bg-card'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <History className="size-4 text-accent" aria-hidden="true" />
                  <span className="font-mono text-xs font-bold text-accent">
                    {place.history?.period
                      ? `Что было раньше · Архив (${place.history.period})`
                      : 'Что было раньше · Архив'}
                  </span>
                </div>
              </div>

              <p className="mt-2.5 text-sm leading-relaxed text-foreground/90">
                {place.history?.desc?.trim()
                  ? place.history.desc
                  : 'Историческая справка об этом месте пополняется краеведами и жителями города.'}
              </p>
            </section>

            {/* 3. Dedicated Events Block (separate from Today & Archive) */}
            <section className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="size-4 text-accent" aria-hidden="true" />
                  <span className="font-mono text-xs font-bold text-foreground">
                    Мероприятия
                  </span>
                  {events.length > 0 && (
                    <span className="rounded-full bg-accent/12 px-2 py-0.5 font-mono text-[10px] font-bold text-accent tabular-nums">
                      {events.length}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/afisha');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold text-accent hover:underline"
                >
                  <span>Вся афиша</span>
                  <ArrowUpRight className="size-3" aria-hidden="true" />
                </button>
              </div>

              {events.length > 0 ? (
                <div className="mt-3 flex flex-col gap-2.5">
                  {events.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate(`/afisha?event=${encodeURIComponent(ev.id)}`);
                      }}
                      className="group flex w-full cursor-pointer items-start gap-3 rounded-xl border border-border bg-background/80 p-3 text-left transition-colors hover:border-foreground/45 hover:bg-background"
                    >
                      {ev.image && (
                        <img
                          src={apiUrl(ev.image)}
                          alt=""
                          className="size-14 shrink-0 rounded-lg border border-border object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1 font-semibold text-accent tabular-nums">
                            <Clock className="size-3" aria-hidden="true" />
                            {formatDate(ev.date)} · {formatTime(ev.date)}
                          </span>
                          <span>·</span>
                          <span>{AFISHA_CATEGORY_LABELS[ev.category] || ev.category}</span>
                        </div>
                        <div className="mt-1 text-sm font-bold text-foreground group-hover:text-accent">
                          {ev.title}
                        </div>
                        {ev.description && (
                          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {ev.description}
                          </p>
                        )}
                        <div className="mt-1.5 flex items-center justify-between text-[11px]">
                          <span className="font-mono font-semibold text-foreground/80">
                            {ev.price || 'Вход свободный'}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-semibold text-accent">
                            Подробнее
                            <ArrowUpRight className="size-3" aria-hidden="true" />
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                  Ближайших мероприятий на этой площадке пока нет. Новые события появляются здесь
                  автоматически после публикации в афише.
                </p>
              )}
            </section>
          </div>
        </div>

        <GradualBlur position="bottom" height="3.25rem" colorVar="var(--background)" />
      </aside>
    </div>
  );
}

export default StoryDrawer;
