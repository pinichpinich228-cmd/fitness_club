import React from 'react';
import { Link } from 'react-router-dom';
import '../Client/client.css';
import './guest.css';

export const GuestHome: React.FC = () => {
  return (
    <div className="client-container guest-home-stack">
      <section className="guest-hero-editorial">
        <img
          className="guest-hero-bg"
          src="/images/hero-wellness.jpg"
          alt="Фитнес и баланс в клубах Prime Fitness"
        />
        <div className="guest-hero-scrim" aria-hidden="true" />
        <div className="guest-hero-inner">
          <span className="client-eyebrow">Больше энергии · гармония и форма</span>
          <h1>
            Фитнес в ритме
            <br />
            вашей <em className="pf-editorial-italic">жизни</em>
          </h1>
          <p>
            Персональные программы, панорамные бассейны, SPA-комплексы и удобная онлайн-запись —
            всё для вашего темпа в единой сети Prime Fitness.
          </p>
          <div className="client-hero-actions">
            <Link to="/clubs" className="client-btn client-btn-primary">Выбрать клуб</Link>
            <Link to="/schedule" className="client-btn client-btn-ghost">Расписание занятий</Link>
            <Link to="/client/login" className="client-btn client-btn-ghost">Личный кабинет</Link>
          </div>
        </div>
      </section>

      <section className="guest-why-section">
        <div className="guest-why-grid">
          <div className="guest-why-copy">
            <div>
              <span className="client-eyebrow">Почему Prime Fitness</span>
              <h2 className="guest-editorial-h2">
                Осознанный фитнес <em className="pf-editorial-italic">на каждый день</em>
              </h2>
              <p className="guest-editorial-lead">
                Мы объединили просторные залы, водные зоны и спокойный цифровой сервис, чтобы вы
                чувствовали прилив сил без лишней суеты.
              </p>
            </div>

            <div className="guest-pillars">
              <div className="guest-pillar">
                <strong>Персональный план и ритм</strong>
                <span>Тренировки под ваши цели, график и уровень подготовки</span>
              </div>
              <div className="guest-pillar">
                <strong>Экспертная команда</strong>
                <span>Мастера спорта, инструкторы йоги, плавания и детских секций</span>
              </div>
              <div className="guest-pillar">
                <strong>Гибкий онлайн-кабинет</strong>
                <span>Запись в два клика, заморозка карты и управление семьёй</span>
              </div>
            </div>
          </div>

          <Link to="/clubs" className="guest-why-photo-card">
            <img src="/images/editorial-yoga.jpg" alt="Практика йоги на террасе" />
            <div className="guest-why-photo-scrim" aria-hidden="true" />
            <div className="guest-why-photo-title">
              Здоровые привычки вместо быстрых решений
            </div>
            <div className="guest-why-photo-cta">
              <span className="client-btn client-btn-primary client-btn-small">Изучить клубы</span>
            </div>
          </Link>

          <div className="guest-why-side">
            <div className="guest-why-note">
              <h3>
                Маленькие шаги.
                <br />
                Большие перемены.
              </h3>
              <p>
                Не нужно стремиться к рекордам в первый день — важно просто приходить в любимый зал
                и чувствовать себя лучше с каждой неделей.
              </p>
            </div>
            <div className="guest-why-detail">
              <img src="/images/editorial-detail.jpg" alt="Водная зона и спокойствие SPA" />
            </div>
          </div>
        </div>
      </section>

      <section className="guest-programs-band">
        <div className="guest-programs-grid">
          <div>
            <span className="client-eyebrow">Направления и сервисы</span>
            <h2 className="guest-editorial-h2">
              Выберите свой путь к лучшему <em className="pf-editorial-italic">самочувствию</em>
            </h2>
            <p className="guest-editorial-lead" style={{ marginBottom: 22 }}>
              От силовых классов и растяжки до плавания и персональной работы с наставником —
              изучите всё без регистрации.
            </p>
            <Link to="/schedule" className="client-btn client-btn-primary client-btn-small">
              Открыть расписание
            </Link>
          </div>

          <div className="guest-program-cards">
            <Link to="/clubs" className="guest-program-card">
              <img src="/images/program-clubs.jpg" alt="Клубы и бассейны" />
              <div className="guest-program-scrim" aria-hidden="true" />
              <div className="guest-program-text">
                <strong>Клубы и аква-зоны</strong>
                <span>Адреса, залы, бассейны 25 м и SPA-комплексы</span>
              </div>
            </Link>

            <Link to="/schedule" className="guest-program-card">
              <img src="/images/program-schedule.jpg" alt="Групповые программы и растяжка на террасе" />
              <div className="guest-program-scrim" aria-hidden="true" />
              <div className="guest-program-text">
                <strong>Йога и расписание</strong>
                <span>Ближайшие групповые занятия и свободные места</span>
              </div>
            </Link>

            <Link to="/trainers" className="guest-program-card">
              <img src="/images/program-trainers.jpg" alt="Персональный тренер и участница клуба на занятии" />
              <div className="guest-program-scrim" aria-hidden="true" />
              <div className="guest-program-text">
                <strong>Команда тренеров</strong>
                <span>Профили, опыт, специализация и рейтинг</span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      <section className="guest-results-section">
        <div className="guest-results-grid">
          <div className="guest-results-photo">
            <img src="/images/results-runner.jpg" alt="Участник клуба на пробежке" />
            <span className="guest-results-tag pf-editorial-italic">Реальные люди. Реальный ритм.</span>
          </div>

          <div>
            <span className="client-eyebrow">Результаты участников</span>
            <h2 className="guest-editorial-h2">
              Больше энергии.
              <br />
              <em className="pf-editorial-italic">Ясный ум.</em>
              <br />
              Устойчивый баланс.
            </h2>
            <p className="guest-editorial-lead">
              Резиденты наших клубов отмечают стабильный тонус, спокойствие и удовольствие от
              регулярных тренировок.
            </p>

            <div className="guest-metrics-row">
              <div>
                <div className="guest-metric-val">94%</div>
                <div className="guest-metric-label">чувствуют больше энергии днём</div>
              </div>
              <div>
                <div className="guest-metric-val">89%</div>
                <div className="guest-metric-label">отмечают лучший сон и тонус</div>
              </div>
              <div>
                <div className="guest-metric-val">84%</div>
                <div className="guest-metric-label">тренируются без пропусков</div>
              </div>
            </div>
          </div>

          <div className="guest-quote-card">
            <blockquote>
              «Чувствую себя сильнее, спокойнее и наконец-то занимаюсь с удовольствием. В личном
              кабинете всё под рукой: от расписания и заморозки карты до детских секций.»
            </blockquote>
            <div className="guest-quote-author">
              <strong>Анна Сидорова</strong>
              <span>Участница клуба Prime Fitness</span>
            </div>
          </div>
        </div>
      </section>

      <section className="guest-bottom-cta">
        <img src="/images/cta-horizon.jpg" alt="Терраса и коврик для йоги у моря" />
        <div className="guest-bottom-scrim" aria-hidden="true" />
        <div className="guest-bottom-inner">
          <span className="client-eyebrow">Ваше здоровье главное</span>
          <h2 className="guest-editorial-h2">
            Готовы почувствовать <em className="pf-editorial-italic">лёгкость</em> и силу?
          </h2>
          <p className="guest-editorial-lead" style={{ marginBottom: 24 }}>
            Войдите в личный кабинет или создайте профиль, чтобы записываться на тренировки и
            управлять абонементом.
          </p>
          <div className="client-hero-actions" style={{ marginTop: 0 }}>
            <Link to="/client/login" className="client-btn client-btn-primary">Начать сейчас</Link>
            <Link to="/client/register" className="client-btn client-btn-ghost">Регистрация</Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default GuestHome;
