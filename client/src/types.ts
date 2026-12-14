export type Role = 'user' | 'moderator' | 'admin';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  created_at?: string;
}

export type LayerKey = 'today' | 'history';

export interface LayerData {
  badge?: string;
  desc?: string;
  event?: { title: string; date?: string; time?: string };
  period?: string;
}

export interface PlaceImages {
  today?: string | null;
  history?: string | null;
}

export type PlaceCategory =
  | 'theatre'
  | 'family'
  | 'walk'
  | 'museum'
  | 'park'
  | 'restaurant'
  | 'other';

export interface Place {
  id: string;
  type: 'system' | 'user';
  category: PlaceCategory | string;
  title: string;
  shortTitle: string;
  address: string;
  coords: [number, number];
  today?: LayerData;
  history?: LayerData;
  isPublic?: boolean;
  status?: 'pending' | 'approved' | 'rejected';
  rejectReason?: string | null;
  images?: PlaceImages;
  userId?: number;
  createdAt?: string;
}

export interface FavoriteRow {
  place_id: string;
  place_type: string;
}

// Alias for backward compatibility
export type Favorite = FavoriteRow;

export interface RouteStop {
  num: number;
  title: string;
  desc: string;
  placeId: string;
}

export interface Route {
  id: string;
  title: string;
  audience: string;
  duration: string;
  budget: string;
  stops: RouteStop[];
}
