import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "../context";
import { api, type PlacePayload } from "../api";
import type { Place } from "../types";
import { showToast } from "../utils";
import { YMaps, Map, Placemark } from "@pbe/react-yandex-maps";

const DEFAULT_COORDS: [number, number] = [55.1644, 61.4026];

const FIELD_RADIUS = 14;

const ABBREVIATIONS: [RegExp, string][] = [
  [/^улица\s+/i, "ул. "],
  [/\s+улица$/i, " ул."],
  [/^проспект\s+/i, "пр-т "],
  [/\s+проспект$/i, " пр-т"],
  [/^переулок\s+/i, "пер. "],
  [/\s+переулок$/i, " пер."],
  [/^бульвар\s+/i, "б-р "],
  [/^площадь\s+/i, "пл. "],
  [/\s+площадь$/i, " пл."],
];

// Reverse geocoding via OpenStreetMap Nominatim (no API key needed).
// Returns a short address like "ул. Кирова, 116", or null if nothing is found.
async function reverseGeocode(
  lat: number,
  lon: number,
): Promise<string | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=ru&lat=${lat}&lon=${lon}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = (await res.json()) as {
    display_name?: string;
    address?: Record<string, string>;
  };
  const a = data.address || {};
  let street = a.road || a.pedestrian || a.footway || a.square || "";
  for (const [re, short] of ABBREVIATIONS) street = street.replace(re, short);
  if (street) return a.house_number ? `${street}, ${a.house_number}` : street;
  const name = a.amenity || a.building || a.tourism || a.leisure || a.park;
  if (name) return name;
  return data.display_name
    ? data.display_name.split(",").slice(0, 2).join(",").trim()
    : null;
}

interface Props {
  open: boolean;
  place: Place | null;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

const CATEGORIES = [
  { value: "theatre", label: "Театр" },
  { value: "family", label: "Для семьи" },
  { value: "walk", label: "Прогулка" },
  { value: "museum", label: "Музей" },
  { value: "park", label: "Парк" },
  { value: "restaurant", label: "Кафе/Ресторан" },
  { value: "other", label: "Другое" },
];

export function PlaceModal({
  open,
  place,
  onClose,
  onSaved,
  onDeleted,
}: Props) {
  const { user, openAuthModal } = useApp();

  const [title, setTitle] = useState("");
  const [shortTitle, setShortTitle] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState("55.1644");
  const [lon, setLon] = useState("61.4026");
  const [category, setCategory] = useState("");
  const [descToday, setDescToday] = useState("");
  const [descHistory, setDescHistory] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [coordsSelected, setCoordsSelected] = useState(false);
  const [mapInstance, setMapInstance] = useState<ymaps.Map | null>(null);
  // Once the user types the address by hand, auto-fill stops overwriting it
  const [addressTouched, setAddressTouched] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const geocodeSeq = useRef(0);
  const [showCoords, setShowCoords] = useState(false);

  // запятая -> точка, чтобы можно было вводить координаты с русской раскладки
  const onCoordChange =
    (setter: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setter(e.target.value.replace(",", "."));
  // The main map opens the modal with a stub place (id "new") carrying the
  // clicked coordinates — that is a new place, not an edit.
  const isEdit =
    !!place && place.type === "user" && place.id.startsWith("user-");

  // Stable ref callback: an inline one would be re-invoked on every render
  const mapRef = useCallback(
    (map: ymaps.Map | null) => setMapInstance(map),
    [],
  );

  const fillAddress = useCallback(
    async (latNum: number, lonNum: number, force = false) => {
      const seq = ++geocodeSeq.current;
      setGeocoding(true);
      try {
        const found = await reverseGeocode(latNum, lonNum);
        if (seq !== geocodeSeq.current) return; // a newer point was picked meanwhile
        if (found) {
          setAddress(found);
          if (force) setAddressTouched(false);
        } else if (force) {
          showToast("Не удалось определить адрес для этой точки");
        }
      } catch {
        if (force)
          showToast("Сервис адресов недоступен, введите адрес вручную");
      } finally {
        if (seq === geocodeSeq.current) setGeocoding(false);
      }
    },
    [],
  );

  // Pick a point: from a mini-map click or after dragging the marker
  const pickCoords = useCallback(
    (coords: number[]) => {
      setLat(coords[0].toFixed(6));
      setLon(coords[1].toFixed(6));
      setCoordsSelected(true);
      if (!addressTouched) void fillAddress(coords[0], coords[1]);
    },
    [addressTouched, fillAddress],
  );

  // Reset form when modal opens
  useEffect(() => {
    if (!open) return;
    setError("");
    const coords = place?.coords ?? DEFAULT_COORDS;
    setLat(String(coords[0]));
    setLon(String(coords[1]));
    setTitle(place?.title || "");
    setShortTitle(place?.shortTitle || "");
    setAddress(place?.address || "");
    setCategory(place?.category || "");
    setDescToday(place?.today?.desc || "");
    setDescHistory(place?.history?.desc || "");
    setIsPublic(place?.isPublic || false);
    setCoordsSelected(!!place);
    // Existing address is kept; a new place gets one auto-filled
    setAddressTouched(!!place?.address);
    if (place && !isEdit && !place.address)
      void fillAddress(coords[0], coords[1]);
  }, [open, place, isEdit, fillAddress]);

  // Center the mini map on the point when it opens or when coords are typed in
  // Re-measure the map after the modal layout settles
  useEffect(() => {
    if (!mapInstance) return;
    const timer = setTimeout(() => mapInstance.container.fitToViewport(), 100);
    return () => clearTimeout(timer);
  }, [mapInstance]);
  useEffect(() => {
    if (!mapInstance) return;
    const latNum = parseFloat(lat);
    const lonNum = parseFloat(lon);
    if (isNaN(latNum) || isNaN(lonNum)) return;
    mapInstance.setCenter(
      [latNum, lonNum],
      mapInstance.getZoom() < 15 ? 16 : mapInstance.getZoom(),
    );
  }, [lat, lon, mapInstance]);

  if (!open) return null;

  if (!user) {
    return (
      <div className="modal-backdrop open" onClick={onClose}>
        <div className="modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="modal-head">
            <h2 className="modal-title">Требуется авторизация</h2>
          </div>
          <p className="modal-sub">
            Войдите или зарегистрируйтесь, чтобы добавлять метки
          </p>
          <button className="btn-submit" onClick={() => openAuthModal("login")}>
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
      reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
      reader.readAsDataURL(file);
    });

    const result = await api.upload(dataUrl);
    if (!result.ok)
      throw new Error(
        (result.data as { error?: string }).error || "Ошибка загрузки",
      );
    return (result.data as { url: string }).url;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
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
      const imageToday = await uploadIfChosen("placeImageToday");
      const imageHistory = await uploadIfChosen("placeImageHistory");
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
      showToast(
        "Метка отправлена на проверку — она появится на карте после одобрения",
        5000,
      );
      onSaved();
    } else {
      setError(
        (result.data as { error?: string }).error || "Ошибка сохранения",
      );
    }
  };

