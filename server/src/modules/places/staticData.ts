// Mock data for system places (read-only) and curated routes.
// These mirror the static places/routes that used to live inline in
// server.js and are also duplicated in the client's api.ts for static demo.

export interface SystemPlace {
  id: string;
  type: 'system';
  category: string;
  title: string;
  shortTitle: string;
  address: string;
  coords: [number, number];
  images?: { today: string; history: string };
  today?: { badge?: string; desc?: string; event?: { title: string; date?: string; time?: string } };
  history?: { badge?: string; desc?: string; period?: string };
}

export const systemPlaces: SystemPlace[] = [
  {
    id: 'theatre',
    type: 'system',
    category: 'theatre',
    title: 'Челябинский государственный Молодёжный театр',
    shortTitle: 'Молодёжный театр',
    address: 'ул. Кирова, 116',
    coords: [55.1644, 61.4026],
    images: {
      today: '/images/theatre-today.png',
      history: '/images/theatre-history.png',
    },
    today: {
      badge: '2027 · Афиша',
      desc: '17 июня в 19:00 — «Собачье сердце» по роману М. Булгакова. Театр для всей семьи, сочетающий классику и современный взгляд на искусство.',
      event: { title: 'Собачье сердце', date: '2027-06-17', time: '19:00' },
    },
    history: {
      badge: '1903–1980 · Архив',
      desc: 'Народный дом открылся в ноябре 1903 года. Здесь размещался самый крупный в городе театрально-концертный зал, библиотека-читальня и первый детский сад.',
      period: '1903–1980',
    },
  },
  {
    id: 'kirovka',
    type: 'system',
    category: 'family',
    title: 'Культурный кластер «Кировка»',
    shortTitle: 'Кластер «Кировка»',
    address: 'ул. Кирова, 94',
    coords: [55.1618, 61.4011],
    today: {
      badge: 'Выходной · Бесплатно',
      desc: '«Песочные истории» — крепость из кинетического песка и история города на ощупь. В День города здесь проходит акция «Челябинск читающий».',
    },
    history: {
      badge: '1930–1990 · Архив',
      desc: 'В прошлом — главная торговая магистраль Уфимская с купеческими домами, типографиями и первыми городскими фотоателье середины XX века.',
      period: '1930–1990',
    },
  },
  {
    id: 'miass',
    type: 'system',
    category: 'walk',
    title: 'Набережная реки Миасс',
    shortTitle: 'Набережная Миасса',
    address: 'ул. Труда, 153',
    coords: [55.1691, 61.4048],
    today: {
      badge: '13.09 · Праздник',
      desc: 'Вернисаж общественных организаций и творческих союзов города. Открытые лекции, уличные выставки и музыкальные вечера у воды.',
      event: { title: 'Вернисаж', date: '2027-09-13' },
    },
    history: {
      badge: '1940–1985 · Архив',
      desc: 'Рядом с Хлебной площадью располагались деревянные пристани, торговые ряды и первые каменные мосты, связывавшие центр с Заречьем.',
      period: '1940–1985',
    },
  },
  {
    id: 'library',
    type: 'system',
    category: 'family',
    title: 'Детская библиотека №17',
    shortTitle: 'Библиотека №17',
    address: 'ул. Свободы, 88',
    coords: [55.1629, 61.4112],
    today: {
      badge: 'Будний вечер · 0+',
      desc: '«Мамины сказки» (0+), мастер-класс по росписи фигурок и настольная «Озорная игротека» — игры серии «Удивительный Челябинск».',
    },
    history: {
      badge: '1950–1990 · Архив',
      desc: 'Открыта в послевоенные годы как районный читальный зал и кружок юных краеведов, где школьники собирали первые фотоальбомы города.',
      period: '1950–1990',
    },
  },
];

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

export const routes: Route[] = [
  {
    id: 'family',
    title: 'Молодая семья с ребёнком',
    audience: 'Семья с детьми',
    duration: '3–4 ч',
    budget: 'Бесплатно / до 500 ₽',
    stops: [
      { num: 1, title: 'Кластер «Кировка» · «Песочные истории»', desc: 'Крепость из кинетического песка, история города на ощупь', placeId: 'kirovka' },
      { num: 2, title: '«Озорная игротека»', desc: 'Настольные игры «Удивительный Челябинск»', placeId: 'kirovka' },
      { num: 3, title: 'Детская библиотека №17 (0+)', desc: 'Мастер-класс по росписи фигурок и «Мамины сказки»', placeId: 'library' },
    ],
  },
];
