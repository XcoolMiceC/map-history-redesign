import { useEffect, useMemo, useState } from "react";
import {
  YMaps,
  Map,
  ObjectManager,
  ZoomControl,
  TypeSelector,
  FullscreenControl,
} from "@pbe/react-yandex-maps";
import { useApp } from "../context";
import type { Place, LayerKey } from "../types";
import { api } from "../api";
import { debounce, showToast } from "../utils";
import museumIcon from "../assets/markers/Museum.svg";
import theatreIcon from "../assets/markers/theatre.svg";

import otherIcon from "../assets//markers/gal.svg";
const FILTERS = [
  { value: "all", label: "Все" },
  { value: "theatre", label: "Театр" },
  { value: "family", label: "Семья" },
  { value: "walk", label: "Прогулка" },
];

const getMarkerIcon = (category: string) => {
  switch (category) {
    case "theatre":
      return theatreIcon;

    case "museum":
      return museumIcon;

    default:
      return otherIcon;
  }
};
export function MapPage() {
  const {
    places,
    currentPlaceId,
    selectPlace,
    currentLayer,
    setLayer,
    activeFilter,
    setFilter,
    focusPlace,
    setFocusPlace,
    favorites,
    toggleFavorite,
    openPlaceModal,
    user,
    showPlaceOnMap,
  } = useApp();

  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Place[] | null>(null);
  const [mapInstance, setMapInstance] = useState<ymaps.Map | null>(null);
  const [objectManager, setObjectManager] = useState<any>(null);
  const [routeOpen, setRouteOpen] = useState(false);
  const [route, setRoute] = useState<import("../types").Route | null>(null);

  const currentPlace = useMemo(
    () => places.find((p) => p.id === currentPlaceId) ?? null,
    [places, currentPlaceId],
  );

  // Load route data
  useEffect(() => {
    if (routeOpen && !route) {
      void api.routes.getById("family").then((r) => {
        if (r.ok) setRoute(r.data);
      });
    }
  }, [routeOpen, route]);

  // Search with debounce
  useEffect(() => {
    const handler = debounce(async () => {
      if (!search.trim()) {
        setSearchResults(null);
        return;
      }
      const category = activeFilter === "all" ? null : activeFilter;
      const result = await api.places.getAll(category, search);
      if (result.ok) setSearchResults(result.data);
    }, 300);
    handler();
  }, [search, activeFilter]);

  const displayedPlaces = searchResults ?? places;

  // Center map on focused place
  useEffect(() => {
    if (focusPlace && mapInstance) {
      mapInstance.setCenter(focusPlace.coords, 16);
      setFocusPlace(null);
    }
  }, [focusPlace, mapInstance, setFocusPlace]);

  // Map click handler for adding places
  useEffect(() => {
    if (!mapInstance) return;

    const handler = (e: object | ymaps.IEvent) => {
      if (!user) {
        showToast("Войдите, чтобы добавить метку");
        return;
      }
      const coords = (e as ymaps.MapEvent).get("coords");
      openPlaceModal({
        id: "new",
        type: "user",
        category: "other",
        title: "",
        shortTitle: "",
        address: "",
        coords,
        today: { desc: "" },
        history: { desc: "" },
      });
    };

    mapInstance.events.add("click", handler);
    return () => {
      mapInstance.events.remove("click", handler);
    };
  }, [mapInstance, user, openPlaceModal]);

  const layerData = currentPlace
    ? currentPlace[currentLayer as LayerKey]
    : null;
  const layerImage = currentPlace?.images?.[currentLayer as LayerKey];

  // Convert places to ObjectManager features
  const features = useMemo(() => {
    return displayedPlaces.map((place) => ({
      type: "Feature",
      id: place.id,
      geometry: {
        type: "Point",
        coordinates: place.coords,
      },
      properties: {
        placeId: place.id,
        title: place.title,
        shortTitle: place.shortTitle,
        address: place.address,
        badge: place.today?.badge || "",
      },
      options: {
        iconLayout: "default#image",
        iconImageHref: getMarkerIcon(place.category),
        iconImageSize: [48, 48],
        iconImageOffset: [-24, -48],
      },
    }));
  }, [displayedPlaces]);

  useEffect(() => {
    if (!objectManager) return;

    const handleClick = (e: ymaps.IEvent) => {
      const objectId = e.get("objectId");

      if (objectId === undefined || objectId === null) return;

      const place = places.find((p) => String(p.id) === String(objectId));

      if (!place) return;

      selectPlace(place.id);
    };

    objectManager.objects.events.add("click", handleClick);

    return () => {
      objectManager.objects.events.remove("click", handleClick);
    };
  }, [objectManager, places, selectPlace, mapInstance]);

  return (
    <main className="workspace">
      {/* Left Sidebar */}
      <aside className="sidebar">
        <div className="search-box">
          <svg
            className="search-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.2" y2="16.2" />
          </svg>
          <input
            type="text"
            className="search-input"
            placeholder="Поиск по местам и событиям..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="filter-row" role="group" aria-label="Фильтр мест">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              className={`filter-pill ${activeFilter === f.value ? "active" : ""}`}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="section-label">
          Точки на карте · <span>{displayedPlaces.length}</span>
        </div>

        <div className="place-list">
          {displayedPlaces.map((place) => (
            <button
              key={place.id}
              className={`place-item ${place.id === currentPlaceId ? "active" : ""}`}
              onClick={() => {
                selectPlace(place.id);

                mapInstance?.setCenter(place.coords, 16);
              }}
            >
              <span className="place-dot"></span>
              <div className="place-item-info">
                <div className="place-item-title">
                  {place.shortTitle || place.title}
                </div>
                <div className="place-item-meta">{place.address}</div>
                {place.today?.badge && (
                  <span className="place-item-tag">{place.today.badge}</span>
                )}
              </div>
            </button>
          ))}
        </div>

        <div className="route-teaser">
          <div className="route-teaser-head">
            <span className="route-teaser-badge">Маршрут месяца</span>
          </div>
          <div className="route-teaser-title">Молодая семья с ребёнком</div>
          <div className="route-teaser-meta">
            Выходной 3–4 ч · Бесплатно / до 500 ₽
          </div>
          <button className="btn-route-open" onClick={() => setRouteOpen(true)}>
            <span>Открыть матрицу маршрута</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </button>
        </div>
      </aside>

      {/* Map Stage */}
      <section
        className={`map-stage ${currentLayer === "history" ? "mode-history" : ""}`}
        aria-label="Интерактивная карта Челябинска"
      >
        <div className="map-topbar">
          <div
            className="layer-switcher"
            role="tablist"
            aria-label="Слой времени"
          >
            <button
              className={`layer-btn ${currentLayer === "today" ? "active-today" : ""}`}
              role="tab"
              aria-selected={currentLayer === "today"}
              onClick={() => setLayer("today")}
            >
              Сегодня · 2027
            </button>
            <button
              className={`layer-btn ${currentLayer === "history" ? "active-history" : ""}`}
              role="tab"
              aria-selected={currentLayer === "history"}
              onClick={() => setLayer("history")}
            >
              Что было раньше
            </button>
          </div>

          <div className="map-tools">
            <button
              className="map-tool-btn"
              onClick={() => openPlaceModal(null)}
              title="Поставить метку на карте"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10z" />
                <circle cx="12" cy="11" r="2" />
              </svg>
              Поставить метку
            </button>
          </div>
        </div>

        <YMaps query={{ apikey: "", lang: "ru_RU" }}>
          <Map
            defaultState={{ center: [55.1644, 61.4388], zoom: 13 }}
            instanceRef={(map) => setMapInstance(map)}
            width="100%"
            height="100%"
          >
            <ObjectManager
              instanceRef={setObjectManager}
              features={features}
              options={{
                clusterize: false,
                geoObjectOpenBalloonOnClick: true,
              }}
              objects={{
                preset: "islands#icon",
              }}
            />
            <ZoomControl options={{ position: { right: 10, top: 10 } }} />
            <TypeSelector />
            <FullscreenControl />
          </Map>
        </YMaps>

        {/* Floating Place Card */}
        {currentPlace && (
          <article className="floating-card" style={{ display: "block" }}>
            <div className="card-tabs" role="tablist">
              <button
                className={`card-tab ${currentLayer === "today" ? "active-today" : ""}`}
                role="tab"
                aria-selected={currentLayer === "today"}
                onClick={() => setLayer("today")}
              >
                Сегодня
              </button>
              <button
                className={`card-tab ${currentLayer === "history" ? "active-history" : ""}`}
                role="tab"
                aria-selected={currentLayer === "history"}
                onClick={() => setLayer("history")}
              >
                Что было раньше
              </button>
            </div>

            {layerImage && (
              <div className="card-photo-wrap">
                <img
                  className="card-photo"
                  src={layerImage}
                  alt={currentPlace.title}
                />
                <span className="card-era-badge">
                  {layerData?.badge || "2027"}
                </span>
              </div>
            )}

            <h2 className="card-title">{currentPlace.title}</h2>
            <div className="card-address">{currentPlace.address}</div>
            <p className="card-desc">{layerData?.desc || ""}</p>

            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button
                className={`card-action ${currentLayer === "history" ? "history-btn" : ""}`}
                onClick={() => showToast("Подробнее скоро будет доступно")}
              >
                Читать дальше
              </button>
              <button
                className="btn-icon"
                onClick={() => toggleFavorite(currentPlace.id)}
                title={
                  favorites.includes(currentPlace.id)
                    ? "Убрать из избранного"
                    : "В избранное"
                }
                style={{ padding: "8px 12px" }}
              >
                {favorites.includes(currentPlace.id) ? "♥" : "♡"}
              </button>
            </div>
          </article>
        )}

        {/* Route Drawer */}
        {routeOpen && (
          <aside
            className="route-drawer"
            aria-label="Матрица культурного маршрута"
          >
            <div className="drawer-head">
              <h3 className="drawer-title">Культурный маршрут</h3>
              <button
                className="icon-close"
                onClick={() => setRouteOpen(false)}
                aria-label="Закрыть"
              >
                <svg
                  width="16"
                  height="16"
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

            <div>
              <div className="route-group-label">Для кого:</div>
              <div className="route-pills">
                <button className="route-pill active">Семья с детьми</button>
              </div>
            </div>

            <div>
              <div className="route-group-label">Бюджет:</div>
              <div className="route-pills">
                <button className="route-pill active">Бесплатно</button>
              </div>
            </div>

            <div className="route-stops">
              {route?.stops.map((stop) => (
                <div
                  key={stop.num}
                  className="route-stop"
                  onClick={() => showPlaceOnMap(stop.placeId)}
                  style={{ cursor: "pointer" }}
                >
                  <span className="route-stop-num">{stop.num}</span>
                  <div>
                    <div className="route-stop-title">{stop.title}</div>
                    <div className="route-stop-sub">{stop.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </section>
    </main>
  );
}
