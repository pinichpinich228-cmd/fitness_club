import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { initials } from './utils';
import './client.css';

const NAV_ITEMS = [
  { to: '/client', label: 'Главная', end: true },
  { to: '/client/schedule', label: 'Расписание' },
  { to: '/client/bookings', label: 'Мои тренировки' },
  { to: '/client/membership', label: 'Абонемент' },
  { to: '/client/clubs', label: 'Клубы' },
  { to: '/client/trainers', label: 'Тренеры' },
  { to: '/client/family', label: 'Моя семья' },
  { to: '/client/notifications', label: 'Уведомления' },
  { to: '/client/profile', label: 'Профиль' },
];

export const ClientLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="client-app">
      <div className="client-shell">
        <header className="client-header">
          <NavLink to="/client" className="client-brand">
            <span className="client-brand-mark">PF</span>
            <span className="client-brand-text">
              <strong>Prime Fitness</strong>
              <span>Клиентский портал</span>
            </span>
          </NavLink>

          <button
            type="button"
            className={`client-menu-toggle${menuOpen ? ' open' : ''}`}
            aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={menuOpen}
            aria-controls="client-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="client-menu-line" />
            <span className="client-menu-line" />
            <span className="client-menu-line" />
            <span className="client-menu-label">Меню</span>
            <span className="client-menu-chevron" aria-hidden="true" />
          </button>

          <nav
            id="client-nav"
            className={`client-nav${menuOpen ? ' open' : ''}`}
            aria-label="Клиентская навигация"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `client-nav-link${isActive ? ' active' : ''}`}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="client-user">
            <div className="client-avatar">
              {user ? initials(user.first_name, user.last_name) : 'PF'}
            </div>
            <div>
              <div className="client-user-name">
                {user ? `${user.first_name} ${user.last_name}` : 'Клиент'}
              </div>
              <div className="client-user-role">Участник клуба</div>
            </div>
            <button type="button" className="client-btn client-btn-outline client-btn-small" onClick={handleLogout}>
              Выйти
            </button>
          </div>
        </header>

        <main className="client-main">
          <Outlet />
        </main>

        <footer className="client-footer">
          Prime Fitness — личный кабинет участника сети клубов.
        </footer>
      </div>
    </div>
  );
};

export default ClientLayout;