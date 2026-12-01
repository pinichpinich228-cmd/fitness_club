import React from 'react';
import { useNavigate } from 'react-router-dom';
import './client.css';

export const RoleSelectPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="client-app">
      <div className="client-auth">
        <div className="client-auth-card">
          <div className="client-auth-head">
            <div className="client-brand" style={{ justifyContent: 'center' }}>
              <span className="client-brand-mark">PF</span>
            </div>
            <h1>Prime Fitness</h1>
            <p>Войдите в личный кабинет клуба или откройте админ-панель</p>
          </div>

          <div className="client-role-grid">
            <button
              type="button"
              className="client-role-card client-role-card-primary"
              onClick={() => navigate('/client/login')}
            >
              <span className="client-role-icon">💚</span>
              <strong>Войти в личный кабинет</strong>
              <span>Запись на тренировки, абонемент, семья и уведомления</span>
            </button>

            <button type="button" className="client-role-card" onClick={() => navigate('/client/register')}>
              <span className="client-role-icon">📝</span>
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
