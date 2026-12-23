// Full in-browser persistence & API adapter used ONLY when VITE_STATIC_DEMO=true
// (e.g. GitHub Pages deployment where no Node.js backend server is running).
// Shares one localStorage-backed dataset between the public portal and the React-Admin panel
// so creating/moderating places, publishing afisha events, editing routes, managing users,
// and logging in all work end-to-end directly in the browser.

import type { FavoriteRow, Place, Role, Route, User } from '../types';
import type {
  ActiveSessionRow,
  AdminStats,
  AfishaEventDto,
  ApiResult,
  AuthResponse,
  AuthSessionInfo,
  CulturalRouteDto,
  PlacePayload,
} from '../api';

const STORAGE_KEY = 'chelyabinsk2027_pages_db_v1';
const BASE = import.meta.env.BASE_URL || '/';

function assetUrl(relative: string): string {
  return `${BASE}${relative.replace(/^\//, '')}`;
}

export const STATIC_DEMO_CREDENTIALS = {
  admin: { email: 'admin@chelyabinsk2027.local', password: 'admin2027' },
  moderator: { email: 'moderator@chelyabinsk2027.local', password: 'mod2027' },
  user: { email: 'resident@chelyabinsk2027.local', password: 'user2027' },
} as const;

interface StoredUser {
  id: number;
  email: string;
  name: string;
  role: Role;
  password: string;
  created_at: string;
}

interface StoredPlace {
  dbId: number;
  userId: number;
  authorName: string;
  authorEmail: string;
  title: string;
  shortTitle: string;
  address: string;
  lat: number;
  lon: number;
  category: string;
  descriptionToday: string;
  descriptionHistory: string;
  imageToday: string | null;
  imageHistory: string | null;
  status: 'pending' | 'approved' | 'rejected';
  rejectReason: string | null;
  createdAt: string;
  updatedAt: string;
  moderatedAt: string | null;
}

interface StoredAfisha {
  dbId: number;
  title: string;
  description: string;
  venue: string;
  placeId: string | null;
  category: string;
  price: string;
  image: string | null;
  startsAt: string;
  status: 'draft' | 'published';
  createdAt: string;
  updatedAt: string;
}

interface StoredRouteStop {
  num: number;
  title: string;
  desc: string;
  placeId: string | null;
  lat: number | null;
  lon: number | null;
}

interface StoredRoute {
  dbId: number;
  slug: string;
  title: string;
  audience: string;
  description: string;
  duration: string;
  budget: string;
  status: 'draft' | 'published';
  stops: StoredRouteStop[];
  createdAt: string;
  updatedAt: string;
}

interface StaticDb {
  version: number;
  nextUserId: number;
  nextPlaceId: number;
  nextAfishaId: number;
  nextRouteId: number;
  sessionUserId: number | null;
  loginCountToday: number;
  users: StoredUser[];
  places: StoredPlace[];
  afisha: StoredAfisha[];
  routes: StoredRoute[];
  favoritesByUser: Record<string, FavoriteRow[]>;
}

const AFISHA_CATEGORY_NAMES: Record<string, string> = {
  theatre: 'Театр',
  music: 'Музыка',
  exhibitions: 'Выставки',
  festivals: 'Фестивали',
  workshops: 'Мастер-классы',
  tours: 'Экскурсии',
  other: 'Другое',
};

const SYSTEM_PLACES: Place[] = [
  {
    id: 'theatre',
    type: 'system',
    category: 'theatre',
    title: 'Челябинский государственный Молодёжный театр',
    shortTitle: 'Молодёжный театр',
    address: 'ул. Кирова, 116',
    coords: [55.1644, 61.4026],
    images: {
      today: assetUrl('images/theatre-today.webp'),
      history: assetUrl('images/theatre-history.webp'),
    },
    today: {
      badge: 'Сегодня · 2027',
      desc: 'Ведущий театр для детей, подростков и семей в самом центре Кировки: современная сцена, классические и экспериментальные постановки, театральные лаборатории и открытые встречи со зрителями.',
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
      badge: 'Сегодня · 2027',
      desc: 'Главная пешеходная улица Челябинска и открытое городское пространство с купеческими особняками, бронзовыми скульптурами, кофейнями, уличными музыкантами и вечерней иллюминацией.',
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
      badge: 'Сегодня · 2027',
      desc: 'Обновлённая прогулочная набережная в центре Челябинска с амфитеатром у воды, смотровыми площадками, светомузыкальным фонтаном, велодорожками и видом на историческое Заречье.',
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
      badge: 'Сегодня · 2027',
      desc: 'Уютное семейное читательское пространство с обновлённым фондом, детскими клубами, настольными играми серии «Удивительный Челябинск» и творческими мастерскими для ребят от 0+.',
    },
    history: {
      badge: '1950–1990 · Архив',
      desc: 'Открыта в послевоенные годы как районный читальный зал и кружок юных краеведов, где школьники собирали первые фотоальбомы города.',
      period: '1950–1990',
    },
  },
];