  const handleDelete = async () => {
    if (!place) return;
    if (!confirm("Вы уверены, что хотите удалить эту метку?")) return;

    const result = await api.places.delete(place.id);
    if (result.ok) {
      showToast("Метка удалена");
      onDeleted();
    } else {
      setError((result.data as { error?: string }).error || "Ошибка удаления");
    }
  };

  const markerCoords: [number, number] = [
    parseFloat(lat) || DEFAULT_COORDS[0],
    parseFloat(lon) || DEFAULT_COORDS[1],
  ];

  return (
    <div className="modal-backdrop open" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 960 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2 className="modal-title">
            {isEdit ? "Редактировать метку" : "Добавить метку"}
          </h2>
          <button
            className="modal-close"
            onClick={onClose}
            aria-label="Закрыть"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 24,
            alignItems: "start",
          }}
        >
          {/* Mini map for coordinate selection */}
          {/* Mini map for coordinate selection */}
          <div style={{ order: 2, alignSelf: "stretch" }}>
            <div
              style={{
                position: "sticky",
                top: 0,
                height: "min(78vh, 720px)",
                borderRadius: FIELD_RADIUS,
                overflow: "hidden",
                border: "1px solid var(--line-soft)",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 12,
                  left: "50%",
                  transform: "translateX(-50%)",
                  zIndex: 10,
                  padding: "8px 16px",
                  borderRadius: 999,
                  background: "rgba(255,255,255,0.92)",
                  backdropFilter: "blur(6px)",
                  boxShadow: "0 2px 10px rgba(0,0,0,0.15)",
                  fontSize: 13,
                  whiteSpace: "nowrap",
                  pointerEvents: "none",
                  color: "var(--ink-primary)",
                }}
              >
                {coordsSelected
                  ? "✓ Точка выбрана — кликните или перетащите метку"
                  : "Кликните на карту или перетащите метку"}
              </div>
              <YMaps query={{ apikey: "", lang: "ru_RU" }}>
                <Map
                  defaultState={{
                    center: markerCoords,
                    zoom: 16,
                    behaviors: ["default", "-scrollZoom"],
                  }}
                  instanceRef={mapRef}
                  onClick={(e: ymaps.IEvent) =>
                    pickCoords((e as ymaps.MapEvent).get("coords"))
                  }
                  width="100%"
                  height="100%"
                >
                  <Placemark
                    geometry={markerCoords}
                    options={{ draggable: true }}
                    onDragEnd={(e: ymaps.IEvent) => {
                      const target = e.get("target") as ymaps.Placemark;
                      pickCoords(target.geometry!.getCoordinates() as number[]);
                    }}
                  />
                </Map>
              </YMaps>
            </div>
          </div>

          <form
            className="form-stack"
            style={{ order: 1 }}
            onSubmit={handleSubmit}
          >
            <input
              type="text"
              className="form-field"
              placeholder="Название места"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <input
              type="text"
              className="form-field"
              placeholder="Короткое название"
              value={shortTitle}
              onChange={(e) => setShortTitle(e.target.value)}
              required
            />
            <div style={{ position: "relative" }}>
              <input
                type="text"
                className="form-field"
                style={{ width: "100%", paddingRight: 52 }}
                placeholder={
                  geocoding
                    ? "Определяем адрес…"
                    : "Адрес (подставится по точке на карте)"
                }
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  setAddressTouched(e.target.value.trim() !== "");
                }}
                required
              />
              <button
                type="button"
                disabled={geocoding}
                title="Определить адрес по выбранной точке"
                aria-label="Определить адрес по выбранной точке"
                onClick={() =>
                  void fillAddress(markerCoords[0], markerCoords[1], true)
                }
                style={{
                  position: "absolute",
                  right: 6,
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  border: "none",
                  background: "transparent",
                  cursor: geocoding ? "default" : "pointer",
                  opacity: geocoding ? 0.4 : 1,
                  display: "grid",
                  placeItems: "center",
                  color: "var(--ink-primary)",
                }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <circle cx="12" cy="12" r="3" />
                  <circle cx="12" cy="12" r="8" />
                  <line x1="12" y1="1" x2="12" y2="4" />
                  <line x1="12" y1="20" x2="12" y2="23" />
                  <line x1="1" y1="12" x2="4" y2="12" />
                  <line x1="20" y1="12" x2="23" y2="12" />
                </svg>
              </button>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowCoords((v) => !v)}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                  fontSize: 13,
                  color: "var(--ink-secondary, #8a7f6a)",
                }}
              >
                {lat}, {lon} · {showCoords ? "скрыть" : "изменить координаты"}
              </button>
              {showCoords && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                    marginTop: 8,
                  }}
                >
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="-?[0-9]+(\.[0-9]+)?"
                    className="form-field"
                    style={{ height: 38, fontSize: 14 }}
                    placeholder="Широта"
                    value={lat}
                    onChange={onCoordChange(setLat)}
                    required
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    pattern="-?[0-9]+(\.[0-9]+)?"
                    className="form-field"
                    style={{ height: 38, fontSize: 14 }}
                    placeholder="Долгота"
                    value={lon}
                    onChange={onCoordChange(setLon)}
                    required
                  />
                </div>
              )}
            </div>

            <select
              className="form-field"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            >
              <option value="">Выберите категорию</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <textarea
              className="form-field"
              placeholder="Описание (современность)"
              rows={3}
              value={descToday}
              onChange={(e) => setDescToday(e.target.value)}
            />
            <textarea
              className="form-field"
              placeholder="Описание (история)"
              rows={3}
              value={descHistory}
              onChange={(e) => setDescHistory(e.target.value)}
            />

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 14,
                color: "var(--ink-primary)",
              }}
            >
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                style={{ width: "auto" }}
              />
              <span>Сделать метку публичной (видна всем пользователям)</span>
            </label>

            <label className="form-file-label">
              Фото для современного слоя (необязательно)
              <input
                type="file"
                accept="image/*"
                className="form-field"
                id="placeImageToday"
              />
            </label>
            <label className="form-file-label">
              Фото для слоя «Что было раньше» (необязательно)
              <input
                type="file"
                accept="image/*"
                className="form-field"
                id="placeImageHistory"
              />
            </label>

            {error && <div className="form-error">{error}</div>}
            <button type="submit" className="btn-submit" disabled={loading}>
              {loading
                ? "Сохранение..."
                : isEdit
                  ? "Сохранить изменения"
                  : "Добавить метку"}
            </button>

            {isEdit && (
              <button
                type="button"
                className="btn-secondary"
                style={{ marginTop: 8 }}
                onClick={handleDelete}
              >
                Удалить метку
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
