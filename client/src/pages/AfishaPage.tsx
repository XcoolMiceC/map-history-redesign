import { useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPin,
  Music,
  Palette,
  Sparkles,
  Theater,
  Wrench,
} from 'lucide-react';
import { useApp } from '@/context';
import { formatDate, formatTime } from '@/utils';

interface AfishaEvent {
  id: string;
  monthIndex: number;
  category: string;
  categoryName: string;
  title: string;
  date: string;
  venue: string;
  description: string;
  price: string;
  placeId: string;
  image?: string;
}

const MONTHS = ['Сентябрь 2027', 'Октябрь 2027', 'Ноябрь 2027'] as const;

const AFISHA_EVENTS: AfishaEvent[] = [
  {
    id: 'evt0',
    monthIndex: 0,
    category: 'festivals',
    categoryName: 'Фестивали',
    title: 'Вернисаж творческих союзов у воды',
    date: '2027-09-13T14:00:00',
    venue: 'Набережная реки Миасс',
    description: 'Открытые лекции, уличные выставки и живые музыкальные вечера в День города.',
    price: 'Бесплатно',
    placeId: 'miass',
  },
  {
    id: 'evt1',
    monthIndex: 1,
    category: 'music',
    categoryName: 'Музыка',
    title: 'Концерт симфонического оркестра',
    date: '2027-10-15T19:00:00',
    venue: 'Челябинский театр драмы им. Наума Орлова',
    description: 'Вечер классической музыки: Чайковский и Рахманинов.',
    price: 'от 500 ₽',
    placeId: 'theatre',
  },
  {
    id: 'evt2',
    monthIndex: 1,
    category: 'exhibitions',
    categoryName: 'Выставки',
    title: 'Выставка «Искусство Урала»',
    date: '2027-10-17T12:00:00',
    venue: 'Челябинский музей изобразительных искусств',
    description: 'Работы местных художников, посвящённые истории города.',
    price: 'Бесплатно',
    placeId: 'kirovka',
  },
  {
    id: 'evt3',
    monthIndex: 1,
    category: 'theatre',
    categoryName: 'Театр',
    title: 'Спектакль «Гроза»',
    date: '2027-10-20T19:00:00',
    venue: 'Молодёжный театр',
    description: 'Классическая пьеса Островского в современной постановке.',
    price: 'от 800 ₽',
    placeId: 'theatre',
    image: `${import.meta.env.BASE_URL}images/theatre-today.webp`,
  },
  {
    id: 'evt4',
    monthIndex: 1,
    category: 'workshops',
    categoryName: 'Мастер-классы',
    title: 'Мастер-класс по керамике',
    date: '2027-10-22T15:00:00',
    venue: 'Кластер «Кировка»',
    description: 'Создайте керамическую работу под руководством мастера.',
    price: 'от 300 ₽',
    placeId: 'kirovka',
  },
  {
    id: 'evt5',
    monthIndex: 1,
    category: 'festivals',
    categoryName: 'Фестивали',
    title: 'Фестиваль уличных искусств',
    date: '2027-10-25T14:00:00',
    venue: 'Набережная реки Миасс',
    description: 'Стрит-арт, танцы и живая музыка на набережной.',
    price: 'Бесплатно',
    placeId: 'miass',
  },
  {
    id: 'evt6',
    monthIndex: 1,
    category: 'tours',
    categoryName: 'Экскурсии',
    title: 'Экскурсия «Старый Челябинск»',
    date: '2027-10-28T11:00:00',
    venue: 'Кластер «Кировка»',
    description: 'Пешеходная экскурсия по историческому центру.',
    price: 'от 200 ₽',
    placeId: 'kirovka',
  },
  {
    id: 'evt7',
    monthIndex: 2,
    category: 'theatre',
    categoryName: 'Театр',
    title: 'Спектакль «Собачье сердце»',
    date: '2027-11-08T19:00:00',
    venue: 'Молодёжный театр',
    description: 'Постановка по повести М. Булгакова в историческом здании Народного дома.',
    price: 'от 700 ₽',
    placeId: 'theatre',
    image: `${import.meta.env.BASE_URL}images/theatre-today.webp`,
  },
  {
    id: 'evt8',
    monthIndex: 2,
    category: 'workshops',
    categoryName: 'Мастер-классы',
    title: '«Озорная игротека» и роспись фигурок',
    date: '2027-11-14T16:00:00',
    venue: 'Детская библиотека №17',
    description: 'Семейная встреча, настольные игры «Удивительный Челябинск» и творческая мастерская.',
    price: 'Бесплатно',
    placeId: 'library',
  },
];

