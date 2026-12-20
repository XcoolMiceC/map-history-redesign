import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Create,
  Datagrid,
  Edit,
  FunctionField,
  List,
  required,
  SelectInput,
  SimpleForm,
  TextField,
  TextInput,
  useNotify,
  useRecordContext,
  useRedirect,
} from 'react-admin';
import { Map, Placemark, Polyline, YMaps } from '@pbe/react-yandex-maps';
import ymaps from 'yandex-maps';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { api, type CulturalRouteDto } from '../../api';

const YMAPS_QUERY = { apikey: import.meta.env.VITE_YANDEX_API_KEY || '', lang: 'ru_RU' as const };
const INITIAL_CENTER: [number, number] = [55.1644, 61.4065];

// ---------- stop draft ----------

interface StopDraft {
  key: string;
  title: string;
  desc: string;
  placeId: string | null;
  placeLabel: string;
  coords: [number, number] | null;
}

interface PlaceOption {
  id: string;
  title: string;
  shortTitle: string;
  address: string;
  coords: [number, number];
}

function makeStop(partial?: Partial<StopDraft>): StopDraft {
  return {
    key: Math.random().toString(36).slice(2, 10),
    title: '',
    desc: '',
    placeId: null,
    placeLabel: '',
    coords: null,
    ...partial,
  };
}

const statusNames: Record<string, string> = {
  draft: 'Черновик',
  published: 'Опубликовано',
};

// ---------- editor ----------

