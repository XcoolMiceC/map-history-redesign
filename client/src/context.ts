import { createContext, useContext } from 'react';
import type { Place, User } from './types';

export interface AppState {
  user: User | null;
  setUser: (user: User | null) => void;
  currentPage: string;
  navigateTo: (page: string) => void;
  currentLayer: 'today' | 'history';
  setLayer: (layer: 'today' | 'history') => void;
  currentPlaceId: string | null;
  selectPlace: (placeId: string) => void;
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
