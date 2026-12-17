import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './client.css';

export const RoleSelectPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="client-app">
      <div className="client-auth">
        <div className="client-auth-card">
          <div className="client-auth-topbar">
            <Link to="/" className="client-link" style={{ fontSize: 13 }}>← На главную</Link>
          </div>

          <div className="client-auth-head">
            <div className="client-brand" style={{ justifyContent: 'center' }}>
              <span className="client-brand-mark">PF</span>
            </div>
            <h1>
              Prime <em className="pf-editorial-italic">Fitness</em>
            </h1>
            <p>Войдите в личный кабинет клуба или откройте админ-панель</p>
          </div>

          <div className="client-role-grid">
            <button
              type="button"
              className="client-role-card client-role-card-primary"
              onClick={() => navigate('/client/login')}
            >
              <span className="client-role-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </span>
              <strong>Войти в личный кабинет</strong>
              <span>Запись на тренировки, абонемент, семья и уведомления</span>
            </button>

            <button type="button" className="client-role-card" onClick={() => navigate('/client/register')}>
              <span className="client-role-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="8.5" cy="7" r="4" />
                  <line x1="20" y1="8" x2="20" y2="14" />
                  <line x1="23" y1="11" x2="17" y2="11" />
                </svg>
              </span>
              <strong>Зарегистрироваться как клиент</strong>
              <span>Создать профиль участника клуба</span>
            </button>
          </div>

          <div className="client-auth-note">
            Сотрудники клуба входят через{' '}
            <button type="button" className="client-link" onClick={() => navigate('/login')}>
              админ-панель
            </button>
            . Регистрация сотрудников выполняется по приглашению сети.
          </div>

          <div className="client-auth-switch">
            Хотите просто посмотреть клубы и расписание?{' '}
            <button type="button" className="client-link" onClick={() => navigate('/')}>
              Открыть гостевую версию
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RoleSelectPage;