const CATEGORIES = [
  { value: 'all', label: 'Все' },
  { value: 'theatre', label: 'Театр' },
  { value: 'exhibitions', label: 'Выставки' },
  { value: 'music', label: 'Музыка' },
  { value: 'festivals', label: 'Фестивали' },
  { value: 'workshops', label: 'Мастер-классы' },
  { value: 'tours', label: 'Экскурсии' },
];

function CategoryGlyph({ category }: { category: string }) {
  switch (category) {
    case 'music':
      return <Music className="size-8 text-accent/80" aria-hidden="true" />;
    case 'exhibitions':
      return <Palette className="size-8 text-accent/80" aria-hidden="true" />;
    case 'theatre':
      return <Theater className="size-8 text-accent/80" aria-hidden="true" />;
    case 'workshops':
      return <Wrench className="size-8 text-accent/80" aria-hidden="true" />;
    case 'festivals':
      return <Sparkles className="size-8 text-accent/80" aria-hidden="true" />;
    case 'tours':
      return <Compass className="size-8 text-accent/80" aria-hidden="true" />;
    default:
      return <Calendar className="size-8 text-accent/80" aria-hidden="true" />;
  }
}

export function AfishaPage() {
  const [monthIndex, setMonthIndex] = useState(1);
  const [category, setCategory] = useState('all');
  const { showPlaceOnMap } = useApp();

  const events = AFISHA_EVENTS.filter(
    (e) => e.monthIndex === monthIndex && (category === 'all' || e.category === category),
  );

  return (
    <main id="main-content" className="page-view">
      <div className="page-container">
        <header className="page-header">
          <h1 className="page-title">Культурная афиша</h1>
          <p className="page-subtitle">
            Открывайте события, спектакли, выставки и городские прогулки Челябинска 2027
          </p>
        </header>

        <div className="afisha-controls">
          <div className="month-selector">
            <button
              type="button"
              className="month-nav-btn"
              aria-label="Предыдущий месяц"
              disabled={monthIndex === 0}
              onClick={() => setMonthIndex((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <span className="month-label tabular-nums">{MONTHS[monthIndex]}</span>
            <button
              type="button"
              className="month-nav-btn"
              aria-label="Следующий месяц"
              disabled={monthIndex === MONTHS.length - 1}
              onClick={() => setMonthIndex((i) => Math.min(MONTHS.length - 1, i + 1))}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="filter-row" role="group" aria-label="Фильтр событий по категориям">
            {CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-pressed={category === c.value}
                className={`filter-pill ${category === c.value ? 'active' : ''}`}
                onClick={() => setCategory(c.value)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {events.length === 0 ? (
          <div className="paper-card mx-auto max-w-lg py-12 text-center">
            <p className="font-display text-2xl font-semibold text-foreground">
              В этой категории событий пока нет
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Выберите другой месяц или сбросьте фильтр, чтобы увидеть полную программу.
            </p>
            <button
              type="button"
              className="btn-secondary mt-5"
              onClick={() => {
                setCategory('all');
                setMonthIndex(1);
              }}
            >
              Показать события октября
            </button>
          </div>
        ) : (
          <div className="events-grid">
            {events.map((e) => (
              <article key={e.id} className="event-card">
                <div className="event-image-wrap">
                  {e.image ? (
                    <img
                      src={e.image}
                      alt={e.title}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center bg-background/75">
                      <span className="grid size-16 place-items-center rounded-2xl border border-border bg-card shadow-xs">
                        <CategoryGlyph category={e.category} />
                      </span>
                    </div>
                  )}
                  <span className="event-category-badge">{e.categoryName}</span>
                </div>

                <div className="event-card-content">
                  <div className="event-card-datetime tabular-nums">
                    {formatDate(e.date)} · {formatTime(e.date)}
                  </div>
                  <h2 className="event-card-title">{e.title}</h2>
                  <div className="event-card-venue">
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
                    <span>{e.venue}</span>
                  </div>
                  <p className="event-card-desc">{e.description}</p>
                  <div className="event-card-footer">
                    <span className="event-price tabular-nums">{e.price}</span>
                    <button
                      type="button"
                      className="event-map-link"
                      onClick={() => showPlaceOnMap(e.placeId)}
                    >
                      Показать на карте
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
