import React from 'react';
import { Link } from 'react-router-dom';
import '../Client/client.css';
import './guest.css';

export const GuestHome: React.FC = () => {
  return (
    <div className="client-container">
      <section className="client-hero guest-hero">
        <div className="client-hero-content">
          <span className="client-eyebrow">Prime Fitness · гостевой режим</span>
          <h1>Клубы, расписание и тренеры — посмотрите до входа</h1>
          <p>
            Изучите каталог клубов, выберите удобное занятие и познакомьтесь с тренерами.
            Войти в личный кабинет нужно только для записи и управления абонементом.
          </p>
          <div className="client-hero-actions">
            <Link to="/clubs" className="client-btn client-btn-primary">Каталог клубов</Link>
            <Link to="/schedule" className="client-btn client-btn-ghost">Расписание занятий</Link>
            <Link to="/client/login" className="client-btn client-btn-ghost">Войти в личный кабинет</Link>
          </div>
        </div>
      </section>

      <div className="client-grid client-grid-3 client-section-gap">
        <Link to="/clubs" className="client-card guest-feature">
          <span className="guest-feature-icon">🏋️</span>
          <h2 className="client-card-title">Клубы сети</h2>
          <p className="client-card-subtitle">Адреса, инфраструктура, залы и время работы</p>
        </Link>
        <Link to="/schedule" className="client-card guest-feature">
          <span className="guest-feature-icon">📅</span>
          <h2 className="client-card-title">Расписание</h2>
          <p className="client-card-subtitle">Ближайшие тренировки, тренеры и свободные места</p>
        </Link>
        <Link to="/trainers" className="client-card guest-feature">
          <span className="guest-feature-icon">👟</span>
          <h2 className="client-card-title">Тренеры</h2>
          <p className="client-card-subtitle">Профили, специализация, опыт и рейтинг</p>
        </Link>
      </div>

      <div className="client-card client-section-gap guest-cta">
        <div>
          <h2 className="client-card-title">Уже участник клуба?</h2>
          <p className="client-card-subtitle">Войдите, чтобы записаться на тренировку, заморозить абонемент и управлять семьёй.</p>
        </div>
        <Link to="/client/login" className="client-btn client-btn-primary">Войти в личный кабинет</Link>
      </div>
    </div>
  );
};

export default GuestHome;
