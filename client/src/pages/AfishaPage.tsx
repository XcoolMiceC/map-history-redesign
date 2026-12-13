import { useState } from 'react';
import { useApp } from '../context';
import { formatDate, formatTime } from '../utils';

const AFISHA_EVENTS = [
  {
    id: 'evt1', category: 'music', categoryName: 'Музыка',
    title: 'Концерт симфонического оркестра', date: '2027-10-15T19:00:00',
    venue: 'Челябинский театр драмы им. Наума Орлова',
    description: 'Вечер классической музыки: Чайковский и Рахманинов.',
    price: 'от 500 ₽', placeId: 'theatre'
  },
  {
    id: 'evt2', category: 'exhibitions', categoryName: 'Выставки',
    title: 'Выставка «Искусство Урала»', date: '2027-10-17T12:00:00',
    venue: 'Челябинский музей изобразительных искусств',
    description: 'Работы местных художников, посвящённые истории города.',
    price: 'Бесплатно', placeId: 'kirovka'
  },
  {
    id: 'evt3', category: 'theatre', categoryName: 'Театр',
    title: 'Спектакль «Гроза»', date: '2027-10-20T19:00:00',
    venue: 'Молодёжный театр',
    description: 'Классическая пьеса Островского в современной постановке.',
    price: 'от 800 ₽', placeId: 'theatre'
  },
  {
    id: 'evt4', category: 'workshops', categoryName: 'Мастер-классы',
    title: 'Мастер-класс по керамике', date: '2027-10-22T15:00:00',
    venue: 'Кластер «Кировка»',
    description: 'Создайте керамическую работу под руководством мастера.',
    price: 'от 300 ₽', placeId: 'kirovka'
  },
  {
    id: 'evt5', category: 'festivals', categoryName: 'Фестивали',
    title: 'Фестиваль уличных искусств', date: '2027-10-25T14:00:00',
    venue: 'Набережная реки Миасс',
    description: 'Стрит-арт, танцы и живая музыка на набережной.',
    price: 'Бесплатно', placeId: 'miass'
  },
  {
    id: 'evt6', category: 'tours', categoryName: 'Экскурсии',
    title: 'Экскурсия «Старый Челябинск»', date: '2027-10-28T11:00:00',
    venue: 'Кластер «Кировка»',
    description: 'Пешеходная экскурсия по историческому центру.',
    price: 'от 200 ₽', placeId: 'kirovka'
  }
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

export function AfishaPage() {
  const [category, setCategory] = useState('all');
  const { showPlaceOnMap } = useApp();

  const events = AFISHA_EVENTS.filter((e) => category === 'all' || e.category === category);

  return (
    <div className="page-view" style={{ display: 'block' }}>
      <div className="page-container">
        <div className="page-header">
          <h1 className="page-title">Культурная афиша</h1>
          <p className="page-subtitle">Открывай события, места и новые впечатления Челябинска</p>
        </div>

        <div className="afisha-controls">
          <div className="month-selector">
            <button className="month-nav-btn" aria-label="Предыдущий месяц">‹</button>
            <span className="month-label">Октябрь 2027</span>
            <button className="month-nav-btn" aria-label="Следующий месяц">›</button>
          </div>

          <div className="filter-row">
            {CATEGORIES.map((c) => (
              <button
                key={c.value}
                className={`filter-pill ${category === c.value ? 'active' : ''}`}
                onClick={() => setCategory(c.value)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="events-grid">
          {events.length === 0 ? (
            <p className="page-subtitle">В этой категории пока нет событий</p>
          ) : (
            events.map((e) => (
              <article key={e.id} className="event-card">
                <div className="event-image-wrap">
                  <span className="event-category-badge">{e.categoryName}</span>
                </div>
                <div className="event-card-content">
                  <h3 className="event-card-title">{e.title}</h3>
                  <div className="event-card-datetime">{formatDate(e.date)} · {formatTime(e.date)}</div>
                  <div className="event-card-venue">{e.venue}</div>
                  <p className="event-card-desc">{e.description}</p>
                  <div className="event-card-footer">
                    <span className="event-price">{e.price}</span>
                    <a
                      href="#"
                      className="event-map-link"
                      onClick={(ev) => {
                        ev.preventDefault();
                        showPlaceOnMap(e.placeId);
                      }}
                    >
                      Показать на карте
                    </a>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