function createSeedDb(): StaticDb {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

  return {
    version: 1,
    nextUserId: 4,
    nextPlaceId: 106,
    nextAfishaId: 6,
    nextRouteId: 5,
    sessionUserId: null,
    loginCountToday: 7,
    users: [
      {
        id: 1,
        email: STATIC_DEMO_CREDENTIALS.admin.email,
        name: 'Администратор',
        role: 'admin',
        password: STATIC_DEMO_CREDENTIALS.admin.password,
        created_at: daysAgo(30),
      },
      {
        id: 2,
        email: STATIC_DEMO_CREDENTIALS.moderator.email,
        name: 'Куратор афиши',
        role: 'moderator',
        password: STATIC_DEMO_CREDENTIALS.moderator.password,
        created_at: daysAgo(14),
      },
      {
        id: 3,
        email: STATIC_DEMO_CREDENTIALS.user.email,
        name: 'Анна Соколова',
        role: 'user',
        password: STATIC_DEMO_CREDENTIALS.user.password,
        created_at: daysAgo(3),
      },
    ],
    places: [
      {
        dbId: 101,
        userId: 1,
        authorName: 'Администратор',
        authorEmail: STATIC_DEMO_CREDENTIALS.admin.email,
        title: 'Государственный исторический музей Южного Урала',
        shortTitle: 'Исторический музей',
        address: 'ул. Труда, 100',
        lat: 55.1684,
        lon: 61.4002,
        category: 'museum',
        descriptionToday:
          'Главный музейный комплекс на берегу Миасса: экспозиции природы, древней истории Урала, зал Челябинского метеорита и открытые вечерние лекции.',
        descriptionHistory:
          'Здание возведено на месте исторической Челябинской крепости 1736 года, где начинался город и стояли первые сторожевые башни у переправы.',
        imageToday: assetUrl('images/hero-present.jpg'),
        imageHistory: assetUrl('images/hero-past.jpg'),
        status: 'approved',
        rejectReason: null,
        createdAt: daysAgo(10),
        updatedAt: daysAgo(2),
        moderatedAt: daysAgo(10),
      },
      {
        dbId: 102,
        userId: 2,
        authorName: 'Куратор афиши',
        authorEmail: STATIC_DEMO_CREDENTIALS.moderator.email,
        title: 'Театр оперы и балета им. М. И. Глинки',
        shortTitle: 'Театр оперы и балета',
        address: 'пл. Искусств, 1',
        lat: 55.1665,
        lon: 61.4038,
        category: 'theatre',
        descriptionToday:
          'Симфонические премьеры, классический балет и фестиваль «В честь Екатерины Максимовой» в самом центре площади Искусств.',
        descriptionHistory:
          'Проект здания начали в 1937 году, а в годы войны в недостроенных стенах размещался эвакуированный завод «Калибр»; первый занавес поднялся в 1956 году.',
        imageToday: null,
        imageHistory: null,
        status: 'approved',
        rejectReason: null,
        createdAt: daysAgo(8),
        updatedAt: daysAgo(1),
        moderatedAt: daysAgo(8),
      },
      {
        dbId: 103,
        userId: 3,
        authorName: 'Анна Соколова',
        authorEmail: STATIC_DEMO_CREDENTIALS.user.email,
        title: 'Алое поле и храм Александра Невского',
        shortTitle: 'Алое поле',
        address: 'пр. Ленина, 58а',
        lat: 55.1604,
        lon: 61.3879,
        category: 'park',
        descriptionToday:
          'Тихий зелёный сквер в центре города, обновлённые аллеи для прогулок, детская площадка и архитектурная доминанта красного кирпича.',
        descriptionHistory:
          'В XIX веке площадь называлась Александровской; здесь проходили городские ярмарки, а в 1911 году был освящён храм по проекту А. Н. Померанцева.',
        imageToday: null,
        imageHistory: null,
        status: 'approved',
        rejectReason: null,
        createdAt: daysAgo(6),
        updatedAt: daysAgo(1),
        moderatedAt: daysAgo(5),
      },
      {
        dbId: 104,
        userId: 3,
        authorName: 'Анна Соколова',
        authorEmail: STATIC_DEMO_CREDENTIALS.user.email,
        title: 'Зал камерной и органной музыки «Родина»',
        shortTitle: 'Органный зал «Родина»',
        address: 'ул. Кирова, 78',
        lat: 55.1689,
        lon: 61.4024,
        category: 'theatre',
        descriptionToday:
          'Концерты органной и камерной музыки в историческом здании на набережной Миасса — камерная акустика и вечерние программы при свечах.',
        descriptionHistory:
          'Открыт в 1950 году как один из самых красивых кинотеатров послевоенного Челябинска с лепными карнизами и парадной лестницей.',
        imageToday: null,
        imageHistory: null,
        status: 'pending',
        rejectReason: null,
        createdAt: hoursAgo(5),
        updatedAt: hoursAgo(5),
        moderatedAt: null,
      },
      {
        dbId: 105,
        userId: 3,
        authorName: 'Анна Соколова',
        authorEmail: STATIC_DEMO_CREDENTIALS.user.email,
        title: 'Челябинская областная универсальная научная библиотека',
        shortTitle: 'Публичная библиотека',
        address: 'пр. Ленина, 60',
        lat: 55.1601,
        lon: 61.3917,
        category: 'museum',
        descriptionToday:
          'Главный читальный центр региона: выставки редких книг, краеведческий лекторий и открытые встречи с уральскими писателями.',
        descriptionHistory:
          'Основана в 1898 году как бесплатная городская народная библиотека-читальня; нынешнее монументальное здание открылось в 1963 году.',
        imageToday: null,
        imageHistory: null,
        status: 'pending',
        rejectReason: null,
        createdAt: hoursAgo(2),
        updatedAt: hoursAgo(2),
        moderatedAt: null,
      },
    ],
    afisha: [
      {
        dbId: 1,
        title: 'Спектакль «Собачье сердце»',
        description:
          'Большая сцена Молодёжного театра открывает летний цикл постановкой по повести Михаила Булгакова. После спектакля зрителей ждёт короткое обсуждение с актёрами и экскурсия по историческому фойе Народного дома 1903 года.',
        venue: 'Молодёжный театр',
        placeId: 'theatre',
        category: 'theatre',
        price: 'от 600 ₽',
        image: assetUrl('images/theatre-today.webp'),
        startsAt: '2027-06-17T14:00:00.000Z',
        status: 'published',
        createdAt: daysAgo(7),
        updatedAt: hoursAgo(18),
      },
      {
        dbId: 2,
        title: 'Фестиваль «Песочные истории Кировки»',
        description:
          'Семейный уик-энд на главной пешеходной улице: архитекторы и скульпторы строят миниатюрную Челябинскую крепость из кинетического песка, работают детские мастерские и открытый книжный обмен «Челябинск читающий».',
        venue: 'Кластер «Кировка»',
        placeId: 'kirovka',
        category: 'festivals',
        price: 'Бесплатно',
        image: assetUrl('images/hero-present.jpg'),
        startsAt: '2027-06-21T07:00:00.000Z',
        status: 'published',
        createdAt: daysAgo(6),
        updatedAt: daysAgo(1),
      },
      {
        dbId: 3,
        title: 'Выставка «Хроника улиц: 1903–2027»',
        description:
          'Кураторская фотоэкспозиция сравнивает редкие стеклянные негативы дореволюционного Челябинска и современные панорамы города. В программе — авторские медиации каждые два часа и архивный альбом в открытом доступе.',
        venue: 'Исторический музей Южного Урала',
        placeId: 'user-101',
        category: 'exhibitions',
        price: '400 ₽',
        image: assetUrl('images/hero-past.jpg'),
        startsAt: '2027-07-12T13:00:00.000Z',
        status: 'published',
        createdAt: daysAgo(5),
        updatedAt: hoursAgo(12),
      },
      {
        dbId: 4,
        title: 'Симфонический вечер на площади Искусств',
        description:
          'Оркестр Театра оперы и балета имени М. И. Глинки исполняет увертюры и вальсы русской классики. Перед началом концерта — короткий рассказ об истории площади и архитектуре театра.',
        venue: 'Театр оперы и балета им. М. И. Глинки',
        placeId: 'user-102',
        category: 'music',
        price: 'от 800 ₽',
        image: null,
        startsAt: '2027-08-08T14:30:00.000Z',
        status: 'published',
        createdAt: daysAgo(4),
        updatedAt: hoursAgo(9),
      },
      {
        dbId: 5,
        title: 'Городской вернисаж у реки Миасс',
        description:
          'Праздничная набережная объединяет художников, краеведов и музыкальные коллективы Челябинска: уличные пленэры, лекция о деревянных пристанях старого города и вечерний концерт у воды.',
        venue: 'Набережная реки Миасс',
        placeId: 'miass',
        category: 'tours',
        price: 'Бесплатно',
        image: assetUrl('images/theatre-history.webp'),
        startsAt: '2027-09-13T09:00:00.000Z',
        status: 'published',
        createdAt: daysAgo(3),
        updatedAt: hoursAgo(4),
      },
    ],
    routes: [
      {
        dbId: 1,
        slug: 'family',
        title: 'Молодая семья с ребёнком',
        audience: 'Семья с детьми',
        description:
          'Удобный маршрут без длинных переходов: интерактивная площадка на Кировке, семейные настольные игры про Челябинск и творческий мастер-класс в детской библиотеке.',
        duration: '3–4 ч',
        budget: 'Бесплатно / до 500 ₽',
        status: 'published',
        createdAt: daysAgo(9),
        updatedAt: daysAgo(2),
        stops: [
          {
            num: 1,
            title: 'Кластер «Кировка» · «Песочные истории»',
            desc: 'Крепость из кинетического песка, история города на ощупь',
            placeId: 'kirovka',
            lat: 55.1618,
            lon: 61.4011,
          },
          {
            num: 2,
            title: 'Молодёжный театр (Народный дом)',
            desc: 'Семейная афиша и историческое здание 1903 года',
            placeId: 'theatre',
            lat: 55.1644,
            lon: 61.4026,
          },
          {
            num: 3,
            title: 'Детская библиотека №17 (0+)',
            desc: 'Мастер-класс по росписи фигурок и «Мамины сказки»',
            placeId: 'library',
            lat: 55.1629,
            lon: 61.4112,
          },
        ],
      },
      {
        dbId: 2,
        slug: 'couples-evening',
        title: 'Вечерняя прогулка для двоих',
        audience: 'Для двоих',
        description:
          'Атмосферный культурный вечер от площади Искусств до огней набережной реки Миасс: театр, старая Уфимская улица и закат у воды.',
        duration: '2,5 ч',
        budget: 'от 800 ₽',
        status: 'published',
        createdAt: daysAgo(7),
        updatedAt: daysAgo(1),
        stops: [
          {
            num: 1,
            title: 'Театр оперы и балета им. М. И. Глинки',
            desc: 'Вечерний спектакль или симфонический концерт',
            placeId: 'user-102',
            lat: 55.1665,
            lon: 61.4038,
          },
          {
            num: 2,
            title: 'Набережная реки Миасс',
            desc: 'Прогулка вдоль воды и вечерняя подсветка центра',
            placeId: 'miass',
            lat: 55.1691,
            lon: 61.4048,
          },
          {
            num: 3,
            title: 'Кластер «Кировка»',
            desc: 'Камерные кофейни и уличные музыканты старого Челябинска',
            placeId: 'kirovka',
            lat: 55.1618,
            lon: 61.4011,
          },
        ],
      },
      {
        dbId: 3,
        slug: 'seniors-heritage',
        title: 'Спокойная хроника старого города',
        audience: 'Для старшего поколения',
        description:
          'Неспешный исторический маршрут по зелёным аллеям и главным музейным залам: от Алого поля до стен Челябинской крепости.',
        duration: '2–3 ч',
        budget: 'Бесплатно / 400 ₽',
        status: 'published',
        createdAt: daysAgo(5),
        updatedAt: hoursAgo(20),
        stops: [
          {
            num: 1,
            title: 'Алое поле и храм Александра Невского',
            desc: 'Спокойные тенистые аллеи и архитектура начала XX века',
            placeId: 'user-103',
            lat: 55.1604,
            lon: 61.3879,
          },
          {
            num: 2,
            title: 'Исторический музей Южного Урала',
            desc: 'Главные экспозиции края и панорама реки Миасс',
            placeId: 'user-101',
            lat: 55.1684,
            lon: 61.4002,
          },
          {
            num: 3,
            title: 'Набережная реки Миасс',
            desc: 'Отдых на лавочках у воды и виды на историческое Заречье',
            placeId: 'miass',
            lat: 55.1691,
            lon: 61.4048,
          },
        ],
      },
      {
        dbId: 4,
        slug: 'solo-architecture',
        title: 'Архитектурный фотомаршрут для себя',
        audience: 'Для себя',
        description:
          'Самостоятельное исследование контрастов Челябинска: купеческий модерн, советский неоклассицизм и современные культурные пространства.',
        duration: '2 ч',
        budget: 'Бесплатно',
        status: 'published',
        createdAt: daysAgo(4),
        updatedAt: hoursAgo(6),
        stops: [
          {
            num: 1,
            title: 'Исторический музей Южного Урала',
            desc: 'Точка старта у места основания Челябинской крепости',
            placeId: 'user-101',
            lat: 55.1684,
            lon: 61.4002,
          },
          {
            num: 2,
            title: 'Молодёжный театр (Народный дом)',
            desc: 'Фасад 1903 года и сравнение с архивным снимком',
            placeId: 'theatre',
            lat: 55.1644,
            lon: 61.4026,
          },
          {
            num: 3,
            title: 'Алое поле',
            desc: 'Краснокирпичная архитектура и панорама проспекта Ленина',
            placeId: 'user-103',
            lat: 55.1604,
            lon: 61.3879,
          },
        ],
      },
    ],
    favoritesByUser: {
      '1': [
        { place_id: 'theatre', place_type: 'system' },
        { place_id: 'user-101', place_type: 'user' },
      ],
    },
  };
}