function RouteEditor({ record }: { record?: CulturalRouteDto }) {
  const notify = useNotify();
  const redirect = useRedirect();
  const isEdit = !!record?.dbId;

  const [slug, setSlug] = useState(record?.slug ?? '');
  const [title, setTitle] = useState(record?.title ?? '');
  const [audience, setAudience] = useState(record?.audience ?? '');
  const [description, setDescription] = useState(record?.description ?? '');
  const [duration, setDuration] = useState(record?.duration ?? '');
  const [budget, setBudget] = useState(record?.budget ?? '');
  const [status, setStatus] = useState<'draft' | 'published'>(record?.status ?? 'published');

  const [stops, setStops] = useState<StopDraft[]>(() =>
    record?.stops?.length
      ? record.stops.map((s) =>
          makeStop({
            title: s.title,
            desc: s.desc,
            placeId: s.placeId,
            placeLabel: s.placeId ?? '',
            coords: s.coords ?? null,
          }),
        )
      : [makeStop()],
  );

  const [placeQuery, setPlaceQuery] = useState('');
  const [allPlaces, setAllPlaces] = useState<PlaceOption[]>([]);
  const [mapInstance, setMapInstance] = useState<ymaps.Map | null>(null);
  const [routedCoords, setRoutedCoords] = useState<[number, number][] | null>(null);
  const [routing, setRouting] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const multiRouteRef = useRef<ymaps.multiRouter.MultiRoute | null>(null);

  useEffect(() => {
    void api.places.getAll(null, null).then((res) => {
      if (res.ok) setAllPlaces(res.data as unknown as PlaceOption[]);
    });
  }, []);

  const filteredPlaces = useMemo(() => {
    const q = placeQuery.trim().toLowerCase();
    const list = q
      ? allPlaces.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.shortTitle.toLowerCase().includes(q) ||
            p.address.toLowerCase().includes(q),
        )
      : allPlaces;
    return list.slice(0, 30);
  }, [allPlaces, placeQuery]);

  const addStopFromPlace = useCallback((place: PlaceOption) => {
    setStops((prev) => [
      ...prev,
      makeStop({
        title: place.shortTitle || place.title,
        placeId: place.id,
        placeLabel: place.title,
        coords: place.coords,
      }),
    ]);
    setPlaceQuery('');
  }, []);

  const updateStop = useCallback((key: string, patch: Partial<StopDraft>) => {
    setStops((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  }, []);

  const removeStop = useCallback((key: string) => {
    setStops((prev) => prev.filter((s) => s.key !== key));
  }, []);

  const moveStop = useCallback((key: string, dir: -1 | 1) => {
    setStops((prev) => {
      const idx = prev.findIndex((s) => s.key === key);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy;
    });
  }, []);

  const stopsWithCoords = useMemo(() => stops.filter((s) => s.coords !== null), [stops]);
  const stopsKey = stopsWithCoords.map((s) => s.coords!.join(',')).join('|');

  const buildRoute = useCallback(() => {
    if (!mapInstance) return;
    if (multiRouteRef.current) {
      try { mapInstance.geoObjects.remove(multiRouteRef.current); } catch { /* */ }
      multiRouteRef.current = null;
    }
    setRoutedCoords(null);
    setRouteError('');
    if (stopsWithCoords.length < 2) { setRouting(false); return; }

    setRouting(true);
    try {
      const referencePoints = stopsWithCoords.map((s) => s.coords as number[]);
      const multiRoute = new ymaps.multiRouter.MultiRoute(
        { referencePoints, params: { routingMode: 'auto' } },
        {
          boundsAutoApply: true,
          wayPointVisible: false,
          routeActiveStrokeColor: '#1c1a17',
          routeActiveStrokeWidth: 4,
          routeActiveStrokeStyle: 'solid',
          routeActiveStrokeOpacity: 0.9,
        },
      );

      multiRoute.events.add('update', () => {
        const activeRoute = multiRoute.getActiveRoute();
        if (!activeRoute) return;
        const paths = activeRoute.getPaths();
        const coords: [number, number][] = [];
        paths.each((pathObj) => {
          const geom = pathObj.geometry as unknown as { getCoordinates?: () => number[][] } | null;
          if (geom?.getCoordinates) {
            const c = geom.getCoordinates();
            coords.push(...(c as [number, number][]));
          }
        });
        if (coords.length >= 2) setRoutedCoords(coords);
      });

      multiRoute.events.add('error', () => {
        setRouteError('Не удалось построить маршрут — проверьте координаты и API-ключ.');
        setRouting(false);
      });

      mapInstance.geoObjects.add(multiRoute);
      multiRouteRef.current = multiRoute;
    } catch (e) {
      setRouteError(`Ошибка построения маршрута: ${(e as Error).message}`);
    } finally {
      setRouting(false);
    }
  }, [mapInstance, stopsWithCoords]);

  useEffect(() => {
    const t = setTimeout(() => buildRoute(), 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopsKey, buildRoute]);

  useEffect(() => {
    return () => {
      if (multiRouteRef.current && mapInstance) {
        try { mapInstance.geoObjects.remove(multiRouteRef.current); } catch { /* */ }
      }
    };
  }, [mapInstance]);

  const handleMapClick = useCallback((e: ymaps.IEvent) => {
    const coords = (e as ymaps.MapEvent).get('coords') as [number, number];
    setStops((prev) => [...prev, makeStop({ coords })]);
  }, []);

  const handleSave = useCallback(async () => {
    setError('');
    if (!title.trim()) return setError('Укажите название маршрута');
    if (!slug.trim()) return setError('Укажите slug (латиница, цифры, дефисы)');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim()))
      return setError('Slug: только латиница, цифры и дефисы');
    if (stops.length === 0) return setError('Добавьте хотя бы одну остановку');
    for (const s of stops) {
      if (!s.title.trim()) return setError('У всех остановок должно быть название');
      if (!s.coords) return setError(`У остановки «${s.title || 'без названия'}» нет координат`);
    }

    setSaving(true);
    const payload = {
      slug: slug.trim(),
      title: title.trim(),
      audience: audience.trim(),
      description: description.trim(),
      duration: duration.trim(),
      budget: budget.trim(),
      status,
      stops: stops.map((s) => ({
        title: s.title.trim(),
        desc: s.desc.trim(),
        placeId: s.placeId,
        lat: s.coords?.[0] ?? null,
        lon: s.coords?.[1] ?? null,
      })),
    };

    try {
      if (isEdit && record?.dbId) {
        await api.culturalRoutes.update(record.dbId, payload);
        notify('Маршрут обновлён', { type: 'success' });
      } else {
        await api.culturalRoutes.create(payload);
        notify('Маршрут создан', { type: 'success' });
      }
      redirect('list');
    } catch (e) {
      setError((e as Error).message || 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  }, [slug, title, audience, description, duration, budget, status, stops, isEdit, record, notify, redirect]);

  const fallbackCoords = stopsWithCoords.map((s) => s.coords!);
  const polylineCoords = routedCoords && routedCoords.length >= 2 ? routedCoords : fallbackCoords;

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '6px 8px',
    border: '1px solid #ccc',
    borderRadius: 4,
    fontSize: 13,
  };

  return (
    <div style={{ display: 'flex', gap: 16, minHeight: '70vh', padding: 16 }}>
      {/* Left — form */}
      <div style={{ flex: '0 0 400px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Название маршрута *
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ ...inputStyle, marginTop: 4 }}
            required
          />
        </label>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Slug (URL) *
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            style={{ ...inputStyle, marginTop: 4 }}
            required
            placeholder="family-walk"
          />
        </label>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Аудитория
          <input
            type="text"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            style={{ ...inputStyle, marginTop: 4 }}
            placeholder="Семья с детьми, Для двоих…"
          />
        </label>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Описание
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ ...inputStyle, marginTop: 4, minHeight: 60 }}
            rows={2}
          />
        </label>
        <div style={{ display: 'flex', gap: 8 }}>
          <label style={{ fontSize: 12, fontWeight: 600, flex: 1 }}>
            Длительность
            <input
              type="text"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              style={{ ...inputStyle, marginTop: 4 }}
              placeholder="3–4 ч"
            />
          </label>
          <label style={{ fontSize: 12, fontWeight: 600, flex: 1 }}>
            Бюджет
            <input
              type="text"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              style={{ ...inputStyle, marginTop: 4 }}
              placeholder="Бесплатно / до 500 ₽"
            />
          </label>
        </div>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Статус
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
            style={{ ...inputStyle, marginTop: 4 }}
          >
            <option value="draft">Черновик</option>
            <option value="published">Опубликовано</option>
          </select>
        </label>

        {/* Stops */}
        <div style={{ borderTop: '1px solid #ddd', paddingTop: 10, marginTop: 4 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Остановки ({stops.length})</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
            {stops.map((s, i) => (
              <div
                key={s.key}
                style={{
                  border: '1px solid #ddd',
                  borderRadius: 8,
                  padding: 10,
                  background: s.coords ? '#f0fdf4' : '#fff',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <span style={{ fontWeight: 700, minWidth: 18 }}>{i + 1}.</span>
                  <input
                    type="text"
                    value={s.title}
                    onChange={(e) => updateStop(s.key, { title: e.target.value })}
                    placeholder="Название остановки"
                    style={{ ...inputStyle, flex: 1 }}
                  />
                  <button type="button" onClick={() => moveStop(s.key, -1)} disabled={i === 0} title="Выше">
                    <ArrowUp size={14} />
                  </button>
                  <button type="button" onClick={() => moveStop(s.key, 1)} disabled={i === stops.length - 1} title="Ниже">
                    <ArrowDown size={14} />
                  </button>
                  <button type="button" onClick={() => removeStop(s.key)} title="Удалить">
                    <Trash2 size={14} />
                  </button>
                </div>
                <input
                  type="text"
                  value={s.desc}
                  onChange={(e) => updateStop(s.key, { desc: e.target.value })}
                  placeholder="Описание"
                  style={{ ...inputStyle, marginBottom: 4 }}
                />
                {s.placeLabel && (
                  <div style={{ fontSize: 11, color: '#666' }}>Метка: {s.placeLabel}</div>
                )}
                {s.coords && (
                  <div style={{ fontSize: 11, color: '#16a34a' }}>
                    {s.coords[0].toFixed(5)}, {s.coords[1].toFixed(5)}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
              Добавить из существующей метки:
            </div>
            <input
              type="text"
              value={placeQuery}
              onChange={(e) => setPlaceQuery(e.target.value)}
              placeholder="Поиск места…"
              style={inputStyle}
            />
            {placeQuery && filteredPlaces.length > 0 && (
              <ul
                style={{
                  listStyle: 'none',
                  margin: '4px 0 0',
                  padding: 0,
                  maxHeight: 160,
                  overflowY: 'auto',
                  border: '1px solid #ddd',
                  borderRadius: 4,
                }}
              >
                {filteredPlaces.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => addStopFromPlace(p)}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        padding: '6px 10px',
                        border: 'none',
                        background: 'none',
                        cursor: 'pointer',
                        fontSize: 13,
                      }}
                    >
                      <strong>{p.shortTitle || p.title}</strong>
                      <br />
                      <small style={{ color: '#666' }}>{p.address}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div style={{ marginTop: 10, fontSize: 12, color: '#666' }}>
            Клик по карте справа добавляет точку без привязки к метке.
          </div>
        </div>

        {routeError && <div style={{ color: '#dc2626', fontSize: 13 }}>{routeError}</div>}
        {routing && <div style={{ color: '#2563eb', fontSize: 13 }}>Строим маршрут…</div>}
        {error && <div style={{ color: '#dc2626', fontSize: 13 }}>{error}</div>}

        <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            style={{
              padding: '8px 20px',
              background: '#1c1a17',
              color: '#fff',
              border: 'none',
              borderRadius: 6,
              cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.6 : 1,
            }}
          >
            {saving ? 'Сохранение…' : isEdit ? 'Сохранить' : 'Создать маршрут'}
          </button>
          <button
            type="button"
            onClick={() => redirect('list')}
            style={{
              padding: '8px 20px',
              background: 'transparent',
              color: '#1c1a17',
              border: '1px solid #ccc',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            Отмена
          </button>
        </div>
      </div>

      {/* Right — map */}
      <div
        style={{
          flex: 1,
          minHeight: 400,
          borderRadius: 12,
          overflow: 'hidden',
          border: '1px solid #ddd',
          position: 'relative',
        }}
      >
        <YMaps query={YMAPS_QUERY}>
          <Map
            defaultState={{ center: INITIAL_CENTER, zoom: 14, behaviors: ['default'] }}
            instanceRef={setMapInstance}
            onClick={handleMapClick}
            width="100%"
            height="100%"
            options={{ suppressMapOpenBlock: true }}
          >
            {stopsWithCoords.map((s, i) => (
              <Placemark
                key={s.key}
                geometry={s.coords!}
                properties={{ hintContent: `${i + 1}. ${s.title || 'Точка'}` }}
                options={{ preset: 'islands#greenStretchyIcon' }}
                onDragEnd={(e: ymaps.IEvent) => {
                  const target = e.get('target') as ymaps.Placemark;
                  const coords = target.geometry!.getCoordinates() as [number, number];
                  updateStop(s.key, { coords });
                }}
              />
            ))}

            {polylineCoords.length >= 2 && (
              <Polyline
                geometry={polylineCoords}
                options={{
                  strokeColor: routedCoords && routedCoords.length >= 2 ? '#1c1a17' : '#94a3b8',
                  strokeWidth: routedCoords && routedCoords.length >= 2 ? 4 : 2,
                  strokeStyle: routedCoords && routedCoords.length >= 2 ? 'solid' : 'shortdash',
                  strokeOpacity: 0.85,
                }}
              />
            )}
          </Map>
        </YMaps>
        {(!routedCoords || routedCoords.length < 2) && stopsWithCoords.length >= 2 && (
          <div
            style={{
              position: 'absolute',
              bottom: 12,
              left: '50%',
              transform: 'translateX(-50%)',
              background: 'rgba(255,255,255,.92)',
              padding: '6px 14px',
              borderRadius: 20,
              fontSize: 12,
              color: '#666',
              whiteSpace: 'nowrap',
            }}
          >
            Пунктир — временная линия. Сплошная появится после построения маршрута.
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- list / create / edit ----------

export const RouteList = () => (
  <List resource="admin/routes" sort={{ field: 'title', order: 'ASC' }} perPage={50} exporter={false}>
    <Datagrid rowClick="edit" bulkActionButtons={false}>
      <TextField source="title" label="Название" />
      <TextField source="slug" label="Slug" />
      <TextField source="audience" label="Аудитория" />
      <TextField source="duration" label="Длительность" />
      <FunctionField
        label="Остановок"
        render={(r: CulturalRouteDto) => r.stops?.length ?? 0}
      />
      <FunctionField
        label="Статус"
        render={(r: { status?: string }) => statusNames[r.status || ''] || r.status || '—'}
      />
    </Datagrid>
  </List>
);

export const RouteCreate = () => (
  <Create resource="admin/routes" redirect="list">
    <SimpleForm>
      <RouteEditor />
    </SimpleForm>
  </Create>
);

export const RouteEdit = () => (
  <Edit resource="admin/routes" redirect="list">
    <SimpleForm>
      <RouteEditInner />
    </SimpleForm>
  </Edit>
);

function RouteEditInner() {
  const record = useRecordContext<CulturalRouteDto>();
  return <RouteEditor record={record ?? undefined} />;
}
