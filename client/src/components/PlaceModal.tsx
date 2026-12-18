import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Map, Placemark, YMaps } from '@pbe/react-yandex-maps';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crosshair,
  Globe,
  History,
  ImagePlus,
  Loader2,
  MapPin,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '@/context';
import { api, type PlacePayload } from '@/api';
import type { Place } from '@/types';
import { showToast } from '@/utils';
import { PLACE_CATEGORIES } from '@/lib/markers';

const DEFAULT_COORDS: [number, number] = [55.1644, 61.4026];

const ABBREVIATIONS: [RegExp, string][] = [
  [/^улица\s+/i, 'ул. '],
  [/\s+улица$/i, ' ул.'],
  [/^проспект\s+/i, 'пр-т '],
  [/\s+проспект$/i, ' пр-т'],
  [/^переулок\s+/i, 'пер. '],
  [/\s+переулок$/i, ' пер.'],
  [/^бульвар\s+/i, 'б-р '],
  [/^площадь\s+/i, 'пл. '],
  [/\s+площадь$/i, ' пл.'],
];

async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=ru&lat=${lat}&lon=${lon}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = (await res.json()) as {
    display_name?: string;
    address?: Record<string, string>;
  };
  const a = data.address || {};
  let street = a.road || a.pedestrian || a.footway || a.square || '';
  for (const [re, short] of ABBREVIATIONS) street = street.replace(re, short);
  if (street) return a.house_number ? `${street}, ${a.house_number}` : street;
  const name = a.amenity || a.building || a.tourism || a.leisure || a.park;
  if (name) return name;
  return data.display_name
    ? data.display_name.split(',').slice(0, 2).join(',').trim()
    : null;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