let memoryFallbackDb: StaticDb | null = null;

function readDb(): StaticDb {
  if (typeof window === 'undefined') {
    if (!memoryFallbackDb) memoryFallbackDb = createSeedDb();
    return memoryFallbackDb;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StaticDb;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.users)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to memory / fresh seed
  }
  const seeded = createSeedDb();
  writeDb(seeded);
  return seeded;
}

function writeDb(db: StaticDb): void {
  memoryFallbackDb = db;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Storage quota exceeded (e.g. very large data URL) — keep in memory for this session
  }
}

function toPublicUser(u: StoredUser): User {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    created_at: u.created_at,
  };
}

function formatUserPlace(p: StoredPlace): Place & Record<string, unknown> {
  return {
    id: `user-${p.dbId}`,
    dbId: p.dbId,
    type: 'user',
    userId: p.userId,
    authorName: p.authorName,
    authorEmail: p.authorEmail,
    category: p.category,
    title: p.title,
    shortTitle: p.shortTitle,
    address: p.address,
    coords: [p.lat, p.lon],
    lat: p.lat,
    lon: p.lon,
    status: p.status,
    rejectReason: p.rejectReason,
    images: {
      today: p.imageToday,
      history: p.imageHistory,
    },
    imageToday: p.imageToday,
    imageHistory: p.imageHistory,
    descriptionToday: p.descriptionToday,
    descriptionHistory: p.descriptionHistory,
    today: {
      badge: '2027 · От горожан',
      desc: p.descriptionToday,
    },
    history: {
      badge: 'Архив · От горожан',
      desc: p.descriptionHistory,
    },
    createdAt: p.createdAt,
    created_at: p.createdAt,
    updatedAt: p.updatedAt,
    moderatedAt: p.moderatedAt,
  };
}

