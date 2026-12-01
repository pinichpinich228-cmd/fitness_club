import React from 'react';
import { Link } from 'react-router-dom';
import { ClientClubs } from '../Client/ClientClubs';
import '../Client/client.css';
import './guest.css';

export const GuestClubs: React.FC = () => {
  return (
    <div className="guest-page">
      <div className="client-container">
        <div className="guest-notice">
          <span>Каталог доступен без входа. Для записи на тренировку войдите в личный кабинет.</span>
          <Link to="/client/login" className="client-link">Войти</Link>
        </div>
      </div>
      <ClientClubs />
    </div>
  );
};

export default GuestClubs;
