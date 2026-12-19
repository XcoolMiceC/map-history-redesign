import { createContext, useContext } from 'react';
import type { LayerKey, Place, User } from './types';

export interface WaveOrigin {
  x: number;
  y: number;
}

export interface AppState {
  user: User | null;
  setUser: (user: User | null) => void;
  currentPage: string;
  navigateTo: (page: string) => void;
  currentLayer: LayerKey;
  setLayer: (layer: LayerKey, origin?: WaveOrigin) => void;
  activeYear: number;
  setActiveYear: (year: number, origin?: WaveOrigin) => void;
  currentPlaceId: string | null;
  selectPlace: (placeId: string | null) => void;
  openAuthModal: (type: 'login' | 'register') => void;
  openPlaceModal: (place?: Place | null) => void;
  closePlaceModal: () => void;
  showPlaceOnMap: (placeId: string) => void;
  places: Place[];
  favorites: string[];
  toggleFavorite: (placeId: string) => void;
  reloadPlaces: () => void;
  activeFilter: string;
  setFilter: (filter: string) => void;
  focusPlace: { id: string; coords: [number, number] } | null;
  setFocusPlace: (focus: { id: string; coords: [number, number] } | null) => void;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