function formatAfisha(e: StoredAfisha): AfishaEventDto & { updatedAt: string } {
  return {
    id: `evt-${e.dbId}`,
    dbId: e.dbId,
    title: e.title,
    description: e.description,
    venue: e.venue,
    placeId: e.placeId,
    category: e.category,
    categoryName: AFISHA_CATEGORY_NAMES[e.category] || e.category,
    price: e.price,
    image: e.image,
    date: e.startsAt,
    startsAt: e.startsAt,
    status: e.status,
    updatedAt: e.updatedAt,
  };
}

function formatRoute(r: StoredRoute): CulturalRouteDto & { updatedAt: string } {
  return {
    id: r.slug,
    dbId: r.dbId,
    slug: r.slug,
    title: r.title,
    audience: r.audience,
    description: r.description,
    duration: r.duration,
    budget: r.budget,
    status: r.status,
    updatedAt: r.updatedAt,
    stops: r.stops.map((s) => ({
      num: s.num,
      title: s.title,
      desc: s.desc,
      placeId: s.placeId,
      coords: s.lat != null && s.lon != null ? [s.lat, s.lon] : null,
    })),
  };
}

function getCurrentSessionUser(db: StaticDb): StoredUser | null {
  if (db.sessionUserId == null) return null;
  return db.users.find((u) => u.id === db.sessionUserId) ?? null;
}

function parseNumericId(raw: string | number): number {
  const cleaned = String(raw).replace(/^(user-|evt-)/, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

function makeSlug(title: string, id: number): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base ? `route-${id}-${base.replace(/[^a-z0-9-]+/g, '') || 'custom'}` : `route-${id}`;
}

function sortByField<T extends Record<string, unknown>>(
  rows: T[],
  sortParam: string | null,
): T[] {
  if (!sortParam) return rows;
  const [field, order] = sortParam.split(':');
  if (!field) return rows;
  const dir = order?.toUpperCase() === 'ASC' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = a[field];
    const bv = b[field];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    return String(av).localeCompare(String(bv), 'ru') * dir;
  });
}

// ---------------------------------------------------------------------------
// Public & Auth API handlers for api.ts when VITE_STATIC_DEMO=true
// ---------------------------------------------------------------------------