interface Props {
  open: boolean;
  place: Place | null;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

const STEPS = [
  { num: 1, title: 'Точка на карте', sub: 'Локация и категория' },
  { num: 2, title: 'Сегодня · 2027', sub: 'Современный слой' },
  { num: 3, title: 'Что было раньше', sub: 'Архив и публикация' },
] as const;

export function PlaceModal({ open, place, onClose, onSaved, onDeleted }: Props) {
  const { user, openAuthModal } = useApp();
  const reduced = useReducedMotion();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [title, setTitle] = useState('');
  const [shortTitle, setShortTitle] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('55.1644');
  const [lon, setLon] = useState('61.4026');
  const [category, setCategory] = useState('other');
  const [descToday, setDescToday] = useState('');
  const [descHistory, setDescHistory] = useState('');
  const [isPublic, setIsPublic] = useState(false);

  const [todayFile, setTodayFile] = useState<File | null>(null);
  const [todayPreview, setTodayPreview] = useState<string | null>(null);
  const [historyFile, setHistoryFile] = useState<File | null>(null);
  const [historyPreview, setHistoryPreview] = useState<string | null>(null);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [coordsSelected, setCoordsSelected] = useState(false);
  const [mapInstance, setMapInstance] = useState<ymaps.Map | null>(null);
  const [addressTouched, setAddressTouched] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [showCoords, setShowCoords] = useState(false);
  const geocodeSeq = useRef(0);

  const isEdit = !!place && place.type === 'user' && place.id.startsWith('user-');
  const mapRef = useCallback((map: ymaps.Map | null) => setMapInstance(map), []);

  const onCoordChange =
    (setter: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setter(e.target.value.replace(',', '.'));

  const fillAddress = useCallback(async (latNum: number, lonNum: number, force = false) => {
    const seq = ++geocodeSeq.current;
    setGeocoding(true);
    try {
      const found = await reverseGeocode(latNum, lonNum);
      if (seq !== geocodeSeq.current) return;
      if (found) {
        setAddress(found);
        if (force) setAddressTouched(false);
      } else if (force) {
        showToast('Не удалось определить адрес для этой точки');
      }
    } catch {
      if (force) showToast('Сервис адресов недоступен, введите адрес вручную');
    } finally {
      if (seq === geocodeSeq.current) setGeocoding(false);
    }
  }, []);

  const pickCoords = useCallback(
    (coords: number[]) => {
      setLat(coords[0].toFixed(6));
      setLon(coords[1].toFixed(6));
      setCoordsSelected(true);
      if (!addressTouched) void fillAddress(coords[0], coords[1]);
    },
    [addressTouched, fillAddress],
  );

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setError('');
    const coords = place?.coords ?? DEFAULT_COORDS;
    setLat(String(coords[0]));
    setLon(String(coords[1]));
    setTitle(place?.title || '');
    setShortTitle(place?.shortTitle || '');
    setAddress(place?.address || '');
    setCategory(place?.category || 'other');
    setDescToday(place?.today?.desc || '');
    setDescHistory(place?.history?.desc || '');
    setIsPublic(place?.isPublic || false);
    setTodayFile(null);
    setHistoryFile(null);
    setTodayPreview(place?.images?.today || null);
    setHistoryPreview(place?.images?.history || null);
    setCoordsSelected(!!place);
    setAddressTouched(!!place?.address);
    setShowCoords(false);
    if (place && !isEdit && !place.address) {
      void fillAddress(coords[0], coords[1]);
    }
  }, [open, place, isEdit, fillAddress]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!mapInstance || step !== 1) return;
    const timer = setTimeout(() => mapInstance.container.fitToViewport(), 120);
    return () => clearTimeout(timer);
  }, [mapInstance, step]);

  useEffect(() => {
    if (!mapInstance) return;
    const latNum = parseFloat(lat);
    const lonNum = parseFloat(lon);
    if (isNaN(latNum) || isNaN(lonNum)) return;
    mapInstance.setCenter([latNum, lonNum], mapInstance.getZoom() < 15 ? 16 : mapInstance.getZoom());
  }, [lat, lon, mapInstance]);

  if (!open) return null;

  if (!user) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Требуется авторизация"
        className="fixed inset-0 z-[90] flex items-center justify-center bg-primary/55 p-4 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-3xl border border-border bg-card p-7 text-center shadow-2xl"
        >
          <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-accent/10 text-accent">
            <MapPin className="size-6" />
          </div>
          <h2 className="font-display text-3xl font-semibold text-foreground">
            Требуется авторизация
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Войдите или создайте аккаунт, чтобы добавлять свои культурные и исторические метки на карту Челябинска.
          </p>
          <div className="mt-6 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex-1 cursor-pointer rounded-full border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground"
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                openAuthModal('login');
              }}
              className="min-h-[44px] flex-1 cursor-pointer rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Войти
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  const validateStep1 = (): boolean => {
    if (!title.trim()) {
      setError('Укажите полное название места');
      return false;
    }
    if (!shortTitle.trim()) {
      setError('Укажите короткое название для подписи на карте');
      return false;
    }
    if (!address.trim()) {
      setError('Укажите адрес или выберите точку на мини-карте');
      return false;
    }
    if (!category) {
      setError('Выберите категорию культурного объекта');
      return false;
    }
    const latNum = parseFloat(lat);
    const lonNum = parseFloat(lon);
    if (isNaN(latNum) || isNaN(lonNum)) {
      setError('Координаты указаны в неверном формате');
      return false;
    }
    setError('');
    return true;
  };

  const goToStep = (next: 1 | 2 | 3) => {
    if (next > 1 && !validateStep1()) return;
    setError('');
    setStep(next);
  };

  const handleFileSelect = async (file: File | undefined, kind: 'today' | 'history') => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Выберите файл изображения (JPG, PNG, WebP)');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (kind === 'today') {
        setTodayFile(file);
        setTodayPreview(dataUrl);
      } else {
        setHistoryFile(file);
        setHistoryPreview(dataUrl);
      }
      setError('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1()) {
      setStep(1);
      return;
    }

    setError('');
    setLoading(true);

    const placeData: PlacePayload = {
      title: title.trim(),
      shortTitle: shortTitle.trim(),
      address: address.trim(),
      lat: parseFloat(lat),
      lon: parseFloat(lon),
      category,
      descriptionToday: descToday.trim(),
      descriptionHistory: descHistory.trim(),
      isPublic,
    };

    try {
      if (todayFile) {
        const dataUrl = await readFileAsDataUrl(todayFile);
        const up = await api.upload(dataUrl);
        if (!up.ok) {
          throw new Error((up.data as { error?: string }).error || 'Ошибка загрузки фото 2027');
        }
        placeData.imageToday = up.data.url;
      }
      if (historyFile) {
        const dataUrl = await readFileAsDataUrl(historyFile);
        const up = await api.upload(dataUrl);
        if (!up.ok) {
          throw new Error((up.data as { error?: string }).error || 'Ошибка загрузки архивного фото');
        }
        placeData.imageHistory = up.data.url;
      }
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
      return;
    }

    const result = isEdit
      ? await api.places.update(place.id, placeData)
      : await api.places.create(placeData);

    setLoading(false);

    if (result.ok) {
      showToast(
        isEdit
          ? 'Изменения сохранены и отправлены на проверку'
          : 'Метка отправлена на проверку — она появится на карте после одобрения',
        5000,
      );
      onSaved();
    } else {
      setError((result.data as { error?: string }).error || 'Ошибка сохранения метки');
    }
  };

  const handleDelete = async () => {
    if (!place) return;
    if (!confirm('Вы уверены, что хотите удалить эту метку?')) return;
    const result = await api.places.delete(place.id);
    if (result.ok) {
      showToast('Метка удалена');
      onDeleted();
    } else {
      setError((result.data as { error?: string }).error || 'Ошибка удаления');
    }
  };

  const markerCoords: [number, number] = [
    parseFloat(lat) || DEFAULT_COORDS[0],
    parseFloat(lon) || DEFAULT_COORDS[1],
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Редактировать метку' : 'Добавить метку на карту'}
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-primary/55 p-3 backdrop-blur-sm sm:p-5"
    >
      <motion.div
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
        animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.25, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-3xl border border-border bg-card text-foreground shadow-2xl"
      >
        <div className="shrink-0 border-b border-border bg-background/80 px-5 py-4 sm:px-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                Шаг {step} из 3 · Карта горожан
              </span>
              <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
                {isEdit ? 'Редактировать метку' : 'Новая культурная метка'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть окно"
              className="grid size-10 cursor-pointer place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {STEPS.map((s) => {
              const active = step === s.num;
              const completed = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => goToStep(s.num)}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition-all ${
                    active
                      ? 'border-accent bg-card shadow-xs'
                      : completed
                        ? 'border-border bg-card/70'
                        : 'border-transparent bg-muted/60 opacity-75 hover:opacity-100'
                  }`}
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px] font-bold ${
                      active
                        ? 'bg-accent text-accent-foreground'
                        : completed
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-border text-muted-foreground'
                    }`}
                  >
                    {completed ? <Check className="size-3.5" /> : s.num}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-foreground">{s.title}</div>
                    <div className="hidden truncate text-[11px] text-muted-foreground sm:block">
                      {s.sub}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
            <AnimatePresence mode="wait" initial={false}>
              {step === 1 && (
                <motion.div
                  key="step-1"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
                  animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, x: 12 }}
                  transition={{ duration: reduced ? 0 : 0.2 }}
                  className="grid grid-cols-1 gap-6 lg:grid-cols-2"
                >
                  <div className="flex flex-col gap-3.5">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-foreground">
                        Полное название места *
                      </label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Например: Особняк купца Архипова"
                        className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none sm:text-sm"
                        required
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-foreground">
                        Короткое название на карте *
                      </label>
                      <input
                        type="text"
                        value={shortTitle}
                        onChange={(e) => setShortTitle(e.target.value)}
                        placeholder="Особняк Архипова"
                        className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none sm:text-sm"
                        required
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-foreground">
                        Адрес *
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={address}
                          onChange={(e) => {
                            setAddress(e.target.value);
                            setAddressTouched(e.target.value.trim() !== '');
                          }}
                          placeholder={
                            geocoding
                              ? 'Определяем адрес по карте…'
                              : 'Подставится при клике на карту'
                          }
                          className="min-h-[44px] w-full rounded-xl border border-border bg-background py-2.5 pr-11 pl-3.5 text-base text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none sm:text-sm"
                          required
                        />
                        <button
                          type="button"
                          disabled={geocoding}
                          onClick={() => void fillAddress(markerCoords[0], markerCoords[1], true)}
                          title="Определить адрес по точке на карте"
                          aria-label="Определить адрес по точке на карте"
                          className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
                        >
                          {geocoding ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Crosshair className="size-4" />
                          )}
                        </button>
                      </div>

                      <div className="mt-1.5">
                        <button
                          type="button"
                          onClick={() => setShowCoords((v) => !v)}
                          className="cursor-pointer font-mono text-[11px] text-muted-foreground underline decoration-dotted underline-offset-4 hover:text-foreground"
                        >
                          {Number(lat || 0).toFixed(4)}° N, {Number(lon || 0).toFixed(4)}° E ·{' '}
                          {showCoords ? 'скрыть координаты' : 'править вручную'}
                        </button>
                        {showCoords && (
                          <div className="mt-2 grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={lat}
                              onChange={onCoordChange(setLat)}
                              placeholder="Широта"
                              className="min-h-[40px] rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
                            />
                            <input
                              type="text"
                              inputMode="decimal"
                              value={lon}
                              onChange={onCoordChange(setLon)}
                              placeholder="Долгота"
                              className="min-h-[40px] rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-bold text-foreground">
                        Категория и иконка маркера *
                      </label>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
                        {PLACE_CATEGORIES.map((cat) => {
                          const selected = category === cat.value;
                          return (
                            <button
                              key={cat.value}
                              type="button"
                              onClick={() => setCategory(cat.value)}
                              className={`flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all ${
                                selected
                                  ? 'border-accent bg-accent/8 font-bold text-foreground shadow-xs'
                                  : 'border-border bg-background/70 text-foreground hover:border-foreground/40'
                              }`}
                            >
                              <img src={cat.icon} alt="" className="size-6 shrink-0" />
                              <span className="truncate text-xs">{cat.shortLabel}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="relative h-[320px] overflow-hidden rounded-2xl border border-border lg:h-full lg:min-h-[400px]">
                    <div className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-full border border-border bg-card/94 px-3.5 py-1.5 text-center font-mono text-[11px] font-semibold whitespace-nowrap text-foreground shadow-md backdrop-blur-md">
                      {coordsSelected
                        ? 'Точка выбрана — перетащите метку'
                        : 'Кликните на карту для выбора точки'}
                    </div>

                    <YMaps query={{ apikey: '', lang: 'ru_RU' }}>
                      <Map
                        defaultState={{
                          center: markerCoords,
                          zoom: 16,
                          behaviors: ['default', '-scrollZoom'],
                        }}
                        instanceRef={mapRef}
                        onClick={(e: ymaps.IEvent) =>
                          pickCoords((e as ymaps.MapEvent).get('coords'))
                        }
                        width="100%"
                        height="100%"
                      >
                        <Placemark
                          geometry={markerCoords}
                          options={{ draggable: true }}
                          onDragEnd={(e: ymaps.IEvent) => {
                            const target = e.get('target') as ymaps.Placemark;
                            pickCoords(target.geometry!.getCoordinates() as number[]);
                          }}
                        />
                      </Map>
                    </YMaps>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step-2"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, x: 12 }}
                  animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
                  transition={{ duration: reduced ? 0 : 0.2 }}
                  className="mx-auto flex max-w-2xl flex-col gap-5"
                >
                  <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-background px-4 py-3">
                    <Sparkles className="size-4.5 shrink-0 text-foreground" />
                    <p className="text-xs leading-relaxed text-foreground">
                      Расскажите, как это место живёт в <strong>2027 году</strong>: события,
                      атмосфера, выставки или чем оно ценно для горожан сегодня.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-foreground">
                      Описание современного слоя (2027)
                    </label>
                    <textarea
                      rows={4}
                      value={descToday}
                      onChange={(e) => setDescToday(e.target.value)}
                      placeholder="Что происходит здесь сегодня? Чем интересно это место для прогулок или семейного отдыха..."
                      className="w-full rounded-2xl border border-border bg-background p-4 text-base leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold text-foreground">
                      Фотография «Сегодня · 2027» (необязательно)
                    </label>
                    <PhotoDropzone
                      preview={todayPreview}
                      era="today"
                      onPick={(file) => void handleFileSelect(file, 'today')}
                      onClear={() => {
                        setTodayFile(null);
                        setTodayPreview(null);
                      }}
                    />
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step-3"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, x: 12 }}
                  animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
                  transition={{ duration: reduced ? 0 : 0.2 }}
                  className="mx-auto flex max-w-2xl flex-col gap-5"
                >
                  <div className="flex items-center gap-2.5 rounded-2xl border border-accent/30 bg-accent/8 px-4 py-3">
                    <History className="size-4.5 shrink-0 text-accent" />
                    <p className="text-xs leading-relaxed text-foreground">
                      Добавьте исторический слой <strong>«Что было раньше»</strong> — старинное фото
                      автоматически включит интерактивный слайдер сравнения эпох «Тогда / Сейчас».
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-foreground">
                      Историческая справка (архив)
                    </label>
                    <textarea
                      rows={4}
                      value={descHistory}
                      onChange={(e) => setDescHistory(e.target.value)}
                      placeholder="Что находилось здесь в XX или XIX веке? Годы постройки, имена архитекторов, городские легенды..."
                      className="w-full rounded-2xl border border-border bg-background p-4 text-base leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-bold text-foreground">
                      Архивное фото «Что было раньше» (необязательно)
                    </label>
                    <PhotoDropzone
                      preview={historyPreview}
                      era="history"
                      onPick={(file) => void handleFileSelect(file, 'history')}
                      onClear={() => {
                        setHistoryFile(null);
                        setHistoryPreview(null);
                      }}
                    />
                  </div>

                  <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-border bg-background/80 p-4">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-foreground">
                        <Globe className="size-4.5" />
                      </span>
                      <div>
                        <div className="text-sm font-bold text-foreground">
                          Сделать метку публичной
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          После одобрения модератором точка станет видна всем жителям и гостям
                          Челябинска.
                        </p>
                      </div>
                    </div>

                    <span
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        isPublic ? 'bg-accent' : 'bg-border'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isPublic}
                        onChange={(e) => setIsPublic(e.target.checked)}
                        className="sr-only"
                      />
                      <span
                        className={`inline-block size-4.5 rounded-full bg-white shadow-sm transition-transform ${
                          isPublic ? 'translate-x-5.5' : 'translate-x-1'
                        }`}
                      />
                    </span>
                  </label>
                </motion.div>
              )}
            </AnimatePresence>

            {error && (
              <div className="mt-4 rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3 text-xs font-semibold text-accent">
                {error}
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border bg-background/85 px-5 py-3.5 sm:px-7">
            <div className="flex items-center gap-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:border-foreground"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Назад</span>
                </button>
              )}

              {isEdit && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-accent/40 bg-accent/8 px-3.5 py-2.5 text-xs font-bold text-accent transition-colors hover:bg-accent/15"
                >
                  <Trash2 className="size-3.5" />
                  <span>Удалить</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => goToStep(step === 1 ? 2 : 3)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-xs font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-92"
                >
                  <span>Далее</span>
                  <ArrowRight className="size-3.5" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-accent px-6 py-2.5 text-xs font-bold text-accent-foreground shadow-sm transition-opacity hover:opacity-92 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>Сохранение…</span>
                    </>
                  ) : (
                    <>
                      <Check className="size-3.5" />
                      <span>{isEdit ? 'Сохранить изменения' : 'Опубликовать метку'}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

function PhotoDropzone({
  preview,
  era,
  onPick,
  onClear,
}: {
  preview: string | null;
  era: 'today' | 'history';
  onPick: (file: File | undefined) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [draggingOver, setDraggingOver] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingOver(true);
      }}
      onDragLeave={() => setDraggingOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingOver(false);
        onPick(e.dataTransfer.files?.[0]);
      }}
      className={`relative overflow-hidden rounded-2xl border-2 border-dashed transition-colors ${
        draggingOver ? 'border-accent bg-accent/8' : 'border-border bg-background/70'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={(e) => onPick(e.target.files?.[0])}
        className="sr-only"
      />

      {preview ? (
        <div className="relative aspect-[16/9] w-full">
          <img
            src={preview}
            alt="Предпросмотр фотографии"
            className={`size-full object-cover ${
              era === 'history' ? 'sepia-[0.22] contrast-[0.98]' : ''
            }`}
          />
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3">
            <span className="rounded-full bg-black/55 px-2.5 py-1 font-mono text-[10px] font-semibold text-white backdrop-blur-sm">
              {era === 'history' ? 'Архивный слой' : 'Слой 2027'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="cursor-pointer rounded-full bg-white/92 px-3 py-1 text-xs font-bold text-foreground"
              >
                Заменить
              </button>
              <button
                type="button"
                onClick={onClear}
                aria-label="Удалить фото"
                className="grid size-8 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full cursor-pointer flex-col items-center justify-center px-6 py-9 text-center"
        >
          <span className="mb-3 grid size-11 place-items-center rounded-2xl bg-muted text-foreground">
            <ImagePlus className="size-5" />
          </span>
          <span className="text-sm font-bold text-foreground">
            Перетащите фотографию сюда или нажмите для выбора
          </span>
          <span className="mt-1 font-mono text-[11px] text-muted-foreground">
            PNG, JPG или WebP · мгновенный предпросмотр
          </span>
        </button>
      )}
    </div>
  );
}
