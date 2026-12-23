import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Heart, Landmark, Sparkles, Users } from 'lucide-react';
import { api, type CulturalRouteDto } from '@/api';

const AUDIENCES = [
  {
    key: 'teens' as const,
    title: 'Подросткам 14–17',
    desc: 'Наука, VR, квесты, катки, бесплатные кружки, загородные поездки и билеты по Пушкинской карте.',
    icon: Sparkles,
    keywords: ['подрост', '14–17', '14-17', 'teens', 'пушкинск'],
  },
  {
    key: 'seniors' as const,
    title: 'Для старшего поколения',
    desc: 'Музеи со льготами, театры, бесплатные курсы и клубы 55+, бассейны, термы и спокойные прогулки.',
    icon: Landmark,
    keywords: ['seniors', 'старш', 'пенсион', 'спокойн', '55+'],
  },
  {
    key: 'family' as const,
    title: 'Семьям с детьми',
    desc: 'Семейные маршруты, праздники круглый год, творческие мастерские и прогулки по Челябинску.',
    icon: Users,
    keywords: ['family', 'семь', 'дет', 'ребён', 'ребен', 'праздник'],
  },
  {
    key: 'couples' as const,
    title: 'Для двоих',
    desc: 'Театр, выставки, концерты и культурные прогулки для атмосферного вечера в центре города.',
    icon: Heart,
    keywords: ['couples', 'двоих', 'вдвоём', 'вдвоем', 'романт'],
  },
  {
    key: 'solo' as const,
    title: 'Для себя',
    desc: 'Городские локации, выставки, самостоятельное исследование архитектуры и новые впечатления.',
    icon: Compass,
    keywords: ['solo', 'себя', 'соло', 'самостоят', 'один'],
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
      {
        num: 1,
        title: 'Кластер «Кировка» · «Песочные истории»',
        desc: 'Крепость из кинетического песка, история города на ощупь',
        placeId: 'kirovka',
        coords: [55.1618, 61.4011],
      },
      {
        num: 2,
        title: '«Озорная игротека»',
        desc: 'Настольные игры серии «Удивительный Челябинск»',
        placeId: 'kirovka',
        coords: [55.1618, 61.4011],
      },
      {
        num: 3,
        title: 'Детская библиотека №17 (0+)',
        desc: 'Мастер-класс по росписи фигурок и «Мамины сказки»',
        placeId: 'library',
        coords: [55.1629, 61.4112],
      },
    ],
  },
];

function matchesAudience(route: CulturalRouteDto, keywords: readonly string[]): boolean {
  const hay = `${route.audience} ${route.title} ${route.slug}`.toLowerCase();
  return keywords.some((kw) => hay.includes(kw));
}

export function RoutesPage() {
  const navigate = useNavigate();
  const [routes, setRoutes] = useState<CulturalRouteDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAudience, setSelectedAudience] = useState<string>('all');
  const [selectedSlug, setSelectedSlug] = useState<string>('');

  useEffect(() => {
    void api.culturalRoutes.list().then((res) => {
      const data = res.ok && res.data.length > 0 ? res.data : FALLBACK_ROUTES;
      setRoutes(data);
      setLoading(false);
    });
  }, []);

  // Match all published routes belonging to each audience category
  const audienceRoutes = useMemo(
    () =>
      AUDIENCES.map((a) => {
        const matched = routes.filter((r) => matchesAudience(r, a.keywords));
        return {
          ...a,
          matched,
          route: matched[0],
        };
      }),
    [routes],
  );

  const visibleRoutes = useMemo(() => {
    if (selectedAudience === 'all') return routes;
    const group = audienceRoutes.find((a) => a.key === selectedAudience);
    return group && group.matched.length > 0 ? group.matched : routes;
  }, [routes, audienceRoutes, selectedAudience]);

  const activeRoute = useMemo(
    () =>
      visibleRoutes.find((r) => r.slug === selectedSlug) ??
      routes.find((r) => r.slug === selectedSlug) ??
      visibleRoutes[0],
    [visibleRoutes, routes, selectedSlug],
  );

  const handleOpen = (route: CulturalRouteDto | undefined) => {
    if (!route) return;
    navigate(`/map?route=${encodeURIComponent(route.slug)}`, {
      state: { openRoute: true, routeSlug: route.slug },
    });
  };

  return (
    <main id="main-content" className="page-view">
      <div className="page-container">
        <header className="page-header">
          <h1 className="page-title">Культурные маршруты</h1>
          <p className="page-subtitle">
            Готовые подборки мест и прогулок по Челябинску — выберите категорию и откройте маршрут на
            карте
          </p>
        </header>

        {loading ? (
          <div className="paper-card mx-auto max-w-lg py-12 text-center">
            <p className="font-display text-2xl font-semibold text-foreground">
              Загрузка маршрутов…
            </p>
          </div>
        ) : routes.length === 0 ? (
          <div className="paper-card mx-auto max-w-lg py-12 text-center">
            <p className="font-display text-2xl font-semibold text-foreground">
              Маршруты пока не добавлены
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Готовые маршруты появятся здесь после публикации в панели управления.
            </p>
          </div>
        ) : (
          <>
            <div className="route-categories-grid" role="group" aria-label="Категории маршрутов">
              {audienceRoutes.map((item) => {
                const Icon = item.icon;
                const count = item.matched.length;
                const active = selectedAudience === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (count === 0) return;
                      if (active) {
                        setSelectedAudience('all');
                      } else {
                        setSelectedAudience(item.key);
                        setSelectedSlug(item.matched[0].slug);
                      }
                    }}
                    className={`route-category-card ${active ? 'is-active' : ''} ${count === 0 ? 'opacity-50' : ''}`}
                    disabled={count === 0}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="route-category-icon" aria-hidden="true">
                        <Icon className="size-7" />
                      </span>
                      {count > 0 && (
                        <span className="rounded-full border border-border bg-background px-2.5 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                          {count} {count === 1 ? 'маршрут' : count < 5 ? 'маршрута' : 'маршрутов'}
                        </span>
                      )}
                    </div>
                    <h2 className="route-category-title">{item.title}</h2>
                    <p className="route-category-desc">{item.desc}</p>
                  </button>
                );
              })}
            </div>

            {routes.length > 1 && (
              <div
                className="mb-8 flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Доступные маршруты"
              >
                <button
                  type="button"
                  onClick={() => setSelectedAudience('all')}
                  className={`filter-pill ${selectedAudience === 'all' ? 'active' : ''}`}
                >
                  Все маршруты ({routes.length})
                </button>
                {visibleRoutes.map((r) => {
                  const selected = activeRoute?.slug === r.slug;
                  return (
                    <button
                      key={r.slug}
                      type="button"
                      onClick={() => setSelectedSlug(r.slug)}
                      className={`filter-pill ${selected ? 'active' : ''}`}
                    >
                      {r.title}
                    </button>
                  );
                })}
              </div>
            )}

            {activeRoute && (
              <section
                className="route-preview-section"
                aria-label="Предпросмотр выбранного маршрута"
              >
                <div className="section-label">Готовый маршрут</div>
                <div className="route-preview-card">
                  <div className="route-preview-info">
                    <span className="route-audience-badge">
                      {activeRoute.audience || 'Маршрут'}
                    </span>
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
