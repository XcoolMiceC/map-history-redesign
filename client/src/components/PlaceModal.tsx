import { useEffect, useState } from 'react';
import { useApp } from '../context';
import { api, type PlacePayload } from '../api';
import type { Place } from '../types';
import { showToast } from '../utils';
import { YMaps, Map, Placemark } from '@pbe/react-yandex-maps';

interface Props {
  open: boolean;
  place: Place | null;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

const CATEGORIES = [
  { value: 'theatre', label: 'Театр' },
  { value: 'family', label: 'Для семьи' },
  { value: 'walk', label: 'Прогулка' },
  { value: 'museum', label: 'Музей' },
  { value: 'park', label: 'Парк' },
  { value: 'restaurant', label: 'Кафе/Ресторан' },
  { value: 'other', label: 'Другое' },
];

export function PlaceModal({ open, place, onClose, onSaved, onDeleted }: Props) {
  const { user, openAuthModal } = useApp();

  const [title, setTitle] = useState('');
  const [shortTitle, setShortTitle] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('55.1644');
  const [lon, setLon] = useState('61.4026');
  const [category, setCategory] = useState('');
  const [descToday, setDescToday] = useState('');
  const [descHistory, setDescHistory] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [coordsSelected, setCoordsSelected] = useState(false);
  const [mapInstance, setMapInstance] = useState<ymaps.Map | null>(null);

  const isEdit = !!place;

  // Reset form when modal opens
  useEffect(() => {
    if (!open) return;
    setError('');
    if (place) {
      setTitle(place.title);
      setShortTitle(place.shortTitle);
      setAddress(place.address);
      setLat(String(place.coords[0]));
      setLon(String(place.coords[1]));
      setCategory(place.category);
      setDescToday(place.today?.desc || '');
      setDescHistory(place.history?.desc || '');
      setIsPublic(place.isPublic || false);
    } else {
      setTitle('');
      setShortTitle('');
      setAddress('');
      setLat('55.1644');
      setLon('61.4026');
      setCategory('');
      setDescToday('');
      setDescHistory('');
      setIsPublic(false);
    }
    setCoordsSelected(false);
  }, [open, place]);

  // Map click handler
  useEffect(() => {
    if (!mapInstance || !open) return;

    const handler = (e: object | ymaps.IEvent) => {
      const coords = (e as ymaps.MapEvent).get('coords');
      setLat(coords[0].toFixed(6));
      setLon(coords[1].toFixed(6));
      setCoordsSelected(true);
      showToast(`✓ Координаты установлены: ${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}`);
    };

    mapInstance.events.add('click', handler);
    return () => {
      mapInstance.events.remove('click', handler);
    };
  }, [mapInstance, open]);

  // Center map when lat/lon changes
  useEffect(() => {
    if (!mapInstance) return;
    const latNum = parseFloat(lat);
    const lonNum = parseFloat(lon);
    if (isNaN(latNum) || isNaN(lonNum)) return;
    mapInstance.setCenter([latNum, lonNum], 16);
  }, [lat, lon, mapInstance]);

  if (!open) return null;

  if (!user) {
    return (
      <div className="modal-backdrop open" onClick={onClose}>
        <div className="modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="modal-head">
            <h2 className="modal-title">Требуется авторизация</h2>
          </div>
          <p className="modal-sub">Войдите или зарегистрируйтесь, чтобы добавлять метки</p>
          <button className="btn-submit" onClick={() => openAuthModal('login')}>
            Войти
          </button>
        </div>
      </div>
    );
  }

  const uploadIfChosen = async (inputId: string): Promise<string | null> => {
    const input = document.getElementById(inputId) as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return null;

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
      reader.readAsDataURL(file);
    });

    const result = await api.upload(dataUrl);
    if (!result.ok) throw new Error((result.data as { error?: string }).error || 'Ошибка загрузки');
    return (result.data as { url: string }).url;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const placeData: PlacePayload = {
      title,
      shortTitle,
      address,
      lat: parseFloat(lat),
      lon: parseFloat(lon),
      category,
      descriptionToday: descToday,
      descriptionHistory: descHistory,
      isPublic,
    };

    try {
      const imageToday = await uploadIfChosen('placeImageToday');
      const imageHistory = await uploadIfChosen('placeImageHistory');
      if (imageToday) placeData.imageToday = imageToday;
      if (imageHistory) placeData.imageHistory = imageHistory;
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
      showToast(isEdit ? 'Метка обновлена' : 'Метка добавлена');
      onSaved();
    } else {
      setError((result.data as { error?: string }).error || 'Ошибка сохранения');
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

  const markerCoords: [number, number] = [parseFloat(lat) || 55.1644, parseFloat(lon) || 61.4026];

  return (
    <div className="modal-backdrop open" onClick={onClose}>
      <div className="modal-card" style={{ width: 540 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 className="modal-title">{isEdit ? 'Редактировать метку' : 'Добавить метку'}</h2>
          <button className="modal-close" onClick={onClose} aria-label="Закрыть">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <p className="modal-sub">
          {coordsSelected
            ? '✓ Координаты выбраны на карте'
            : '💡 Кликните на карту, чтобы выбрать координаты, или введите их вручную'}
        </p>

        {/* Mini map for coordinate selection */}
        <div style={{ height: 200, marginBottom: 16, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--line-soft)' }}>
          <YMaps query={{ apikey: '', lang: 'ru_RU' }}>
            <Map
              state={{ center: markerCoords, zoom: 14 }}
              instanceRef={(map) => setMapInstance(map)}
              width="100%"
              height="100%"
            >
              <Placemark coordinates={markerCoords} />
            </Map>
          </YMaps>
        </div>

        <form className="form-stack" onSubmit={handleSubmit}>
          <input type="text" className="form-field" placeholder="Название места" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <input type="text" className="form-field" placeholder="Короткое название" value={shortTitle} onChange={(e) => setShortTitle(e.target.value)} required />
          <input type="text" className="form-field" placeholder="Адрес" value={address} onChange={(e) => setAddress(e.target.value)} required />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <input type="number" step="0.000001" className="form-field" placeholder="Широта" value={lat} onChange={(e) => setLat(e.target.value)} required />
            <input type="number" step="0.000001" className="form-field" placeholder="Долгота" value={lon} onChange={(e) => setLon(e.target.value)} required />
          </div>

          <select className="form-field" value={category} onChange={(e) => setCategory(e.target.value)} required>
            <option value="">Выберите категорию</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>

          <textarea className="form-field" placeholder="Описание (современность)" rows={3} value={descToday} onChange={(e) => setDescToday(e.target.value)} />
          <textarea className="form-field" placeholder="Описание (история)" rows={3} value={descHistory} onChange={(e) => setDescHistory(e.target.value)} />

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--ink-primary)' }}>
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} style={{ width: 'auto' }} />
            <span>Сделать метку публичной (видна всем пользователям)</span>
          </label>

          <label className="form-file-label">
            Фото для современного слоя (необязательно)
            <input type="file" accept="image/*" className="form-field" id="placeImageToday" />
          </label>
          <label className="form-file-label">
            Фото для слоя «Что было раньше» (необязательно)
            <input type="file" accept="image/*" className="form-field" id="placeImageHistory" />
          </label>

          {error && <div className="form-error">{error}</div>}
          <button type="submit" className="btn-submit" disabled={loading}>
            {loading ? 'Сохранение...' : isEdit ? 'Сохранить изменения' : 'Добавить метку'}
          </button>

          {isEdit && (
            <button type="button" className="btn-secondary" style={{ marginTop: 8 }} onClick={handleDelete}>
              Удалить метку
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
