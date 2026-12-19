import { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { prefetchMapPage } from '@/lib/prefetch';
import { ScrollWaveHero } from '../components/ScrollWaveHero';

export const HomePage = memo(function HomePage() {
  const navigate = useNavigate();

  return (
    <main id="main-content" className="home-main">
      <ScrollWaveHero
        onOpenMap={() => navigate('/map')}
        onOpenMapHover={prefetchMapPage}
      />

      {/* Quiet landing band below the scroll transition — bottom tabs will be added in the next step */}
      <section className="home-next-band" aria-label="Продолжение раздела">
        <div className="editorial-container">
          <div className="paper-card home-next-card">
            <div className="home-next-copy">
              <h2 className="editorial-h2">Исследуйте город на интерактивной карте</h2>
              <p className="editorial-lead">
                Переключайтесь между слоями «Сегодня · 2027» и «Что было раньше», открывайте
                архивные снимки и отмечайте значимые места Челябинска.
              </p>
            </div>
            <div className="home-next-actions">
              <button
                type="button"
                className="paper-btn-primary"
                onMouseEnter={prefetchMapPage}
                onFocus={prefetchMapPage}
                onClick={() => navigate('/map')}
              >
                Перейти к карте
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
});
