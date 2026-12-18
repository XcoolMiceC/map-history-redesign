import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Map, ObjectManager, Polyline, YMaps, ZoomControl } from '@pbe/react-yandex-maps';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Compass,
  Heart,
  Layers,
  List,
  MapPin,
  MapPinPlus,
  PanelLeftOpen,
  Route as RouteIcon,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '@/context';
import type { LayerKey, Place, Route as CulturalRoute } from '@/types';
import { api } from '@/api';
import { debounce, showToast } from '@/utils';
import { getCategoryLabel, getMarkerIcon, MAP_FILTERS } from '@/lib/markers';
import { ImageCompare } from '@/components/ui/ImageCompare';
import {
  EraTimelineScrubber,
  type DecadeStop,
} from '@/components/effects/EraTimelineScrubber';
import { GradualBlur } from '@/components/effects/GradualBlur';
import { ScrollJourneyLine } from '@/components/effects/ScrollJourneyLine';

const StoryDrawer = lazy(() =>
  import('@/components/StoryDrawer').then((m) => ({ default: m.StoryDrawer })),
);

type SheetMode = 'collapsed' | 'list' | 'detail';

const INITIAL_CENTER: [number, number] = [55.1644, 61.4065];

export function MapPage() {
  const {
    places,
    currentPlaceId,
    selectPlace,
    currentLayer,
    setLayer,
    activeYear,
    setActiveYear,
    activeFilter,
    setFilter,
    focusPlace,
    setFocusPlace,
    favorites,
    toggleFavorite,
    openPlaceModal,
    user,
  } = useApp();

  const location = useLocation();
  const reduced = useReducedMotion();

  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Place[] | null>(null);
  const [mapInstance, setMapInstance] = useState<ymaps.Map | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [objectManager, setObjectManager] = useState<any>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [route, setRoute] = useState<CulturalRoute | null>(null);
  const [storyOpen, setStoryOpen] = useState(false);
  const [storyMounted, setStoryMounted] = useState(false);
  const [sheetMode, setSheetMode] = useState<SheetMode>('collapsed');
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);

  const coordsTextRef = useRef<HTMLSpanElement>(null);
  const routeScrollRef = useRef<HTMLDivElement>(null);

  const currentPlace = useMemo(
    () => places.find((p) => p.id === currentPlaceId) ?? null,
    [places, currentPlaceId],
  );

  const isHistory = currentLayer === 'history';
  const activeColor = isHistory ? '#b3261e' : '#1c1a17';

  // Open route drawer automatically if navigated from RoutesPage with openRoute state
  useEffect(() => {
    const state = location.state as { openRoute?: boolean } | null;
    if (state?.openRoute) {
      selectPlace(null);
      setRouteOpen(true);
    }
  }, [location.state, selectPlace]);

  useEffect(() => {
    if (currentPlaceId) {
      setSheetMode('detail');
    }
  }, [currentPlaceId]);

  useEffect(() => {
    if (routeOpen && !route) {
      void api.routes.getById('family').then((r) => {
        if (r.ok) setRoute(r.data);
      });
    }
  }, [routeOpen, route]);

  useEffect(() => {
    const handler = debounce(async () => {
      if (!search.trim()) {
        setSearchResults(null);
        return;
      }
      const category = activeFilter === 'all' ? null : activeFilter;
      const result = await api.places.getAll(category, search);
      if (result.ok) setSearchResults(result.data);
    }, 280);
    handler();
  }, [search, activeFilter]);

  const displayedPlaces = searchResults ?? places;

  useEffect(() => {
    if (focusPlace && mapInstance) {
      mapInstance.setCenter(focusPlace.coords, 16, { duration: 400 });
      if (coordsTextRef.current) {
        coordsTextRef.current.textContent = `${focusPlace.coords[0].toFixed(4)}° N · ${focusPlace.coords[1].toFixed(4)}° E`;
      }
      setFocusPlace(null);
    }
  }, [focusPlace, mapInstance, setFocusPlace]);

  useEffect(() => {
    if (!mapInstance) return;
    let rafId = 0;
    const onBoundsChange = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const c = mapInstance.getCenter();
        if (Array.isArray(c) && c.length >= 2 && coordsTextRef.current) {
          coordsTextRef.current.textContent = `${c[0].toFixed(4)}° N · ${c[1].toFixed(4)}° E`;
        }
      });
    };
    mapInstance.events.add('boundschange', onBoundsChange);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      mapInstance.events.remove('boundschange', onBoundsChange);
    };
  }, [mapInstance]);

  useEffect(() => {
    if (!mapInstance) return;
    const handler = (e: object | ymaps.IEvent) => {
      if (!user) {
        showToast('Войдите в аккаунт, чтобы поставить свою метку');
        return;
      }
      const coords = (e as ymaps.MapEvent).get('coords');
      openPlaceModal({
        id: 'new',
        type: 'user',
        category: 'other',
        title: '',
        shortTitle: '',
        address: '',
        coords,
        today: { desc: '' },
        history: { desc: '' },
      });
    };
    mapInstance.events.add('click', handler);
    return () => {
      mapInstance.events.remove('click', handler);
    };
  }, [mapInstance, user, openPlaceModal]);

  const features = useMemo(() => {
    return displayedPlaces.map((place) => {
      const selected = place.id === currentPlaceId;
      return {
        type: 'Feature',
        id: place.id,
        geometry: {
          type: 'Point',
          coordinates: place.coords,
        },
        properties: {
          placeId: place.id,
          hintContent: place.shortTitle || place.title,
        },
        options: {
          iconLayout: 'default#image',
          iconImageHref: getMarkerIcon(place.category),
          iconImageSize: selected ? [56, 56] : [46, 46],
          iconImageOffset: selected ? [-28, -56] : [-23, -46],
        },
      };
    });
  }, [displayedPlaces, currentPlaceId]);

  useEffect(() => {
    if (!objectManager) return;
    const handleClick = (e: ymaps.IEvent) => {
      const objectId = e.get('objectId');
      if (objectId === undefined || objectId === null) return;
      const place = places.find((p) => String(p.id) === String(objectId));
      if (!place) return;
      setRouteOpen(false);
      selectPlace(place.id);
      mapInstance?.setCenter(place.coords, 16, { duration: 360 });
    };
    objectManager.objects.events.add('click', handleClick);
    return () => {
      objectManager.objects.events.remove('click', handleClick);
    };
  }, [objectManager, places, selectPlace, mapInstance]);

  const routePolylineCoords = useMemo<[number, number][]>(() => {
    if (!routeOpen || !route) return [];
    const seenCoords: [number, number][] = [];
    for (const stop of route.stops) {
      const p = places.find((item) => item.id === stop.placeId);
      if (p) {
        const last = seenCoords[seenCoords.length - 1];
        if (!last || last[0] !== p.coords[0] || last[1] !== p.coords[1]) {
          seenCoords.push(p.coords);
        }
      }
    }
    if (seenCoords.length === 2) {
      const theatre = places.find((item) => item.id === 'theatre');
      if (theatre) seenCoords.unshift(theatre.coords);
    }
    return seenCoords;
  }, [routeOpen, route, places]);

  const handleSelectPlace = (place: Place) => {
    setRouteOpen(false);
    selectPlace(place.id);
    mapInstance?.setCenter(place.coords, 16, { duration: 380 });
  };

  const handleDecadeSelect = (stop: DecadeStop, origin?: { x: number; y: number }) => {
    setActiveYear(stop.year, origin);
  };

  const handleFavoriteClick = (placeId: string) => {
    const adding = !favorites.includes(placeId);
    toggleFavorite(placeId);
    if (adding) {
      setHeartBurstId(placeId);
      window.setTimeout(() => setHeartBurstId(null), 550);
    }
  };

  const layerData = currentPlace ? currentPlace[currentLayer as LayerKey] : null;
  const hasTodayImg = !!currentPlace?.images?.today;
  const hasHistoryImg = !!currentPlace?.images?.history;
  const hasAnyImg = hasTodayImg || hasHistoryImg;

  return (
    <main
      id="main-content"
      className="relative h-full w-full flex-1 overflow-hidden"
      aria-label="Интерактивная карта «Культурный Челябинск 2027»"
    >
      {/* 1. Full-Bleed Yandex Map Canvas with Smooth Sepia Archive Transition */}
      <div className="map-canvas-wrap">
        <YMaps query={{ apikey: '', lang: 'ru_RU' }}>
          <Map
            defaultState={{ center: INITIAL_CENTER, zoom: 14 }}
            instanceRef={(map) => setMapInstance(map)}
            width="100%"
            height="100%"
            options={{ suppressMapOpenBlock: true }}
          >
            <ObjectManager
              instanceRef={setObjectManager}
              features={features}
              options={{
                clusterize: false,
                geoObjectOpenBalloonOnClick: false,
              }}
              objects={{ preset: 'islands#icon' }}
            />

            {routeOpen && routePolylineCoords.length >= 2 && (
              <Polyline
                geometry={routePolylineCoords}
                options={{
                  strokeColor: activeColor,
                  strokeWidth: 5,
                  strokeOpacity: 0.9,
                  strokeStyle: 'shortdash',
                }}
              />
            )}

            <ZoomControl options={{ size: 'small', position: { right: 16, bottom: 72 } }} />
          </Map>
        </YMaps>
      </div>

      {/* 2. Bottom-Right Coordinates & Era Telemetry Pill (XL Desktop) */}
      <div className="pointer-events-none fixed right-4 bottom-7 z-20 hidden items-center xl:flex">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-border bg-card/96 px-3.5 py-1.5 shadow-[0_10px_28px_-10px_rgba(28,26,23,0.18)] backdrop-blur-[8px]">
          <span
            className="inline-block size-2 rounded-full transition-colors duration-300"
            style={{ backgroundColor: activeColor }}
          />
          <span
            ref={coordsTextRef}
            className="font-mono text-[10.5px] font-semibold tracking-wider text-foreground tabular-nums"
          >
            {INITIAL_CENTER[0].toFixed(4)}° N · {INITIAL_CENTER[1].toFixed(4)}° E
          </span>
          <span className="h-3 w-px bg-border" aria-hidden="true" />
          <span className="font-mono text-[10px] font-medium tracking-[0.1em] text-muted-foreground uppercase">
            {isHistory ? `Архив · ${activeYear}` : '2027'}
          </span>
        </div>
      </div>

      {/* 3. Desktop Left Collapsible Island (lg+ >= 1024px) */}
      <div className="pointer-events-none fixed top-[96px] bottom-5 left-4 z-30 hidden lg:flex">
        <AnimatePresence mode="wait" initial={false}>
          {sidebarCollapsed ? (
            <motion.button
              key="sidebar-expand"
              type="button"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: reduced ? 0 : 0.22 }}
              onClick={() => setSidebarCollapsed(false)}
              className="pointer-events-auto inline-flex h-11 cursor-pointer items-center gap-2 self-start rounded-full border border-border bg-card/96 px-4 text-xs font-bold text-foreground shadow-lg backdrop-blur-[8px] transition-colors hover:border-foreground/50"
            >
              <PanelLeftOpen className="size-4 text-accent" aria-hidden="true" />
              <span>Список мест ({displayedPlaces.length})</span>
            </motion.button>
          ) : (
            <motion.aside
              key="sidebar-panel"
              initial={reduced ? { opacity: 0 } : { opacity: 0, x: -20 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24 }}
              transition={{ duration: reduced ? 0 : 0.28, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Поиск и список культурных мест"
              className="pointer-events-auto flex w-[296px] flex-col overflow-hidden rounded-3xl border border-border bg-card/98 shadow-[0_20px_48px_-16px_rgba(28,26,23,0.22)] backdrop-blur-[8px] [contain:layout_paint] xl:w-[332px]"
            >
              <div className="flex items-center gap-2 border-b border-border/80 p-3.5">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Поиск мест и событий..."
                    aria-label="Поиск по местам и событиям"
                    className="min-h-[40px] w-full rounded-xl border border-border bg-background py-2 pr-8 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Очистить поиск"
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(true)}
                  title="Свернуть панель"
                  aria-label="Свернуть панель мест"
                  className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:border-foreground/50 hover:text-foreground"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
              </div>

              <div
                className="flex flex-wrap gap-1.5 px-3.5 pt-3 pb-2"
                role="group"
                aria-label="Фильтр мест по категории"
              >
                {MAP_FILTERS.map((f) => {
                  const active = activeFilter === f.value;
                  return (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => setFilter(f.value)}
                      className={`min-h-[34px] cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                          : 'border-border bg-background text-foreground hover:border-foreground/45'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between px-4 py-1.5">
                <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase tabular-nums">
                  Точки на карте · {displayedPlaces.length}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {isHistory ? 'Архив' : '2027'}
                </span>
              </div>

              <div className="relative flex-1 overflow-hidden">
                <div className="flex h-full flex-col gap-1.5 overflow-y-auto px-3 pt-1 pb-10">
                  {displayedPlaces.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-background/60 px-4 py-8 text-center">
                      <Compass className="mb-2 size-6 text-muted-foreground" />
                      <div className="text-sm font-semibold text-foreground">Ничего не найдено</div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Попробуйте другой запрос или сбросьте фильтр.
                      </p>
                    </div>
                  ) : (
                    displayedPlaces.map((place) => {
                      const active = place.id === currentPlaceId;
                      const badge = isHistory ? place.history?.badge : place.today?.badge;
                      return (
                        <button
                          key={place.id}
                          type="button"
                          onClick={() => handleSelectPlace(place)}
                          className={`group flex w-full cursor-pointer items-start gap-3 rounded-2xl border p-2.5 text-left transition-colors ${
                            active
                              ? 'border-accent bg-background shadow-xs'
                              : 'border-transparent bg-transparent hover:border-border hover:bg-background/70'
                          }`}
                        >
                          <img
                            src={getMarkerIcon(place.category)}
                            alt=""
                            className="mt-0.5 size-8 shrink-0 transition-transform duration-200 group-hover:scale-105"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[13.5px] font-bold text-foreground">
                              {place.shortTitle || place.title}
                            </div>
                            <div className="truncate text-[11.5px] text-muted-foreground">
                              {place.address}
                            </div>
                            {badge && (
                              <span
                                className={`mt-1.5 inline-block rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                  isHistory
                                    ? 'bg-accent/12 text-accent'
                                    : 'bg-muted text-foreground'
                                }`}
                              >
                                {badge}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
                <GradualBlur position="bottom" height="2.75rem" strength={1.2} />
              </div>

              <div className="shrink-0 border-t border-border/80 bg-primary p-4 text-primary-foreground">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white/90 uppercase">
                    <RouteIcon className="size-3" aria-hidden="true" />
                    Маршрут месяца
                  </span>
                  <span className="font-mono text-[10px] text-white/70">3–4 ч</span>
                </div>
                <div className="mt-2 font-display text-xl leading-tight font-semibold text-white">
                  Молодая семья с ребёнком
                </div>
                <div className="mt-0.5 text-xs text-white/75">
                  Бесплатно / до 500 ₽ · 3 остановки на карте
                </div>
                <button
                  type="button"
                  onClick={() => {
                    selectPlace(null);
                    setRouteOpen(true);
                  }}
                  className="mt-3 inline-flex min-h-[40px] w-full cursor-pointer items-center justify-between rounded-full bg-white/14 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/24"
                >
                  <span>Открыть маршрут и линию</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* 4. Desktop Right Floating Landmark Card with ImageCompare (lg+) */}
      <AnimatePresence>
        {currentPlace && !routeOpen && (
          <motion.article
            key={currentPlace.id}
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.98 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: 20, scale: 0.98 }}
            transition={{ duration: reduced ? 0 : 0.28, ease: [0.16, 1, 0.3, 1] }}
            aria-label={currentPlace.title}
            className="fixed top-[96px] right-4 z-30 hidden max-h-[calc(100dvh-176px)] w-[336px] flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-[0_22px_54px_-16px_rgba(28,26,23,0.26)] [contain:layout_paint] lg:flex xl:w-[372px]"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/70 px-3.5 py-2.5">
              <div
                className="grid flex-1 grid-cols-2 rounded-full bg-muted p-0.5"
                role="tablist"
                aria-label="Слой времени карточки"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isHistory}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setLayer('today', {
                      x: rect.left + rect.width / 2,
                      y: rect.top + rect.height / 2,
                    });
                  }}
                  className={`min-h-[34px] cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold transition-all ${
                    !isHistory
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Сегодня · 2027
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isHistory}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setLayer('history', {
                      x: rect.left + rect.width / 2,
                      y: rect.top + rect.height / 2,
                    });
                  }}
                  className={`min-h-[34px] cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold transition-all ${
                    isHistory
                      ? 'bg-accent text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Что было раньше
                </button>
              </div>

              <button
                type="button"
                onClick={() => selectPlace(null)}
                aria-label="Закрыть карточку места"
                className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:border-foreground/50 hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {hasAnyImg ? (
                <div className="mb-3.5">
                  <ImageCompare
                    key={`${currentPlace.id}-${currentLayer}`}
                    beforeSrc={currentPlace.images?.history || currentPlace.images?.today || ''}
                    afterSrc={currentPlace.images?.today || currentPlace.images?.history || ''}
                    beforeAlt={`${currentPlace.title} — архив`}
                    afterAlt={`${currentPlace.title} — 2027`}
                    beforeLabel={currentPlace.history?.period || '1903 · Архив'}
                    afterLabel={currentPlace.today?.badge || '2027 · Сейчас'}
                    beforeFilter={
                      !hasHistoryImg
                        ? 'sepia(0.88) contrast(1.06) brightness(0.92)'
                        : undefined
                    }
                    defaultPosition={isHistory ? 74 : 28}
                    aspectClassName="aspect-[16/10]"
                  />
                </div>
              ) : (
                <div className="mb-3.5 flex items-center justify-between rounded-2xl border border-border bg-background p-3.5">
                  <div>
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold text-primary-foreground"
                      style={{ backgroundColor: activeColor }}
                    >
                      {layerData?.badge || (isHistory ? 'Архив' : '2027')}
                    </span>
                    <div className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                      {getCategoryLabel(currentPlace.category)}
                    </div>
                  </div>
                  <img
                    src={getMarkerIcon(currentPlace.category)}
                    alt=""
                    className="size-11"
                  />
                </div>
              )}

              <h2 className="font-display text-2xl leading-[1.12] font-semibold tracking-tight text-foreground">
                {currentPlace.title}
              </h2>

              <div className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                <MapPin className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
                <span>{currentPlace.address}</span>
              </div>

              <p className="mt-3 text-[13.5px] leading-relaxed text-foreground/85">
                {layerData?.desc ||
                  'Откройте историю места, чтобы узнать больше об этой точке Челябинска.'}
              </p>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStoryMounted(true);
                    setStoryOpen(true);
                  }}
                  className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm transition-[opacity,transform] hover:opacity-92 active:scale-[0.98]"
                  style={{ backgroundColor: activeColor }}
                >
                  <BookOpen className="size-3.5" aria-hidden="true" />
                  <span>Читать историю</span>
                </button>

                <motion.button
                  type="button"
                  whileTap={reduced ? undefined : { scale: 0.86 }}
                  onClick={() => handleFavoriteClick(currentPlace.id)}
                  aria-label={
                    favorites.includes(currentPlace.id) ? 'Убрать из избранного' : 'В избранное'
                  }
                  className={`relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border transition-colors ${
                    favorites.includes(currentPlace.id)
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-border bg-background text-foreground hover:border-foreground'
                  }`}
                >
                  {heartBurstId === currentPlace.id && !reduced && (
                    <motion.span
                      initial={{ scale: 0.5, opacity: 0.9 }}
                      animate={{ scale: 2.1, opacity: 0 }}
                      transition={{ duration: 0.45 }}
                      className="pointer-events-none absolute inset-0 rounded-full border-2 border-accent"
                    />
                  )}
                  <Heart
                    className={`size-4 ${favorites.includes(currentPlace.id) ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </motion.button>
              </div>
            </div>
          </motion.article>
        )}
      </AnimatePresence>

      {/* 5. Cultural Route Drawer with ScrollJourneyLine + Live Yandex Polyline */}
      <AnimatePresence>
        {routeOpen && (
          <motion.aside
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: 28 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: 28 }}
            transition={{ duration: reduced ? 0 : 0.28, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Карточка культурного маршрута"
            className="fixed top-[96px] right-3 bottom-5 z-40 flex w-[min(392px,calc(100vw-24px))] flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl [contain:layout_paint] sm:right-4 lg:bottom-20"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border p-4">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-accent uppercase">
                  <Sparkles className="size-3" aria-hidden="true" />
                  <span>Линия маршрута на карте</span>
                </div>
                <h3 className="mt-1.5 font-display text-2xl font-semibold text-foreground">
                  {route?.title || 'Культурный маршрут'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRouteOpen(false)}
                aria-label="Закрыть маршрут"
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-border bg-background text-foreground hover:border-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-border/70 px-4 py-3">
              <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                {route?.audience || 'Семья с детьми'}
              </span>
              <span className="rounded-full border border-border bg-background px-3 py-1 font-mono text-xs font-medium text-foreground">
                {route?.duration || '3–4 ч'}
              </span>
              <span className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
                {route?.budget || 'Бесплатно / до 500 ₽'}
              </span>
            </div>

            <div ref={routeScrollRef} className="relative flex-1 overflow-y-auto px-4 py-4">
              <div className="relative pl-8">
                <ScrollJourneyLine containerRef={routeScrollRef} accentColor={activeColor} />

                <div className="flex flex-col gap-3">
                  {route?.stops.map((stop) => (
                    <button
                      key={stop.num}
                      type="button"
                      onClick={() => {
                        const target = places.find((p) => p.id === stop.placeId);
                        selectPlace(stop.placeId);
                        if (target) {
                          mapInstance?.setCenter(target.coords, 16, { duration: 380 });
                        }
                      }}
                      className="group relative flex w-full cursor-pointer flex-col rounded-2xl border border-border bg-background p-3.5 text-left transition-all hover:border-accent hover:shadow-xs"
                    >
                      <span
                        className="absolute top-3.5 -left-[33px] grid size-6 place-items-center rounded-full font-mono text-[11px] font-bold text-primary-foreground shadow-xs"
                        style={{ backgroundColor: activeColor }}
                      >
                        {stop.num}
                      </span>
                      <div className="text-sm font-bold text-foreground group-hover:text-accent">
                        {stop.title}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {stop.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* 6. Desktop Bottom-Center Era Timeline Scrubber */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 hidden justify-center px-4 lg:flex">
        <EraTimelineScrubber activeYear={activeYear} onSelectYear={handleDecadeSelect} />
      </div>

      {/* 7. Mobile & Tablet Swipeable Bottom Sheet (< 1024px) */}
      <div className="pointer-events-none fixed inset-x-2.5 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 sm:inset-x-4 lg:hidden">
        <motion.section
          layout
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={0.18}
          onDragEnd={(_, info) => {
            if (info.offset.y < -36) {
              setSheetMode(currentPlace ? 'detail' : 'list');
            } else if (info.offset.y > 36) {
              setSheetMode('collapsed');
            }
          }}
          aria-label="Мобильная панель мест на карте"
          className="pointer-events-auto flex flex-col overflow-hidden rounded-3xl border border-border bg-card/98 shadow-[0_18px_46px_-14px_rgba(28,26,23,0.3)] backdrop-blur-[8px] [contain:layout_paint]"
        >
          <div className="flex flex-col items-center px-3 pt-2 pb-2.5">
            <span aria-hidden="true" className="mb-2 h-1 w-10 rounded-full bg-border" />
            <div className="flex w-full items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setSheetMode((m) =>
                    m === 'collapsed' ? (currentPlace ? 'detail' : 'list') : 'collapsed',
                  )
                }
                className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
              >
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-full text-primary-foreground"
                  style={{ backgroundColor: activeColor }}
                >
                  {sheetMode === 'detail' && currentPlace ? (
                    <MapPin className="size-4" />
                  ) : (
                    <List className="size-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-foreground">
                    {currentPlace && sheetMode !== 'list'
                      ? currentPlace.shortTitle || currentPlace.title
                      : `Места на карте · ${displayedPlaces.length}`}
                  </div>
                  <div className="truncate font-mono text-[10px] text-muted-foreground">
                    {isHistory ? `Архив · ${activeYear}` : 'Сегодня · 2027'}
                  </div>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setLayer(isHistory ? 'today' : 'history', {
                      x: rect.left + rect.width / 2,
                      y: rect.top + rect.height / 2,
                    });
                  }}
                  aria-label="Переключить эпоху"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1.5 font-mono text-[11px] font-bold text-foreground"
                >
                  <Clock className="size-3.5 text-accent" />
                  <span>{isHistory ? '2027' : '1903'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openPlaceModal(null)}
                  aria-label="Добавить метку"
                  className="grid size-11 cursor-pointer place-items-center rounded-full border border-border bg-background text-foreground"
                >
                  <MapPinPlus className="size-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSheetMode((m) =>
                      m === 'collapsed' ? (currentPlace ? 'detail' : 'list') : 'collapsed',
                    )
                  }
                  aria-label={sheetMode === 'collapsed' ? 'Развернуть панель' : 'Свернуть панель'}
                  className="grid size-11 cursor-pointer place-items-center rounded-full bg-primary text-primary-foreground"
                >
                  {sheetMode === 'collapsed' ? (
                    <ChevronUp className="size-4" />
                  ) : (
                    <ChevronDown className="size-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {sheetMode !== 'collapsed' && (
              <motion.div
                key={sheetMode}
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.24 }}
                className="max-h-[62dvh] overflow-y-auto border-t border-border/80 px-3.5 pt-3 pb-4"
              >
                {sheetMode === 'detail' && currentPlace ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSheetMode('list')}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                      >
                        <ChevronLeft className="size-4" />
                        <span>Все места</span>
                      </button>

                      <div className="flex items-center gap-1 rounded-full bg-muted p-0.5">
                        <button
                          type="button"
                          onClick={() => setLayer('today')}
                          className={`min-h-[34px] cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold ${
                            !isHistory
                              ? 'bg-primary text-primary-foreground'
                              : 'text-muted-foreground'
                          }`}
                        >
                          2027
                        </button>
                        <button
                          type="button"
                          onClick={() => setLayer('history')}
                          className={`min-h-[34px] cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold ${
                            isHistory
                              ? 'bg-accent text-primary-foreground'
                              : 'text-muted-foreground'
                          }`}
                        >
                          Архив
                        </button>
                      </div>
                    </div>

                    {hasAnyImg && (
                      <ImageCompare
                        key={`mob-${currentPlace.id}-${currentLayer}`}
                        beforeSrc={currentPlace.images?.history || currentPlace.images?.today || ''}
                        afterSrc={currentPlace.images?.today || currentPlace.images?.history || ''}
                        beforeAlt={`${currentPlace.title} — архив`}
                        afterAlt={`${currentPlace.title} — 2027`}
                        beforeLabel={currentPlace.history?.period || '1903'}
                        afterLabel="2027"
                        beforeFilter={
                          !hasHistoryImg
                            ? 'sepia(0.88) contrast(1.06) brightness(0.92)'
                            : undefined
                        }
                        defaultPosition={isHistory ? 74 : 28}
                        aspectClassName="aspect-[16/9]"
                      />
                    )}

                    <div>
                      <h2 className="font-display text-2xl leading-tight font-semibold text-foreground">
                        {currentPlace.title}
                      </h2>
                      <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {currentPlace.address}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-foreground/85">
                        {layerData?.desc || ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStoryMounted(true);
                          setStoryOpen(true);
                        }}
                        className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-primary-foreground"
                        style={{ backgroundColor: activeColor }}
                      >
                        <BookOpen className="size-3.5" />
                        <span>Читать историю</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFavoriteClick(currentPlace.id)}
                        aria-label="Избранное"
                        className={`grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border ${
                          favorites.includes(currentPlace.id)
                            ? 'border-accent bg-accent/10 text-accent'
                            : 'border-border bg-background text-foreground'
                        }`}
                      >
                        <Heart
                          className={`size-4 ${favorites.includes(currentPlace.id) ? 'fill-current' : ''}`}
                        />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <EraTimelineScrubber
                      activeYear={activeYear}
                      onSelectYear={handleDecadeSelect}
                      compact
                      className="shadow-none"
                    />

                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Поиск по местам..."
                        className="min-h-[44px] w-full rounded-xl border border-border bg-background py-2 pr-3 pl-9 text-base text-foreground sm:text-sm"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {MAP_FILTERS.map((f) => (
                        <button
                          key={f.value}
                          type="button"
                          onClick={() => setFilter(f.value)}
                          className={`min-h-[38px] cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold ${
                            activeFilter === f.value
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-background text-foreground'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {displayedPlaces.map((place) => (
                        <button
                          key={place.id}
                          type="button"
                          onClick={() => {
                            handleSelectPlace(place);
                            setSheetMode('detail');
                          }}
                          className="flex min-h-[52px] w-full cursor-pointer items-center gap-3 rounded-2xl border border-border/70 bg-background p-2.5 text-left"
                        >
                          <img src={getMarkerIcon(place.category)} alt="" className="size-8 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-foreground">
                              {place.shortTitle || place.title}
                            </div>
                            <div className="truncate text-[11px] text-muted-foreground">
                              {place.address}
                            </div>
                          </div>
                          <Layers className="size-3.5 shrink-0 text-muted-foreground" />
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSheetMode('collapsed');
                        setRouteOpen(true);
                      }}
                      className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-between rounded-2xl bg-primary px-4 py-3 text-xs font-bold text-primary-foreground"
                    >
                      <span className="flex items-center gap-2">
                        <RouteIcon className="size-4" />
                        <span>Маршрут: Молодая семья (3 точки)</span>
                      </span>
                      <ArrowRight className="size-4" />
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>
      </div>

      {/* 8. Lazy-loaded StoryDrawer */}
      {storyMounted && (
        <Suspense fallback={null}>
          <StoryDrawer
            place={currentPlace}
            open={storyOpen}
            onClose={() => setStoryOpen(false)}
          />
        </Suspense>
      )}
    </main>
  );
}
