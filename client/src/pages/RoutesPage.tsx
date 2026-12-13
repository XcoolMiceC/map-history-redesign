export function RoutesPage() {
  return (
    <div className="page-view" style={{ display: 'block' }}>
      <div className="page-container">
        <div className="page-header">
          <h1 className="page-title">Культурные маршруты</h1>
          <p className="page-subtitle">Подборки мест и событий для твоего идеального дня в городе</p>
        </div>

        <div className="route-categories-grid">
          <div className="route-category-card">
            <div className="route-category-icon">👨‍👩‍👧‍👦</div>
            <h3 className="route-category-title">Семьям с детьми</h3>
            <p className="route-category-desc">Интерактивные мероприятия, творческие мастерские, музеи с практическими занятиями и семейные культурные события.</p>
          </div>

          <div className="route-category-card">
            <div className="route-category-icon">💑</div>
            <h3 className="route-category-title">Для двоих</h3>
            <p className="route-category-desc">Театр, выставки, концерты и культурные прогулки для романтичного времяпрепровождения.</p>
          </div>

          <div className="route-category-card">
            <div className="route-category-icon">👴👵</div>
            <h3 className="route-category-title">Для старшего поколения</h3>
            <p className="route-category-desc">Музеи, экскурсии с гидом, концерты и доступные культурные мероприятия.</p>
          </div>

          <div className="route-category-card">
            <div className="route-category-icon">🚶</div>
            <h3 className="route-category-title">Для себя</h3>
            <p className="route-category-desc">Интересные городские локации, выставки, самостоятельное культурное исследование и новые впечатления.</p>
          </div>
        </div>

        <div className="route-preview-section">
          <div className="section-label">ПРИМЕР МАРШРУТА</div>
          <div className="route-preview-card">
            <div className="route-preview-info">
              <h2 className="route-preview-title">Романтика городских огней</h2>
              <span className="route-audience-badge">Для двоих</span>

              <div className="route-meta-row">
                <div className="route-meta-item">
                  <span className="meta-label">Продолжительность</span>
                  <span className="meta-value">2–3 ч</span>
                </div>
                <div className="route-meta-item">
                  <span className="meta-label">Остановок</span>
                  <span className="meta-value">5 площадок</span>
                </div>
                <div className="route-meta-item">
                  <span className="meta-label">Бюджет</span>
                  <span className="meta-value">≈ 500 ₽</span>
                </div>
              </div>

              <p className="route-preview-desc">Прогулка по самым атмосферным местам Челябинска: от Кировки до театра. Проведите вечер в культурном центре города, посетите выставку и завершите его в камерном театре.</p>

              <button className="card-action">Открыть маршрут на карте →</button>
            </div>

            <div className="route-stops-preview">
              <div className="route-stop">
                <span className="route-stop-num">1</span>
                <div>
                  <div className="route-stop-title">Кировка</div>
                  <div className="route-stop-sub">Начало прогулки с главной пешеходной улицы</div>
                </div>
              </div>
              <div className="route-stop">
                <span className="route-stop-num">2</span>
                <div>
                  <div className="route-stop-title">Площадь Революции</div>
                  <div className="route-stop-sub">Исторический центр с памятниками архитектуры</div>
                </div>
              </div>
              <div className="route-stop">
                <span className="route-stop-num">3</span>
                <div>
                  <div className="route-stop-title">Набережная</div>
                  <div className="route-stop-sub">Прогулка вдоль реки на закате</div>
                </div>
              </div>
              <div className="route-stop">
                <span className="route-stop-num">4</span>
                <div>
                  <div className="route-stop-title">Парк Гагарина</div>
                  <div className="route-stop-sub">Вечерние огни и атмосфера</div>
                </div>
              </div>
              <div className="route-stop">
                <span className="route-stop-num">5</span>
                <div>
                  <div className="route-stop-title">Театр драмы</div>
                  <div className="route-stop-sub">Завершение вечера спектаклем</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
