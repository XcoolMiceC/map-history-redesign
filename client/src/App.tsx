import { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { Place, User } from './types';
import { api } from './api';
import { AppContext, type AppState } from './context';
import { LocalStorage, showToast } from './utils';
import { Topbar } from './components/Topbar';
import { MapPage } from './pages/MapPage';
import { AfishaPage } from './pages/AfishaPage';
import { RoutesPage } from './pages/RoutesPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { MyPlacesPage } from './pages/MyPlacesPage';
import { LoginModal } from './components/LoginModal';
import { PlaceModal } from './components/PlaceModal';
import './styles.css';

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [currentPage, setCurrentPage] = useState('map');
  const [currentLayer, setCurrentLayer] = useState<'today' | 'history'>('today');
  const [currentPlaceId, setCurrentPlaceId] = useState<string | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(null);
  const [placeModalOpen, setPlaceModalOpen] = useState(false);
  const [editingPlace, setEditingPlace] = useState<Place | null>(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [focusPlace, setFocusPlace] = useState<{ id: string; coords: [number, number] } | null>(null);

  const navigate = useNavigate();
  const location = useLocation();

  const navigateTo = useCallback(
    (page: string) => {
      setCurrentPage(page);
      const path = page === 'map' ? '/' : `/${page}`;
      if (location.pathname !== path) navigate(path);
    },
    [location.pathname, navigate],
  );

  // Keep currentPage in sync when browser back/forward is used
  useEffect(() => {
    const path = location.pathname === '/' ? 'map' : location.pathname.replace('/', '');
    setCurrentPage(path);
  }, [location.pathname]);

  // Initial auth check
  useEffect(() => {
    (async () => {
      const result = await api.auth.me();
      if (result.ok && result.data.user) setUser(result.data.user);
    })();
  }, []);

  const loadPlaces = useCallback(async (filter: string = activeFilter) => {
    const category = filter === 'all' ? null : filter;
    const result = await api.places.getAll(category, null);
    if (result.ok) setPlaces(result.data);
  }, [activeFilter]);

  const reloadPlaces = useCallback(() => {
    void loadPlaces();
  }, [loadPlaces]);

  const loadFavorites = useCallback(async () => {
    if (user) {
      const result = await api.favorites.getAll();
      if (result.ok) setFavorites(result.data.map((r) => r.place_id));
    } else {
      setFavorites(LocalStorage.get<string[]>('favorites', []) ?? []);
    }
  }, [user]);

  useEffect(() => {
    void loadPlaces(activeFilter);
  }, [loadPlaces, activeFilter, user]);

  useEffect(() => {
    void loadFavorites();
  }, [loadFavorites]);

  const setLayer = useCallback((layer: 'today' | 'history') => setCurrentLayer(layer), []);

  const selectPlace = useCallback((placeId: string) => {
    setCurrentPlaceId(placeId);
  }, []);

  const openAuthModal = useCallback((type: 'login' | 'register') => setAuthModal(type), []);

  const openPlaceModal = useCallback((place: Place | null = null) => {
    setEditingPlace(place);
    setPlaceModalOpen(true);
  }, []);

  const closePlaceModal = useCallback(() => {
    setPlaceModalOpen(false);
    setEditingPlace(null);
  }, []);

  const showPlaceOnMap = useCallback(
    (placeId: string) => {
      const place = places.find((p) => p.id === placeId);
      setCurrentPlaceId(placeId);
      if (place) setFocusPlace({ id: placeId, coords: place.coords });
      navigateTo('map');
    },
    [navigateTo, places],
  );

  const toggleFavorite = useCallback(
    async (placeId: string) => {
      const isFavorite = favorites.includes(placeId);
      if (user) {
        if (isFavorite) await api.favorites.remove(placeId);
        else await api.favorites.add(placeId);
      }
      const next = isFavorite
        ? favorites.filter((id) => id !== placeId)
        : [...favorites, placeId];
      setFavorites(next);
      if (!user) LocalStorage.set('favorites', next);
      showToast(isFavorite ? 'Удалено из избранного' : 'Добавлено в избранное');
    },
    [favorites, user],
  );

  const setFilter = useCallback((filter: string) => {
    setActiveFilter(filter);
  }, []);

  const value = useMemo<AppState>(
    () => ({
      user,
      setUser,
      currentPage,
      navigateTo,
      currentLayer,
      setLayer,
      currentPlaceId,
      selectPlace,
      openAuthModal,
      openPlaceModal,
      closePlaceModal,
      showPlaceOnMap,
      places,
      favorites,
      toggleFavorite,
      reloadPlaces,
      activeFilter,
      setFilter,
      focusPlace,
      setFocusPlace,
    }),
    [
      user,
      currentPage,
      navigateTo,
      currentLayer,
      setLayer,
      currentPlaceId,
      selectPlace,
      openAuthModal,
      openPlaceModal,
      closePlaceModal,
      showPlaceOnMap,
      places,
      favorites,
      toggleFavorite,
      reloadPlaces,
      activeFilter,
      setFilter,
      focusPlace,
      setFocusPlace,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <LoginModal
        type={authModal}
        onClose={() => setAuthModal(null)}
        onSuccess={(u) => {
          setUser(u);
          setAuthModal(null);
          showToast('Вы успешно вошли в систему');
        }}
        onSwitch={(t) => setAuthModal(t)}
      />
      <PlaceModal
        open={placeModalOpen}
        place={editingPlace}
        onClose={closePlaceModal}
        onSaved={() => {
          closePlaceModal();
          void loadPlaces();
        }}
        onDeleted={() => {
          closePlaceModal();
          void loadPlaces();
        }}
      />
    </AppContext.Provider>
  );
}

function Shell() {
  const location = useLocation();
  const isMap = location.pathname === '/';

  return (
    <div className="app-shell">
      <Topbar />
      <Routes>
        <Route path="/" element={<MapPage />} />
        <Route path="/afisha" element={<AfishaPage />} />
        <Route path="/routes" element={<RoutesPage />} />
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/my-places" element={<MyPlacesPage />} />
      </Routes>
    </div>
  );
}
