import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Heart, Landmark, Users } from 'lucide-react';
import { useApp } from '@/context';

interface RouteBlueprint {
  id: string;
  audienceKey: 'family' | 'couples' | 'seniors' | 'solo';
  audienceLabel: string;
  title: string;
  duration: string;
  stopsCount: string;
  budget: string;
  description: string;
  focusPlaceId: string;
  openMapRoute?: boolean;
  stops: { num: number; title: string; sub: string }[];
}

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

const ROUTE_PRESETS: Record<RouteBlueprint['audienceKey'], RouteBlueprint> = {
  couples: {
    id: 'romance',
    audienceKey: 'couples',
    audienceLabel: 'Для двоих',
    title: 'Романтика городских огней',
    duration: '2–3 ч',
    stopsCount: '5 площадок',
    budget: '≈ 500 ₽',
    description:
      'Прогулка по самым атмосферным местам Челябинска: от Кировки до театра. Проведите вечер в культурном центре города, посетите выставку и завершите его в камерном театре.',
    focusPlaceId: 'kirovka',
    openMapRoute: true,
    stops: [
      { num: 1, title: 'Кировка', sub: 'Начало прогулки с главной пешеходной улицы' },
      { num: 2, title: 'Площадь Революции', sub: 'Исторический центр с памятниками архитектуры' },
      { num: 3, title: 'Набережная реки Миасс', sub: 'Прогулка вдоль реки на закате' },
      { num: 4, title: 'Парк Гагарина', sub: 'Вечерние огни и тихие аллеи' },
      { num: 5, title: 'Молодёжный театр', sub: 'Завершение вечера спектаклем в историческом здании' },
    ],
  },
  family: {
    id: 'family',
    audienceKey: 'family',
    audienceLabel: 'Семьям с детьми',
    title: 'Молодая семья с ребёнком',
    duration: '3–4 ч',
    stopsCount: '3 площадки',
    budget: 'Бесплатно / до 500 ₽',
    description:
      'Удобный маршрут без длинных переходов: интерактивная площадка на Кировке, семейные настольные игры про Челябинск и творческий мастер-класс в детской библиотеке.',
    focusPlaceId: 'kirovka',
    openMapRoute: true,
    stops: [
      {
        num: 1,
        title: 'Кластер «Кировка» · «Песочные истории»',
        sub: 'Крепость из кинетического песка, история города на ощупь',
      },
      {
        num: 2,
        title: '«Озорная игротека»',
        sub: 'Настольные игры серии «Удивительный Челябинск»',
      },
      {
        num: 3,
        title: 'Детская библиотека №17 (0+)',
        sub: 'Мастер-класс по росписи фигурок и «Мамины сказки»',
      },
    ],
  },
  seniors: {
    id: 'heritage',
    audienceKey: 'seniors',
    audienceLabel: 'Для старшего поколения',
    title: 'Наследие старого Челябинска',
    duration: '2,5 ч',
    stopsCount: '3 площадки',
    budget: 'Бесплатно / до 300 ₽',
    description:
      'Спокойная прогулка по знаковым точкам XX века: от Народного дома 1903 года до купеческих кварталов Уфимской улицы и набережной у бывшей Хлебной площади.',
    focusPlaceId: 'theatre',
    openMapRoute: true,
    stops: [
      { num: 1, title: 'Народный дом (Молодёжный театр)', sub: 'Архитектура и история сцены 1903 года' },
      { num: 2, title: 'Улица Уфимская (Кировка)', sub: 'Купеческие особняки и первые фотоателье' },
      { num: 3, title: 'Набережная реки Миасс', sub: 'История каменных мостов и Заречья' },
    ],
  },
  solo: {
    id: 'solo',
    audienceKey: 'solo',
    audienceLabel: 'Для себя',
    title: 'Городской фотомаршрут «Тогда и сейчас»',
    duration: '2 ч',
    stopsCount: '4 площадки',
    budget: 'Бесплатно',
    description:
      'Самостоятельное исследование контрастов Челябинска: сравните архивные кадры XX века с современной застройкой прямо через карту времени.',
    focusPlaceId: 'miass',
    openMapRoute: true,
    stops: [
      { num: 1, title: 'Молодёжный театр', sub: 'Сравнение фасада 1903 года и сегодня' },
      { num: 2, title: 'Кластер «Кировка»', sub: 'Детали исторических вывесок и выставок' },
      { num: 3, title: 'Набережная Миасса', sub: 'Панорамные ракурсы на центр города' },
      { num: 4, title: 'Библиотека №17', sub: 'Краеведческие фотоальбомы района' },
    ],
  },
};

export function RoutesPage() {
  const { showPlaceOnMap } = useApp();
  const navigate = useNavigate();
  const [selectedAudience, setSelectedAudience] =
    useState<RouteBlueprint['audienceKey']>('couples');

  const activeRoute = ROUTE_PRESETS[selectedAudience];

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

        <div className="route-categories-grid" role="group" aria-label="Категории маршрутов">
          {AUDIENCES.map((item) => {
            const Icon = item.icon;
            const active = selectedAudience === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedAudience(item.key)}
                className={`route-category-card ${active ? 'is-active' : ''}`}
              >
                <span className="route-category-icon" aria-hidden="true">
                  <Icon className="size-7" />
                </span>
                <h2 className="route-category-title">{item.title}</h2>
                <p className="route-category-desc">{item.desc}</p>
              </button>
            );
          })}
        </div>

        <section className="route-preview-section" aria-label="Предпросмотр выбранного маршрута">
          <div className="section-label">Пример маршрута</div>
          <div className="route-preview-card">
            <div className="route-preview-info">
              <span className="route-audience-badge">{activeRoute.audienceLabel}</span>
              <h2 className="route-preview-title">{activeRoute.title}</h2>

              <div className="route-meta-row">
                <div className="route-meta-item">
                  <span className="meta-label">Продолжительность</span>
                  <span className="meta-value tabular-nums">{activeRoute.duration}</span>
                </div>
                <div className="route-meta-item">
                  <span className="meta-label">Остановок</span>
                  <span className="meta-value tabular-nums">{activeRoute.stopsCount}</span>
                </div>
                <div className="route-meta-item">
                  <span className="meta-label">Бюджет</span>
                  <span className="meta-value tabular-nums">{activeRoute.budget}</span>
                </div>
              </div>

              <p className="route-preview-desc">{activeRoute.description}</p>

              <button
                type="button"
                className="card-action"
                onClick={() => {
                  if (activeRoute.id === 'family') {
                    navigate('/map', { state: { openRoute: true } });
                  } else {
                    showPlaceOnMap(activeRoute.focusPlaceId);
                  }
                }}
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
                    <div className="route-stop-sub">{stop.sub}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
