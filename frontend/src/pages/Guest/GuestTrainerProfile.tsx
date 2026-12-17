import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { Trainer } from '../../types';
import { apiError, trainerFallbackAvatar } from '../Client/utils';
import '../Client/client.css';
import './guest.css';

export const GuestTrainerProfile: React.FC = () => {
  const { id } = useParams();
  const [trainer, setTrainer] = useState<Trainer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api.get<Trainer[]>('/trainers')
      .then((response) => {
        if (!mounted) return;
        setTrainer(response.data.find((item) => item.user_id === Number(id)) || null);
      })
      .catch((err) => { if (mounted) setError(apiError(err, 'Не удалось загрузить профиль тренера.')); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [id]);

  if (loading) return <div className="client-container client-loading">Загружаем профиль…</div>;

  if (!trainer) {
    return (
      <div className="client-container">
        <div className="client-empty">Тренер не найден. <Link to="/trainers" className="client-link">Вернуться к списку</Link></div>
      </div>
    );
  }

  return (
    <div className="client-container">
      <div className="guest-notice">
        <span>Профиль тренера доступен без входа.</span>
        <Link to="/client/login" className="client-btn client-btn-primary client-btn-small">Войти, чтобы записаться</Link>
      </div>

      <div className="client-card">
        <div className="guest-profile-head">
          <img
            className="client-trainer-avatar"
            style={{ width: 96, height: 96 }}
            src={trainer.avatar_url || trainerFallbackAvatar(trainer.full_name)}
            alt={trainer.full_name}
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = trainerFallbackAvatar(trainer.full_name);
            }}
          />
          <div>
            <span className="client-eyebrow">Профиль тренера</span>
            <h1>{trainer.full_name}</h1>
            <p className="client-card-subtitle">{trainer.title} · {trainer.home_club_name || 'Клуб не указан'}</p>
          </div>
        </div>

        <div className="client-badge-row" style={{ marginTop: 18 }}>
          <span className="client-chip client-chip-warning">★ {trainer.rating}</span>
          <span className="client-chip client-chip-sky">Опыт {trainer.experience_years} лет</span>
          {trainer.is_personal === 1 && <span className="client-chip client-chip-success">Персональные тренировки</span>}
          {trainer.is_group === 1 && <span className="client-chip client-chip-success">Групповые тренировки</span>}
        </div>

        {trainer.bio && <p style={{ marginTop: 20, lineHeight: 1.7, color: '#394f63' }}>{trainer.bio}</p>}

        <div style={{ marginTop: 20 }}>
          <h2 className="client-card-title">Специализация</h2>
          <div className="client-badge-row" style={{ marginTop: 12 }}>
            {trainer.specializations.length === 0 ? (
              <span className="client-card-subtitle">Не указана</span>
            ) : trainer.specializations.map((item) => (
              <span className="client-chip client-chip-success" key={item.id}>{item.name}</span>
            ))}
          </div>
        </div>

        <div className="guest-profile-actions">
          <Link to="/schedule" className="client-btn client-btn-outline">Посмотреть расписание</Link>
          <Link to="/client/login" className="client-btn client-btn-primary">Войти в личный кабинет</Link>
        </div>
      </div>

      {error && <div className="client-error" style={{ marginTop: 16 }}>{error}</div>}
    </div>
  );
};

export default GuestTrainerProfile;
