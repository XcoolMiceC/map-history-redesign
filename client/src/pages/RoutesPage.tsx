import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Heart, Landmark, Users } from 'lucide-react';
import { useApp } from '@/context';
import { api, type CulturalRouteDto } from '@/api';

const AUDIENCES = [
  {
    key: 'family' as const,
    title: 'Семьям с детьми',
    desc: 'Интерактивные мероприятия, творческие мастерские, музеи с практическими занятиями и семейные события.',
    icon: Users,
  },
  {
    key: 'couples' as const,
    title: 'Для двоих',
    desc: 'Театр, выставки, концерты и культурные прогулки для атмосферного вечера в центре города.',
    icon: Heart,
  },
  {
    key: 'seniors' as const,
    title: 'Для старшего поколения',
    desc: 'Музеи, экскурсии с гидом, камерные концерты и спокойные маршруты по историческому центру.',
    icon: Landmark,
  },
  {
    key: 'solo' as const,
    title: 'Для себя',
    desc: 'Городские локации, выставки, самостоятельное исследование архитектуры и новые впечатления.',
    icon: Compass,
  },
];

// Static fallback routes shown while the API is unavailable or in static-demo mode
const FALLBACK_ROUTES: CulturalRouteDto[] = [
  {
    id: 'family',
    dbId: 0,
    slug: 'family',
    title: 'Молодая семья с ребёнком',
    audience: 'Семья с детьми',
    description:
      'Удобный маршрут без длинных переходов: интерактивная площадка на Кировке, семейные настольные игры про Челябинск и творческий мастер-класс в детской библиотеке.',
    duration: '3–4 ч',
    budget: 'Бесплатно / до 500 ₽',
    status: 'published',
    stops: [
      { num: 1, title: 'Кластер «Кировка» · «Песочные истории»', desc: 'Крепость из кинетического песка, история города на ощупь', placeId: 'kirovka', coords: [55.1618, 61.4011] },
      { num: 2, title: '«Озорная игротека»', desc: 'Настольные игры серии «Удивительный Челябинск»', placeId: 'kirovka', coords: [55.1618, 61.4011] },
      { num: 3, title: 'Детская библиотека №17 (0+)', desc: 'Мастер-класс по росписи фигурок и «Мамины сказки»', placeId: 'library', coords: [55.1629, 61.4112] },
    ],
  },
];

export function RoutesPage() {
  const { showPlaceOnMap } = useApp();
  const navigate = useNavigate();
  const [routes, setRoutes] = useState<CulturalRouteDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSlug, setSelectedSlug] = useState<string>('');

  useEffect(() => {
    void api.culturalRoutes.list().then((res) => {
      const data = res.ok && res.data.length > 0 ? res.data : FALLBACK_ROUTES;
      setRoutes(data);
      setLoading(false);
    });
  }, []);

  const activeRoute = routes.find((r) => r.slug === selectedSlug) ?? routes[0];

  // Group routes by audience keyword for the category cards
  const audienceRoutes = AUDIENCES.map((a) => {
    const match = routes.find((r) =>
      r.audience.toLowerCase().includes(a.key) ||
      r.title.toLowerCase().includes(a.key) ||
      (a.key === 'family' && r.slug === 'family'),
    );
    return { ...a, route: match };
  });

  const handleOpen = (route: CulturalRouteDto | undefined) => {
    if (!route) return;
    // If every stop has a placeId that resolves on the map, use showPlaceOnMap
    // for the first one; otherwise navigate to map with route state
    navigate('/map', { state: { openRoute: true, routeSlug: route.slug } });
  };

  return (
    <main id="main-content" className="page-view">
      <div className="page-container">
        <header className="page-header">
          <h1 className="page-title">Культурные маршруты</h1>
          <p className="page-subtitle">
            Подборки мест и событий для прогулки по Челябинску — выберите формат, чтобы увидеть
            остановки
          </p>
        </header>

        {loading ? (
          <div className="paper-card mx-auto max-w-lg py-12 text-center">
            <p className="font-display text-2xl font-semibold text-foreground">Загрузка маршрутов…</p>
          </div>
        ) : routes.length === 0 ? (
          <div className="paper-card mx-auto max-w-lg py-12 text-center">
            <p className="font-display text-2xl font-semibold text-foreground">
              Маршруты пока не добавлены
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Администратор может создать маршрут в панели управления.
            </p>
          </div>
        ) : (
          <>
            <div className="route-categories-grid" role="group" aria-label="Категории маршрутов">
              {audienceRoutes.map((item) => {
                const Icon = item.icon;
                const route = item.route;
                const active = route && activeRoute?.slug === route.slug;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={!!active}
                    onClick={() => route && setSelectedSlug(route.slug)}
                    className={`route-category-card ${active ? 'is-active' : ''} ${!route ? 'opacity-50' : ''}`}
                    disabled={!route}
                  >
                    <span className="route-category-icon" aria-hidden="true">
                      <Icon className="size-7" />
                    </span>
                    <h2 className="route-category-title">{item.title}</h2>
                    <p className="route-category-desc">
                      {route ? route.description.slice(0, 120) + (route.description.length > 120 ? '…' : '') : item.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeRoute && (
              <section className="route-preview-section" aria-label="Предпросмотр выбранного маршрута">
                <div className="section-label">Маршрут</div>
                <div className="route-preview-card">
                  <div className="route-preview-info">
                    <span className="route-audience-badge">{activeRoute.audience || 'Маршрут'}</span>
                    <h2 className="route-preview-title">{activeRoute.title}</h2>

                    <div className="route-meta-row">
                      {activeRoute.duration && (
                        <div className="route-meta-item">
                          <span className="meta-label">Продолжительность</span>
                          <span className="meta-value tabular-nums">{activeRoute.duration}</span>
                        </div>
                      )}
                      <div className="route-meta-item">
                        <span className="meta-label">Остановок</span>
                        <span className="meta-value tabular-nums">{activeRoute.stops.length}</span>
                      </div>
                      {activeRoute.budget && (
                        <div className="route-meta-item">
                          <span className="meta-label">Бюджет</span>
                          <span className="meta-value tabular-nums">{activeRoute.budget}</span>
                        </div>
                      )}
                    </div>

                    {activeRoute.description && (
                      <p className="route-preview-desc">{activeRoute.description}</p>
                    )}

                    <button
                      type="button"
                      className="card-action"
                      onClick={() => handleOpen(activeRoute)}
                    >
                      <span>Открыть маршрут на карте</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="route-stops-preview">
                    {activeRoute.stops.map((stop) => (
                      <div key={stop.num} className="route-stop">
                        <span className="route-stop-num tabular-nums">{stop.num}</span>
                        <div>
                          <div className="route-stop-title">{stop.title}</div>
                          <div className="route-stop-sub">{stop.desc}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
