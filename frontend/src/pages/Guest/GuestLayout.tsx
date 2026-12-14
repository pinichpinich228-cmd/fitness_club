import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import '../Client/client.css';
import './guest.css';

export const GuestLayout: React.FC = () => {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="guest-app">
      <header className="guest-header">
        <Link to="/" className="client-brand">
          <span className="client-brand-mark">PF</span>
          <span className="client-brand-text">
            <strong>Prime Fitness</strong>
            <span>Клубы · расписание · тренеры</span>
          </span>
        </Link>

        <button
          type="button"
          className={`client-menu-toggle${menuOpen ? ' open' : ''}`}
          aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
          aria-expanded={menuOpen}
          aria-controls="guest-nav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="client-menu-line" />
          <span className="client-menu-line" />
          <span className="client-menu-line" />
          <span className="client-menu-label">Меню</span>
          <span className="client-menu-chevron" aria-hidden="true" />
        </button>

        <nav id="guest-nav" className={`guest-nav${menuOpen ? ' open' : ''}`}>
          <NavLink to="/" end onClick={() => setMenuOpen(false)}>Главная</NavLink>
          <NavLink to="/clubs" onClick={() => setMenuOpen(false)}>Клубы</NavLink>
          <NavLink to="/schedule" onClick={() => setMenuOpen(false)}>Расписание</NavLink>
          <NavLink to="/trainers" onClick={() => setMenuOpen(false)}>Тренеры</NavLink>
        </nav>

        <div className="guest-actions">
          {user ? (
            <Link to={user.role_code === 'CLIENT' ? '/client' : '/admin'} className="client-btn client-btn-primary client-btn-small">
              В кабинет
            </Link>
          ) : (
            <>
              <Link to="/client/login" className="client-btn client-btn-primary client-btn-small">
                Войти в личный кабинет
              </Link>
              <Link to="/login" className="client-btn client-btn-outline client-btn-small">
                Сотрудникам
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="guest-main">
        <Outlet />
      </main>

      <footer className="guest-footer">
        Prime Fitness — сеть премиальных фитнес-клубов. Просмотр каталога доступен без регистрации.
      </footer>
    </div>
  );
};

export default GuestLayout;
