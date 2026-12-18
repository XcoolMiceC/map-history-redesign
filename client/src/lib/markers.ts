import museumIcon from '@/assets/markers/Museum.svg';
import theatreIcon from '@/assets/markers/theatre.svg';
import bookIcon from '@/assets/markers/book.svg';
import concertIcon from '@/assets/markers/concert.svg';
import galIcon from '@/assets/markers/gal.svg';
import historicIcon from '@/assets/markers/historic.svg';
import memorialIcon from '@/assets/markers/memorial.svg';

export interface CategoryMeta {
  value: string;
  label: string;
  shortLabel: string;
  icon: string;
}

export const PLACE_CATEGORIES: CategoryMeta[] = [
  { value: 'theatre', label: 'Театр', shortLabel: 'Театр', icon: theatreIcon },
  { value: 'museum', label: 'Музей', shortLabel: 'Музеи', icon: museumIcon },
  { value: 'family', label: 'Для семьи и детей', shortLabel: 'Семья', icon: bookIcon },
  { value: 'walk', label: 'Историческая прогулка', shortLabel: 'Прогулка', icon: historicIcon },
  { value: 'park', label: 'Парк и сквер', shortLabel: 'Парки', icon: memorialIcon },
  { value: 'restaurant', label: 'Сцена / Кафе', shortLabel: 'Сцена', icon: concertIcon },
  { value: 'other', label: 'Галерея / Другое', shortLabel: 'Галереи', icon: galIcon },
];

export const MAP_FILTERS = [
  { value: 'all', label: 'Все' },
  { value: 'theatre', label: 'Театр' },
  { value: 'family', label: 'Семья' },
  { value: 'walk', label: 'Прогулка' },
  { value: 'museum', label: 'Музеи' },
];

export function getMarkerIcon(category: string): string {
  switch (category) {
    case 'theatre':
      return theatreIcon;
    case 'museum':
      return museumIcon;
    case 'family':
    case 'library':
      return bookIcon;
    case 'walk':
    case 'historic':
      return historicIcon;
    case 'park':
    case 'memorial':
      return memorialIcon;
    case 'restaurant':
    case 'concert':
      return concertIcon;
    default:
      return galIcon;
  }
}

export function getCategoryLabel(category: string): string {
  return PLACE_CATEGORIES.find((c) => c.value === category)?.label ?? 'Культурная точка';
}
