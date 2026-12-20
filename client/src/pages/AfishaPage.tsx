import { useEffect, useState } from 'react';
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
import { api, type AfishaEventDto } from '@/api';

const MONTHS = ['Сентябрь 2027', 'Октябрь 2027', 'Ноябрь 2027', 'Декабрь 2027'] as const;

const CATEGORIES = [
  { value: 'all', label: 'Все' },
  { value: 'theatre', label: 'Театр' },
  { value: 'exhibitions', label: 'Выставки' },
  { value: 'music', label: 'Музыка' },
  { value: 'festivals', label: 'Фестивали' },
  { value: 'workshops', label: 'Мастер-классы' },
  { value: 'tours', label: 'Экскурсии' },
];

// Map a DB category to a month index based on the event's date
function monthIndexFor(dateStr: string): number {
  const d = new Date(dateStr);
  const month = d.getMonth(); // 0=Jan … 11=Dec
  // Our afisha covers Sep–Dec 2027 → indices 0..3
  if (month === 8) return 0; // September
  if (month === 9) return 1; // October
  if (month === 10) return 2; // November
  if (month === 11) return 3; // December
  // Events outside the window go to the closest month
  return month < 8 ? 0 : 3;
}

const CATEGORY_LABELS: Record<string, string> = {
  theatre: 'Театр',
  music: 'Музыка',
  exhibitions: 'Выставки',
  festivals: 'Фестивали',
  workshops: 'Мастер-классы',
  tours: 'Экскурсии',
  other: 'Другое',
};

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
  const [events, setEvents] = useState<AfishaEventDto[]>([]);
  const [loading, setLoading] = useState(true);
  const { showPlaceOnMap } = useApp();

  useEffect(() => {
    void api.afisha.list().then((res) => {
      if (res.ok) setEvents(res.data);
      setLoading(false);
    });
  }, []);

  const filtered = events.filter((e) => {
    const mi = monthIndexFor(e.date);
    if (mi !== monthIndex) return false;
    if (category !== 'all' && e.category !== category) return false;
    return true;
  });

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

        {loading ? (
          <div className="paper-card mx-auto max-w-lg py-12 text-center">
            <p className="font-display text-2xl font-semibold text-foreground">Загрузка афиши…</p>
          </div>
        ) : filtered.length === 0 ? (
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
            {filtered.map((e) => (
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
                  <span className="event-category-badge">
                    {CATEGORY_LABELS[e.category] || e.categoryName || e.category}
                  </span>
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
                    {e.placeId && (
                      <button
                        type="button"
                        className="event-map-link"
                        onClick={() => showPlaceOnMap(e.placeId!)}
                      >
                        Показать на карте
                      </button>
                    )}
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