export const staticApi = {
  auth: {
    async login(email: string, password: string): Promise<ApiResult<AuthResponse>> {
      const db = readDb();
      const normEmail = email.trim().toLowerCase();
      const found = db.users.find(
        (u) => u.email.toLowerCase() === normEmail && u.password === password,
      );
      if (!found) {
        return {
          ok: false,
          status: 401,
          data: {
            success: false,
            error: 'Неверный email или пароль',
          } as AuthResponse,
        };
      }
      db.sessionUserId = found.id;
      db.loginCountToday += 1;
      writeDb(db);
      return {
        ok: true,
        status: 200,
        data: { success: true, user: toPublicUser(found) },
      };
    },

    async register(name: string, email: string, password: string): Promise<ApiResult<AuthResponse>> {
      const db = readDb();
      const normEmail = email.trim().toLowerCase();
      if (!name.trim() || !normEmail || password.length < 6) {
        return {
          ok: false,
          status: 400,
          data: {
            success: false,
            error: 'Заполните имя, email и пароль (минимум 6 символов)',
          } as AuthResponse,
        };
      }
      if (db.users.some((u) => u.email.toLowerCase() === normEmail)) {
        return {
          ok: false,
          status: 409,
          data: {
            success: false,
            error: 'Пользователь с таким email уже зарегистрирован',
          } as AuthResponse,
        };
      }
      const created: StoredUser = {
        id: db.nextUserId++,
        name: name.trim(),
        email: normEmail,
        role: 'user',
        password,
        created_at: new Date().toISOString(),
      };
      db.users.push(created);
      db.sessionUserId = created.id;
      db.loginCountToday += 1;
      writeDb(db);
      return {
        ok: true,
        status: 201,
        data: { success: true, user: toPublicUser(created) },
      };
    },

    async logout(): Promise<ApiResult<{ success: boolean }>> {
      const db = readDb();
      db.sessionUserId = null;
      writeDb(db);
      return { ok: true, status: 200, data: { success: true } };
    },

    async me(): Promise<ApiResult<{ user: User; session?: AuthSessionInfo }>> {
      const db = readDb();
      const user = getCurrentSessionUser(db);
      if (!user) {
        return {
          ok: false,
          status: 401,
          data: {} as { user: User; session?: AuthSessionInfo },
        };
      }
      return {
        ok: true,
        status: 200,
        data: {
          user: toPublicUser(user),
          session: {
            authType: 'static-demo',
            activeSessions: 1,
            accessExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
            accessTtlSeconds: 86_400,
          },
        },
      };
    },

    async sessions(): Promise<ApiResult<{ sessions: ActiveSessionRow[] }>> {
      const db = readDb();
      const user = getCurrentSessionUser(db);
      if (!user) return { ok: false, status: 401, data: { sessions: [] } };
      return {
        ok: true,
        status: 200,
        data: {
          sessions: [
            {
              id: 1,
              jti: 'demo-session',
              user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Browser',
              ip_address: 'GitHub Pages',
              created_at: new Date().toISOString(),
              expires_at: new Date(Date.now() + 86_400_000).toISOString(),
            },
          ],
        },
      };
    },
  },

  admin: {
    async stats(): Promise<ApiResult<AdminStats>> {
      const db = readDb();
      const pending = db.places.filter((p) => p.status === 'pending');
      const approved = db.places.filter((p) => p.status === 'approved');
      const rejected = db.places.filter((p) => p.status === 'rejected');
      return {
        ok: true,
        status: 200,
        data: {
          places: {
            total: db.places.length,
            pending: pending.length,
            approved: approved.length,
            rejected: rejected.length,
            publicCount: SYSTEM_PLACES.length + approved.length,
            systemCount: SYSTEM_PLACES.length,
          },
          users: {
            total: db.users.length,
            admins: db.users.filter((u) => u.role === 'admin').length,
            moderators: db.users.filter((u) => u.role === 'moderator').length,
          },
          sessions: {
            activeTotal: db.sessionUserId ? 1 : 0,
            myActive: db.sessionUserId ? 1 : 0,
          },
          recentPending: pending.slice(0, 5).map(formatUserPlace),
        },
      };
    },

    async revokeUserSessions(userId: number | string): Promise<ApiResult<{ success: boolean; revoked: number }>> {
      const db = readDb();
      const uid = Number(userId);
      const revoked = db.sessionUserId === uid ? 1 : 0;
      return { ok: true, status: 200, data: { success: true, revoked } };
    },
  },

  places: {
    async getAll(category: string | null, search: string | null): Promise<ApiResult<Place[]>> {
      const db = readDb();
      const user = getCurrentSessionUser(db);
      const visibleUserPlaces = db.places
        .filter((p) => p.status === 'approved' || (user && p.userId === user.id))
        .map(formatUserPlace);

      let result: Place[] = [...SYSTEM_PLACES, ...visibleUserPlaces];
      if (category && category !== 'all') {
        result = result.filter((p) => p.category === category);
      }
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        result = result.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.shortTitle.toLowerCase().includes(q) ||
            p.address.toLowerCase().includes(q) ||
            (p.today?.desc || '').toLowerCase().includes(q) ||
            (p.history?.desc || '').toLowerCase().includes(q),
        );
      }
      return { ok: true, status: 200, data: result };
    },

    async getById(id: string): Promise<ApiResult<Place>> {
      const db = readDb();
      const sys = SYSTEM_PLACES.find((p) => p.id === id);
      if (sys) return { ok: true, status: 200, data: sys };
      const numId = parseNumericId(id);
      const found = db.places.find((p) => p.dbId === numId);
      if (!found) return { ok: false, status: 404, data: {} as Place };
      return { ok: true, status: 200, data: formatUserPlace(found) };
    },

    async getMy(): Promise<ApiResult<Place[]>> {
      const db = readDb();
      const user = getCurrentSessionUser(db);
      if (!user) return { ok: true, status: 200, data: [] };
      const mine = db.places.filter((p) => p.userId === user.id).map(formatUserPlace);
      return { ok: true, status: 200, data: mine };
    },

    async create(placeData: PlacePayload): Promise<ApiResult<{ success: boolean; place: Place }>> {
      const db = readDb();
      const user = getCurrentSessionUser(db);
      if (!user) {
        return {
          ok: false,
          status: 401,
          data: { success: false, place: {} as Place },
        };
      }
      const nowIso = new Date().toISOString();
      const autoApprove = user.role === 'admin' || user.role === 'moderator';
      const created: StoredPlace = {
        dbId: db.nextPlaceId++,
        userId: user.id,
        authorName: user.name,
        authorEmail: user.email,
        title: placeData.title.trim(),
        shortTitle: (placeData.shortTitle || placeData.title).trim(),
        address: placeData.address.trim(),
        lat: Number(placeData.lat),
        lon: Number(placeData.lon),
        category: placeData.category || 'other',
        descriptionToday: placeData.descriptionToday || '',
        descriptionHistory: placeData.descriptionHistory || '',
        imageToday: placeData.imageToday ?? null,
        imageHistory: placeData.imageHistory ?? null,
        status: autoApprove ? 'approved' : 'pending',
        rejectReason: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        moderatedAt: autoApprove ? nowIso : null,
      };
      db.places.unshift(created);
      writeDb(db);
      return {
        ok: true,
        status: 201,
        data: { success: true, place: formatUserPlace(created) },
      };
    },

    async update(id: string, placeData: PlacePayload): Promise<ApiResult<{ success: boolean; place: Place }>> {
      const db = readDb();
      const user = getCurrentSessionUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false, place: {} as Place } };
      const numId = parseNumericId(id);
      const found = db.places.find((p) => p.dbId === numId);
      if (!found) return { ok: false, status: 404, data: { success: false, place: {} as Place } };
      if (found.userId !== user.id && user.role !== 'admin' && user.role !== 'moderator') {
        return { ok: false, status: 403, data: { success: false, place: {} as Place } };
      }
      found.title = placeData.title.trim();
      found.shortTitle = (placeData.shortTitle || placeData.title).trim();
      found.address = placeData.address.trim();
      found.lat = Number(placeData.lat);
      found.lon = Number(placeData.lon);
      found.category = placeData.category || found.category;
      found.descriptionToday = placeData.descriptionToday ?? found.descriptionToday;
      found.descriptionHistory = placeData.descriptionHistory ?? found.descriptionHistory;
      if (placeData.imageToday !== undefined) found.imageToday = placeData.imageToday;
      if (placeData.imageHistory !== undefined) found.imageHistory = placeData.imageHistory;
      found.updatedAt = new Date().toISOString();
      writeDb(db);
      return { ok: true, status: 200, data: { success: true, place: formatUserPlace(found) } };
    },

    async delete(id: string): Promise<ApiResult<{ success: boolean }>> {
      const db = readDb();
      const user = getCurrentSessionUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false } };
      const numId = parseNumericId(id);
      const idx = db.places.findIndex((p) => p.dbId === numId);
      if (idx < 0) return { ok: false, status: 404, data: { success: false } };
      db.places.splice(idx, 1);
      writeDb(db);
      return { ok: true, status: 200, data: { success: true } };
    },
  },

  favorites: {
    async getAll(): Promise<ApiResult<FavoriteRow[]>> {
      const db = readDb();
      const user = getCurrentSessionUser(db);
      if (!user) return { ok: true, status: 200, data: [] };
      return {
        ok: true,
        status: 200,
        data: db.favoritesByUser[String(user.id)] ?? [],
      };
    },

    async add(placeId: string, placeType = 'system'): Promise<ApiResult<{ success: boolean }>> {
      const db = readDb();
      const user = getCurrentSessionUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false } };
      const key = String(user.id);
      const list = db.favoritesByUser[key] ?? [];
      if (!list.some((r) => r.place_id === placeId)) {
        list.push({ place_id: placeId, place_type: placeType });
      }
      db.favoritesByUser[key] = list;
      writeDb(db);
      return { ok: true, status: 200, data: { success: true } };
    },

    async remove(placeId: string): Promise<ApiResult<{ success: boolean }>> {
      const db = readDb();
      const user = getCurrentSessionUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false } };
      const key = String(user.id);
      db.favoritesByUser[key] = (db.favoritesByUser[key] ?? []).filter(
        (r) => r.place_id !== placeId,
      );
      writeDb(db);
      return { ok: true, status: 200, data: { success: true } };
    },
  },

  routes: {
    async getAll(): Promise<ApiResult<Route[]>> {
      const db = readDb();
      const published = db.routes
        .filter((r) => r.status === 'published')
        .map((r) => ({
          id: r.slug,
          title: r.title,
          audience: r.audience,
          duration: r.duration,
          budget: r.budget,
          stops: r.stops.map((s) => ({
            num: s.num,
            title: s.title,
            desc: s.desc,
            placeId: s.placeId ?? '',
          })),
        }));
      return { ok: true, status: 200, data: published };
    },

    async getById(id: string): Promise<ApiResult<Route>> {
      const res = await staticApi.routes.getAll();
      const found = res.data.find((r) => r.id === id) ?? res.data[0];
      return { ok: !!found, status: found ? 200 : 404, data: (found ?? {}) as Route };
    },
  },

  upload(dataUrl: string): Promise<ApiResult<{ success: boolean; url: string }>> {
    return Promise.resolve({
      ok: true,
      status: 200,
      data: { success: true, url: dataUrl },
    });
  },

  afisha: {
    async list(): Promise<ApiResult<AfishaEventDto[]>> {
      const db = readDb();
      const rows = db.afisha
        .filter((e) => e.status === 'published')
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .map(formatAfisha);
      return { ok: true, status: 200, data: rows };
    },

    async adminList(): Promise<ApiResult<AfishaEventDto[]>> {
      const db = readDb();
      return { ok: true, status: 200, data: db.afisha.map(formatAfisha) };
    },

    async create(payload: Record<string, unknown>): Promise<ApiResult<{ success: boolean; event: AfishaEventDto; error?: string }>> {
      const res = await handleStaticAdminRequest('/api/afisha', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { ok: true, status: 201, data: res.json };
    },

    async update(id: number, payload: Record<string, unknown>): Promise<ApiResult<{ success: boolean; event: AfishaEventDto; error?: string }>> {
      const res = await handleStaticAdminRequest(`/api/afisha/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      return { ok: true, status: 200, data: res.json };
    },

    async remove(id: number): Promise<ApiResult<{ success: boolean; error?: string }>> {
      const res = await handleStaticAdminRequest(`/api/afisha/${id}`, { method: 'DELETE' });
      return { ok: true, status: 200, data: res.json };
    },
  },

  culturalRoutes: {
    async list(): Promise<ApiResult<CulturalRouteDto[]>> {
      const db = readDb();
      const rows = db.routes
        .filter((r) => r.status === 'published')
        .map(formatRoute);
      return { ok: true, status: 200, data: rows };
    },

    async getById(id: string): Promise<ApiResult<CulturalRouteDto>> {
      const db = readDb();
      const found = db.routes.find((r) => r.slug === id || String(r.dbId) === id);
      if (!found) return { ok: false, status: 404, data: {} as CulturalRouteDto };
      return { ok: true, status: 200, data: formatRoute(found) };
    },

    async adminList(): Promise<ApiResult<CulturalRouteDto[]>> {
      const db = readDb();
      return { ok: true, status: 200, data: db.routes.map(formatRoute) };
    },

    async create(payload: Record<string, unknown>): Promise<ApiResult<{ success: boolean; route: CulturalRouteDto; error?: string }>> {
      const res = await handleStaticAdminRequest('/api/routes', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return { ok: true, status: 201, data: res.json };
    },

    async update(id: number, payload: Record<string, unknown>): Promise<ApiResult<{ success: boolean; route: CulturalRouteDto; error?: string }>> {
      const res = await handleStaticAdminRequest(`/api/routes/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      return { ok: true, status: 200, data: res.json };
    },

    async remove(id: number): Promise<ApiResult<{ success: boolean; error?: string }>> {
      const res = await handleStaticAdminRequest(`/api/routes/${id}`, { method: 'DELETE' });
      return { ok: true, status: 200, data: res.json };
    },
  },
};

// ---------------------------------------------------------------------------
// Unified Admin HTTP adapter for adminHttpClient when VITE_STATIC_DEMO=true
// ---------------------------------------------------------------------------

function makeStaticError(status: number, message: string): never {
  const err = new Error(message) as Error & { status: number; body: { error: string } };
  err.status = status;
  err.body = { error: message };
  throw err;
}

function okResponse(json: unknown, status = 200) {
  return {
    status,
    headers: new Headers({ 'content-type': 'application/json' }),
    body: JSON.stringify(json),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    json: json as any,
  };
}

export async function handleStaticAdminRequest(
  rawUrl: string,
  options: { method?: string; body?: string } = {},
) {
  const db = readDb();
  const actor = getCurrentSessionUser(db);
  if (!actor || (actor.role !== 'admin' && actor.role !== 'moderator')) {
    makeStaticError(401, 'Требуется вход в панель администратора');
  }

  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? (JSON.parse(options.body) as Record<string, unknown>) : {};

  // Strip scheme/origin and /api[/<token>] prefix to get logical route
  const parsed = new URL(rawUrl, 'http://static.local');
  const params = parsed.searchParams;
  const relPath = parsed.pathname
    .replace(/^\/api(?:\/[a-f0-9]{20})?/i, '')
    .replace(/\/+$/, '') || '/';
  const segments = relPath.split('/').filter(Boolean);
  const resource = segments[0] ?? '';
  const idSeg = segments[1];
  const subAction = segments[2];

  // --- GET /overview ---
  if (resource === 'overview' && method === 'GET') {
    const changes: Array<{
      resource: 'users' | 'places' | 'afisha' | 'routes';
      id: string | number;
      title: string;
      createdAt: string;
      updatedAt: string;
    }> = [
      ...db.afisha.map((e) => ({
        resource: 'afisha' as const,
        id: e.dbId,
        title: e.title,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
      })),
      ...db.places.map((p) => ({
        resource: 'places' as const,
        id: `user-${p.dbId}`,
        title: p.title,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
      ...db.routes.map((r) => ({
        resource: 'routes' as const,
        id: r.dbId,
        title: r.title,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      })),
      ...(actor.role === 'admin'
        ? db.users.map((u) => ({
            resource: 'users' as const,
            id: u.id,
            title: u.name,
            createdAt: u.created_at,
            updatedAt: u.created_at,
          }))
        : []),
    ]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 8);

    const sevenDaysAgo = Date.now() - 7 * 86_400_000;
    return okResponse({
      accounts:
        actor.role === 'admin'
          ? {
              sessions: db.loginCountToday,
              yesterday: Math.max(1, db.loginCountToday - 2),
              userCount: db.users.length,
              newUsers: db.users.filter((u) => new Date(u.created_at).getTime() >= sevenDaysAgo).length,
            }
          : undefined,
      pending: db.places.filter((p) => p.status === 'pending').length,
      eventCount: db.afisha.filter((e) => e.status === 'published').length,
      placeCount: db.places.filter((p) => p.status === 'approved').length,
      routeCount: db.routes.filter((r) => r.status === 'published').length,
      changes,
    });
  }

  // --- GET /search?q=... ---
  if (resource === 'search' && method === 'GET') {
    const q = (params.get('q') || '').trim().toLowerCase();
    if (!q) return okResponse([]);
    const results: Array<{ resource: 'users' | 'places' | 'afisha' | 'routes'; id: string | number; title: string }> = [];
    for (const e of db.afisha) {
      if (`${e.title} ${e.venue} ${e.description}`.toLowerCase().includes(q)) {
        results.push({ resource: 'afisha', id: e.dbId, title: e.title });
      }
    }
    for (const p of db.places) {
      if (`${p.title} ${p.address} ${p.authorName}`.toLowerCase().includes(q)) {
        results.push({ resource: 'places', id: `user-${p.dbId}`, title: p.title });
      }
    }
    for (const r of db.routes) {
      if (`${r.title} ${r.audience} ${r.description}`.toLowerCase().includes(q)) {
        results.push({ resource: 'routes', id: r.dbId, title: r.title });
      }
    }
    if (actor.role === 'admin') {
      for (const u of db.users) {
        if (`${u.name} ${u.email}`.toLowerCase().includes(q)) {
          results.push({ resource: 'users', id: u.id, title: `${u.name} (${u.email})` });
        }
      }
    }
    return okResponse(results.slice(0, 12));
  }

  // --- QUEUE ---
  if (resource === 'queue') {
    if (method === 'GET' && !idSeg) {
      const pending = db.places
        .filter((p) => p.status === 'pending')
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(formatUserPlace);
      return okResponse(pending);
    }
    if (idSeg) {
      const numId = parseNumericId(idSeg);
      const place = db.places.find((p) => p.dbId === numId);
      if (!place) makeStaticError(404, 'Метка не найдена');

      if (method === 'GET' && !subAction) {
        return okResponse(formatUserPlace(place));
      }
      if (method === 'POST' && subAction === 'approve') {
        place.status = 'approved';
        place.rejectReason = null;
        place.moderatedAt = new Date().toISOString();
        place.updatedAt = place.moderatedAt;
        writeDb(db);
        return okResponse({ success: true, place: formatUserPlace(place) });
      }
      if (method === 'POST' && subAction === 'reject') {
        place.status = 'rejected';
        place.rejectReason = String(body.reason ?? '').trim() || 'Отклонено модератором';
        place.moderatedAt = new Date().toISOString();
        place.updatedAt = place.moderatedAt;
        writeDb(db);
        return okResponse({ success: true, place: formatUserPlace(place) });
      }
    }
  }

  // --- PLACES ---
  if (resource === 'places') {
    if (method === 'GET' && !idSeg) {
      let rows = db.places.map(formatUserPlace);
      const idsParam = params.get('ids');
      if (idsParam) {
        const idSet = new Set(idsParam.split(',').map((s) => parseNumericId(s)));
        rows = rows.filter((p) => idSet.has(Number(p.dbId)));
        return okResponse({ data: rows, total: rows.length });
      }
      const search = (params.get('search') || '').trim().toLowerCase();
      if (search) {
        rows = rows.filter((p) =>
          `${p.title} ${p.shortTitle} ${p.address} ${p.authorName} ${p.authorEmail}`
            .toLowerCase()
            .includes(search),
        );
      }
      const category = params.get('category');
      if (category) rows = rows.filter((p) => p.category === category);
      const status = params.get('status');
      if (status) rows = rows.filter((p) => p.status === status);

      rows = sortByField(rows, params.get('sort') || 'created_at:DESC');
      const total = rows.length;
      const page = Math.max(1, Number(params.get('page')) || 1);
      const perPage = Math.max(1, Number(params.get('perPage')) || 25);
      const start = (page - 1) * perPage;
      return okResponse({ data: rows.slice(start, start + perPage), total });
    }

    if (method === 'POST' && !idSeg) {
      const nowIso = new Date().toISOString();
      const created: StoredPlace = {
        dbId: db.nextPlaceId++,
        userId: actor.id,
        authorName: actor.name,
        authorEmail: actor.email,
        title: String(body.title ?? '').trim(),
        shortTitle: String(body.shortTitle ?? body.title ?? '').trim(),
        address: String(body.address ?? '').trim(),
        lat: Number(body.lat),
        lon: Number(body.lon),
        category: String(body.category || 'other'),
        descriptionToday: String(body.descriptionToday ?? ''),
        descriptionHistory: String(body.descriptionHistory ?? ''),
        imageToday: (body.imageToday as string | null | undefined) ?? null,
        imageHistory: (body.imageHistory as string | null | undefined) ?? null,
        status: 'approved',
        rejectReason: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        moderatedAt: nowIso,
      };
      db.places.unshift(created);
      writeDb(db);
      return okResponse({ success: true, place: formatUserPlace(created) }, 201);
    }

    if (idSeg) {
      const numId = parseNumericId(idSeg);
      const idx = db.places.findIndex((p) => p.dbId === numId);
      if (idx < 0) makeStaticError(404, 'Метка не найдена');
      const place = db.places[idx];

      if (method === 'GET') {
        return okResponse(formatUserPlace(place));
      }
      if (method === 'PUT') {
        if (body.title !== undefined) place.title = String(body.title).trim();
        if (body.shortTitle !== undefined) place.shortTitle = String(body.shortTitle).trim();
        if (body.address !== undefined) place.address = String(body.address).trim();
        if (body.lat !== undefined) place.lat = Number(body.lat);
        if (body.lon !== undefined) place.lon = Number(body.lon);
        if (body.category !== undefined) place.category = String(body.category);
        if (body.descriptionToday !== undefined) place.descriptionToday = String(body.descriptionToday);
        if (body.descriptionHistory !== undefined) place.descriptionHistory = String(body.descriptionHistory);
        if (body.imageToday !== undefined) place.imageToday = (body.imageToday as string | null) ?? null;
        if (body.imageHistory !== undefined) place.imageHistory = (body.imageHistory as string | null) ?? null;
        if (body.status && body.status !== place.status) {
          place.status = body.status as StoredPlace['status'];
          place.moderatedAt = new Date().toISOString();
        }
        if (body.rejectReason !== undefined) {
          place.rejectReason = body.rejectReason ? String(body.rejectReason) : null;
        }
        place.updatedAt = new Date().toISOString();
        writeDb(db);
        return okResponse({ success: true, place: formatUserPlace(place) });
      }
      if (method === 'DELETE') {
        db.places.splice(idx, 1);
        writeDb(db);
        return okResponse({ success: true });
      }
    }
  }

  // --- USERS ---
  if (resource === 'users') {
    if (actor.role !== 'admin') makeStaticError(403, 'Только для администратора');

    if (method === 'GET' && !idSeg) {
      let rows = db.users.map(toPublicUser) as Array<User & Record<string, unknown>>;
      const search = (params.get('search') || '').trim().toLowerCase();
      if (search) {
        rows = rows.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(search));
      }
      const role = params.get('role');
      if (role) rows = rows.filter((u) => u.role === role);
      rows = sortByField(rows, params.get('sort') || 'created_at:DESC');
      const total = rows.length;
      const page = Math.max(1, Number(params.get('page')) || 1);
      const perPage = Math.max(1, Number(params.get('perPage')) || 25);
      const start = (page - 1) * perPage;
      return okResponse({ data: rows.slice(start, start + perPage), total });
    }

    if (method === 'POST' && !idSeg) {
      const email = String(body.email ?? '').trim().toLowerCase();
      if (!email) makeStaticError(400, 'Укажите email');
      if (db.users.some((u) => u.email.toLowerCase() === email)) {
        makeStaticError(409, 'Пользователь с таким email уже существует');
      }
      const created: StoredUser = {
        id: db.nextUserId++,
        name: String(body.name ?? '').trim() || 'Новый пользователь',
        email,
        role: (body.role as Role) || 'user',
        password: String(body.password || 'user2027'),
        created_at: new Date().toISOString(),
      };
      db.users.unshift(created);
      writeDb(db);
      return okResponse({ success: true, data: toPublicUser(created) }, 201);
    }

    if (idSeg) {
      const uid = Number(idSeg);
      const user = db.users.find((u) => u.id === uid);
      if (!user) makeStaticError(404, 'Пользователь не найден');

      if (method === 'POST' && subAction === 'revoke-sessions') {
        return okResponse({ success: true, revoked: db.sessionUserId === uid ? 1 : 0 });
      }
      if (method === 'GET') {
        return okResponse(toPublicUser(user));
      }
      if (method === 'PUT') {
        if (body.name !== undefined) user.name = String(body.name).trim();
        if (body.email !== undefined) user.email = String(body.email).trim().toLowerCase();
        if (body.role !== undefined) user.role = body.role as Role;
        writeDb(db);
        return okResponse({ success: true, data: toPublicUser(user) });
      }
      if (method === 'DELETE') {
        const idx = db.users.findIndex((u) => u.id === uid);
        if (idx >= 0) db.users.splice(idx, 1);
        writeDb(db);
        return okResponse({ success: true });
      }
    }
  }

  // --- AFISHA ---
  if (resource === 'afisha') {
    if (method === 'GET' && !idSeg) {
      return okResponse(db.afisha.map(formatAfisha));
    }
    if (method === 'POST' && !idSeg) {
      const nowIso = new Date().toISOString();
      const created: StoredAfisha = {
        dbId: db.nextAfishaId++,
        title: String(body.title ?? '').trim(),
        description: String(body.description ?? ''),
        venue: String(body.venue ?? '').trim(),
        placeId: body.placeId ? String(body.placeId) : null,
        category: String(body.category || 'other'),
        price: String(body.price ?? '').trim(),
        image: body.image ? String(body.image) : null,
        startsAt: String(body.startsAt || nowIso),
        status: body.status === 'draft' ? 'draft' : 'published',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.afisha.unshift(created);
      writeDb(db);
      return okResponse({ success: true, event: formatAfisha(created) }, 201);
    }
    if (idSeg) {
      const eid = parseNumericId(idSeg);
      const idx = db.afisha.findIndex((e) => e.dbId === eid);
      if (idx < 0) makeStaticError(404, 'Событие не найдено');
      const ev = db.afisha[idx];

      if (method === 'GET') {
        return okResponse(formatAfisha(ev));
      }
      if (method === 'PUT') {
        if (body.title !== undefined) ev.title = String(body.title).trim();
        if (body.description !== undefined) ev.description = String(body.description);
        if (body.venue !== undefined) ev.venue = String(body.venue).trim();
        if (body.placeId !== undefined) ev.placeId = body.placeId ? String(body.placeId) : null;
        if (body.category !== undefined) ev.category = String(body.category);
        if (body.price !== undefined) ev.price = String(body.price).trim();
        if (body.image !== undefined) ev.image = body.image ? String(body.image) : null;
        if (body.startsAt !== undefined) ev.startsAt = String(body.startsAt);
        if (body.status !== undefined) ev.status = body.status === 'draft' ? 'draft' : 'published';
        ev.updatedAt = new Date().toISOString();
        writeDb(db);
        return okResponse({ success: true, event: formatAfisha(ev) });
      }
      if (method === 'DELETE') {
        db.afisha.splice(idx, 1);
        writeDb(db);
        return okResponse({ success: true });
      }
    }
  }

  // --- ROUTES ---
  if (resource === 'routes') {
    if (method === 'GET' && !idSeg) {
      return okResponse(db.routes.map(formatRoute));
    }
    if (method === 'POST' && !idSeg) {
      const nowIso = new Date().toISOString();
      const dbId = db.nextRouteId++;
      const rawStops = Array.isArray(body.stops) ? (body.stops as Array<Record<string, unknown>>) : [];
      const created: StoredRoute = {
        dbId,
        slug: body.slug ? String(body.slug) : makeSlug(String(body.title ?? ''), dbId),
        title: String(body.title ?? '').trim(),
        audience: String(body.audience ?? '').trim(),
        description: String(body.description ?? '').trim(),
        duration: String(body.duration ?? '').trim(),
        budget: String(body.budget ?? '').trim(),
        status: body.status === 'draft' ? 'draft' : 'published',
        createdAt: nowIso,
        updatedAt: nowIso,
        stops: rawStops.map((s, i) => ({
          num: i + 1,
          title: String(s.title ?? '').trim(),
          desc: String(s.desc ?? '').trim(),
          placeId: s.placeId ? String(s.placeId) : null,
          lat: s.lat != null ? Number(s.lat) : null,
          lon: s.lon != null ? Number(s.lon) : null,
        })),
      };
      db.routes.unshift(created);
      writeDb(db);
      return okResponse({ success: true, route: formatRoute(created) }, 201);
    }
    if (idSeg) {
      const rid = parseNumericId(idSeg);
      const idx = db.routes.findIndex((r) => r.dbId === rid || r.slug === idSeg);
      if (idx < 0) makeStaticError(404, 'Маршрут не найден');
      const route = db.routes[idx];

      if (method === 'GET') {
        return okResponse(formatRoute(route));
      }
      if (method === 'PUT') {
        if (body.title !== undefined) route.title = String(body.title).trim();
        if (body.audience !== undefined) route.audience = String(body.audience).trim();
        if (body.description !== undefined) route.description = String(body.description).trim();
        if (body.duration !== undefined) route.duration = String(body.duration).trim();
        if (body.budget !== undefined) route.budget = String(body.budget).trim();
        if (body.status !== undefined) route.status = body.status === 'draft' ? 'draft' : 'published';
        if (Array.isArray(body.stops)) {
          const rawStops = body.stops as Array<Record<string, unknown>>;
          route.stops = rawStops.map((s, i) => ({
            num: i + 1,
            title: String(s.title ?? '').trim(),
            desc: String(s.desc ?? '').trim(),
            placeId: s.placeId ? String(s.placeId) : null,
            lat: s.lat != null ? Number(s.lat) : null,
            lon: s.lon != null ? Number(s.lon) : null,
          }));
        }
        route.updatedAt = new Date().toISOString();
        writeDb(db);
        return okResponse({ success: true, route: formatRoute(route) });
      }
      if (method === 'DELETE') {
        db.routes.splice(idx, 1);
        writeDb(db);
        return okResponse({ success: true });
      }
    }
  }

  makeStaticError(404, `Неизвестный маршрут админки: ${method} ${relPath}`);
}
