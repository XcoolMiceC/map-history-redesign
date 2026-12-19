import { useNavigate } from 'react-router-dom';

export function AboutPage() {
  const navigate = useNavigate();

  return (
    <main id="main-content" className="paper-page">
      <div className="editorial-container about-stack">
        <header className="about-header">
          <h1 className="editorial-h1">О проекте «Культурный Челябинск»</h1>
          <p className="editorial-lead">
            Интерактивная платформа, объединяющая культурную жизнь современного Челябинска и
            историческую память городских улиц в единой карте.
          </p>
        </header>

        <section className="about-grid" aria-label="Два временных слоя и участие горожан">
          <article className="paper-card about-card">
            <span className="about-tag">Слой 01</span>
            <h2 className="about-card-title">Сегодня · 2027</h2>
            <p className="about-card-text">
              Театры, культурные кластеры, набережная, библиотеки и актуальные события города —
              всё собрано на интерактивной карте с быстрым поиском и фильтрами по категориям.
            </p>
          </article>

          <article className="paper-card about-card">
            <span className="about-tag">Слой 02</span>
            <h2 className="about-card-title">Что было раньше</h2>
            <p className="about-card-text">
              Архивный взгляд на знакомые места Челябинска 1903–1990 годов: Народный дом, торговая
              Уфимская улица, деревянные пристани Миасса и первые городские фотоателье.
            </p>
          </article>

          <article className="paper-card about-card">
            <span className="about-tag">Сообщество</span>
            <h2 className="about-card-title">Открытая карта города</h2>
            <p className="about-card-text">
              Зарегистрированные участники могут предлагать собственные исторические и культурные
              точки прямо на карте — после модерации они становятся доступны всем читателям.
            </p>
          </article>
        </section>

        <section className="paper-card about-cta-card">
          <div>
            <h2 className="editorial-h2">Посмотрите, как менялся город</h2>
            <p className="editorial-lead">
              Откройте интерактивную карту и сравните исторический и современный слои Челябинска.
            </p>
          </div>
          <button
            type="button"
            className="paper-btn-primary"
            onClick={() => navigate('/map')}
          >
            Открыть карту
          </button>
        </section>
      </div>
    </main>
  );
}
