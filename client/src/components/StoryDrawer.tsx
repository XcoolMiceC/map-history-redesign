import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Calendar,
  Clock,
  Edit3,
  Heart,
  History,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import type { Place } from '@/types';
import { useApp } from '@/context';
import { ImageCompare } from '@/components/ui/ImageCompare';
import { TextBlurReveal } from '@/components/effects/TextBlurReveal';
import { TiltedCard } from '@/components/effects/TiltedCard';
import {
  InteractiveCardStack,
  type ArchivePostcard,
} from '@/components/effects/InteractiveCardStack';
import { GradualBlur } from '@/components/effects/GradualBlur';
import { getCategoryLabel, getMarkerIcon } from '@/lib/markers';

interface StoryDrawerProps {
  place: Place | null;
  open: boolean;
  onClose: () => void;
}

export function StoryDrawer({ place, open, onClose }: StoryDrawerProps) {
  const {
    currentLayer,
    setLayer,
    favorites,
    toggleFavorite,
    user,
    openPlaceModal,
  } = useApp();
  const reduced = useReducedMotion();
  const [sliderPos, setSliderPos] = useState(50);

  useEffect(() => {
    if (!open) return;
    setSliderPos(currentLayer === 'history' ? 72 : 34);
  }, [open, place?.id, currentLayer]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const postcards = useMemo<ArchivePostcard[]>(() => {
    if (!place) return [];
    const cards: ArchivePostcard[] = [];
    if (place.history?.desc) {
      cards.push({
        id: `${place.id}-hist`,
        year: place.history.period || '1903–1990',
        era: 'history',
        title: `Архив · ${place.shortTitle || place.title}`,
        caption: place.history.desc,
        image: place.images?.history || place.images?.today || null,
      });
    }
    if (place.today?.desc) {
      cards.push({
        id: `${place.id}-today`,
        year: place.today.badge || '2027 · Сегодня',
        era: 'today',
        title: place.today.event?.title
          ? `Событие · «${place.today.event.title}»`
          : `Современность · ${place.shortTitle || place.title}`,
        caption: place.today.desc,
        image: place.images?.today || null,
      });
    }
    cards.push({
      id: `${place.id}-geo`,
      year: `${place.coords[0].toFixed(4)}° N · ${place.coords[1].toFixed(4)}° E`,
      era: currentLayer,
      title: place.address,
      caption: `Категория: ${getCategoryLabel(place.category)}. Отметьте точку в избранном, чтобы вернуться к ней на прогулке по Челябинску.`,
      image: null,
    });
    return cards;
  }, [place, currentLayer]);

  const isFav = place ? favorites.includes(place.id) : false;
  const canEdit =
    !!place &&
    !!user &&
    place.type === 'user' &&
    (place.userId === user.id || user.role === 'admin' || user.role === 'moderator');

  const hasTodayImg = !!place?.images?.today;
  const hasHistoryImg = !!place?.images?.history;
  const hasAnyImg = hasTodayImg || hasHistoryImg;

  return (
    <AnimatePresence>
      {open && place && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`История места: ${place.title}`}
          className="fixed inset-0 z-[75] flex justify-end"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.25 }}
            onClick={onClose}
            className="absolute inset-0 bg-primary/48 backdrop-blur-[4px]"
          />

          <motion.aside
            initial={reduced ? { opacity: 0 } : { x: '100%' }}
            animate={reduced ? { opacity: 1 } : { x: 0 }}
            exit={reduced ? { opacity: 0 } : { x: '100%' }}
            transition={{ type: 'spring', stiffness: 290, damping: 32 }}
            className="relative z-10 flex h-full w-full max-w-[540px] flex-col overflow-hidden border-l border-border bg-background text-foreground shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src={getMarkerIcon(place.category)}
                  alt=""
                  className="size-7 shrink-0"
                />
                <div className="min-w-0">
                  <div className="truncate font-mono text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                    {getCategoryLabel(place.category)}
                  </div>
                  <div className="truncate text-xs font-semibold text-foreground">
                    {place.shortTitle || place.title}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openPlaceModal(place);
                    }}
                    title="Редактировать метку"
                    aria-label="Редактировать метку"
                    className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-foreground"
                  >
                    <Edit3 className="size-4" aria-hidden="true" />
                  </button>
                )}

                <motion.button
                  type="button"
                  whileTap={reduced ? undefined : { scale: 0.88 }}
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
                </motion.button>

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

            <div className="relative flex-1 overflow-y-auto px-5 pt-6 pb-20 sm:px-7">
              <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-[11px] font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5 text-accent" aria-hidden="true" />
                  {place.address}
                </span>
                <span>·</span>
                <span className="tabular-nums">
                  {place.coords[0].toFixed(4)}° N, {place.coords[1].toFixed(4)}° E
                </span>
              </div>

              <TextBlurReveal
                key={place.id}
                text={place.title}
                as="h2"
                className="font-display text-3xl leading-[1.08] font-semibold tracking-tight text-foreground sm:text-4xl"
              />

              <div className="mt-5">
                {hasAnyImg ? (
                  <div className="flex flex-col gap-2.5">
                    <ImageCompare
                      beforeSrc={place.images?.history || place.images?.today || ''}
                      afterSrc={place.images?.today || place.images?.history || ''}
                      beforeAlt={`${place.title} — архив`}
                      afterAlt={`${place.title} — сегодня`}
                      beforeLabel={place.history?.period || '1903 · Архив'}
                      afterLabel={place.today?.badge || '2027 · Сейчас'}
                      beforeFilter={
                        !hasHistoryImg
                          ? 'sepia(0.88) contrast(1.06) brightness(0.92)'
                          : undefined
                      }
                      position={sliderPos}
                      onPositionChange={setSliderPos}
                      aspectClassName="aspect-[16/10]"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                        Потяните ползунок времени
                      </span>
                      <div className="flex items-center gap-1">
                        {[
                          { label: 'Архив', pos: 92 },
                          { label: '50 / 50', pos: 50 },
                          { label: '2027', pos: 8 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setSliderPos(preset.pos)}
                            className="min-h-[34px] cursor-pointer rounded-full border border-border bg-card px-3 py-1 font-mono text-[10px] font-semibold text-foreground transition-colors hover:border-foreground"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <TiltedCard>
                    <div className="relative flex flex-col justify-between bg-card p-6">
                      <div className="flex items-center justify-between">
                        <span className="rounded-full bg-primary px-3 py-1 font-mono text-[10px] font-semibold text-primary-foreground uppercase">
                          {place.history?.period || 'Хроника города'}
                        </span>
                        <img
                          src={getMarkerIcon(place.category)}
                          alt=""
                          className="size-10 opacity-90"
                        />
                      </div>
                      <div className="mt-8">
                        <div className="font-mono text-[11px] text-muted-foreground">
                          Архивный паспорт объекта
                        </div>
                        <div className="mt-1 font-display text-2xl font-semibold text-foreground">
                          {place.shortTitle || place.title}
                        </div>
                      </div>
                    </div>
                  </TiltedCard>
                )}
              </div>

              <div className="mt-6 grid grid-cols-1 gap-3.5">
                <section
                  className={`rounded-2xl border p-4 transition-colors ${
                    currentLayer === 'today'
                      ? 'border-foreground/40 bg-card shadow-xs'
                      : 'border-border bg-card'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="size-4 text-foreground" aria-hidden="true" />
                      <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-foreground uppercase">
                        Сегодня · 2027
                      </span>
                    </div>
                    {currentLayer !== 'today' && (
                      <button
                        type="button"
                        onClick={() => setLayer('today')}
                        className="cursor-pointer font-mono text-[11px] font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground"
                      >
                        Включить слой
                      </button>
                    )}
                  </div>

                  {place.today?.event && (
                    <div className="mt-2.5 inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground">
                      <Calendar className="size-3.5 text-accent" aria-hidden="true" />
                      <span>
                        {place.today.event.title}
                        {place.today.event.date ? ` · ${place.today.event.date}` : ''}
                        {place.today.event.time ? ` в ${place.today.event.time}` : ''}
                      </span>
                    </div>
                  )}

                  <p className="mt-2.5 text-sm leading-relaxed text-foreground/90">
                    {place.today?.desc ||
                      'Современное культурное пространство Челябинска — точка притяжения в год Культурной столицы 2027.'}
                  </p>
                </section>

                <section
                  className={`rounded-2xl border p-4 transition-colors ${
                    currentLayer === 'history'
                      ? 'border-accent/55 bg-card shadow-xs'
                      : 'border-border bg-card'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <History className="size-4 text-accent" aria-hidden="true" />
                      <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-accent uppercase">
                        {place.history?.period
                          ? `Архив · ${place.history.period}`
                          : 'Что было раньше'}
                      </span>
                    </div>
                    {currentLayer !== 'history' && (
                      <button
                        type="button"
                        onClick={() => setLayer('history')}
                        className="cursor-pointer font-mono text-[11px] font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground"
                      >
                        Включить архив
                      </button>
                    )}
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-foreground/90">
                    {place.history?.desc ||
                      'Историческая справка об этом месте пополняется краеведами и жителями города.'}
                  </p>
                </section>
              </div>

              {postcards.length > 0 && (
                <div className="mt-7 border-t border-border pt-6">
                  <InteractiveCardStack key={place.id} cards={postcards} />
                </div>
              )}

              <div className="mt-7 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setLayer(currentLayer === 'today' ? 'history' : 'today', {
                      x: rect.left + rect.width / 2,
                      y: rect.top + rect.height / 2,
                    });
                  }}
                  className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-92"
                >
                  <Clock className="size-4" aria-hidden="true" />
                  <span>
                    {currentLayer === 'today'
                      ? 'Посмотреть карту в эпохе архива'
                      : 'Вернуть карту в 2027 год'}
                  </span>
                </button>
              </div>
            </div>

            <GradualBlur position="bottom" height="3.25rem" colorVar="var(--background)" />
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

export default StoryDrawer;
