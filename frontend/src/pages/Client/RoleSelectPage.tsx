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
            <h1>Добро пожаловать в Prime Fitness</h1>
            <p>Выберите роль, под которой вы хотите продолжить</p>
          </div>

          <div className="client-role-grid">
            <button type="button" className="client-role-card" onClick={() => navigate('/login')}>
              <span className="client-role-icon">🛡️</span>
              <strong>Администратор</strong>
              <span>Панель управления сетью клубов: клиенты, расписание, абонементы и финансы.</span>
            </button>

            <button type="button" className="client-role-card" onClick={() => navigate('/client/register')}>
              <span className="client-role-icon">💚</span>
              <strong>Клиент</strong>
              <span>Личный кабинет: запись на тренировки, абонемент, семья и уведомления.</span>
            </button>
          </div>

          <div className="client-auth-note">
            Регистрация администраторов выполняется через приглашение сети. Если вы уже являетесь
            сотрудником, перейдите в админ-панель через кнопку «Администратор».
          </div>

          <div className="client-auth-switch">
            Уже есть клиентский аккаунт?{' '}
            <button type="button" className="client-link" onClick={() => navigate('/client/login')}>
              Войти как клиент
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RoleSelectPage;
