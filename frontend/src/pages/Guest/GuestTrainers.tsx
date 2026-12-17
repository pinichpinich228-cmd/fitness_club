import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { Club, Specialization, Trainer } from '../../types';
import { apiError, trainerFallbackAvatar } from '../Client/utils';
import '../Client/client.css';
import './guest.css';

export const GuestTrainers: React.FC = () => {
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [specializations, setSpecializations] = useState<Specialization[]>([]);
  const [clubId, setClubId] = useState('');
  const [specializationId, setSpecializationId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.get<Trainer[]>('/trainers'),
      api.get<Club[]>('/clubs'),
      api.get<Specialization[]>('/trainers/specializations'),
    ])
      .then(([trainersRes, clubsRes, specializationsRes]) => {
        if (!mounted) return;
        setTrainers(trainersRes.data.filter((trainer) => trainer.is_active === 1));
        setClubs(clubsRes.data);
        setSpecializations(specializationsRes.data);
      })
      .catch((err) => { if (mounted) setError(apiError(err, 'Не удалось загрузить тренеров.')); });
    return () => { mounted = false; };
  }, []);

  const filtered = useMemo(() => trainers.filter((trainer) => {
    if (clubId && trainer.home_club_id !== Number(clubId)) return false;
    if (specializationId && !trainer.specializations.some((item) => item.id === Number(specializationId))) return false;
    return true;
  }), [trainers, clubId, specializationId]);

  return (
    <div className="client-container">
      <div className="guest-notice">
        <span>Профили тренеров доступны без входа. Для записи войдите в личный кабинет.</span>
        <Link to="/client/login" className="client-btn client-btn-primary client-btn-small">Войти</Link>
      </div>

      <div className="client-page-head">
        <div>
          <span className="client-eyebrow">Наставники сети</span>
          <h1>
            Команда <em className="pf-editorial-italic">тренеров</em>
          </h1>
          <p>Откройте профиль, чтобы посмотреть специализацию, опыт и направление работы</p>
        </div>
        <span className="client-chip client-chip-sky">Тренеров: {filtered.length}</span>
      </div>

      {error && <div className="client-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="client-card client-card-flat">
        <div className="client-inline-form">
          <div className="client-field">
            <label className="client-label" htmlFor="guest-trainer-club">Клуб</label>
            <select id="guest-trainer-club" className="client-select" value={clubId} onChange={(event) => setClubId(event.target.value)}>
              <option value="">Все клубы</option>
              {clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}
            </select>
          </div>
          <div className="client-field">
            <label className="client-label" htmlFor="guest-trainer-spec">Направление</label>
            <select id="guest-trainer-spec" className="client-select" value={specializationId} onChange={(event) => setSpecializationId(event.target.value)}>
              <option value="">Все направления</option>
              {specializations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>
          <button type="button" className="client-btn client-btn-outline" onClick={() => { setClubId(''); setSpecializationId(''); }}>
            Сбросить
          </button>
        </div>
      </div>

      <div className="client-grid client-grid-2 client-section-gap">
        {filtered.length === 0 ? (
          <div className="client-empty">Тренеры по выбранным фильтрам не найдены.</div>
        ) : filtered.map((trainer) => (
          <Link className="client-card guest-trainer-card" to={`/trainers/${trainer.user_id}`} key={trainer.user_id}>
            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
              <img
                className="client-trainer-avatar"
                style={{ width: 64, height: 64 }}
                src={trainer.avatar_url || trainerFallbackAvatar(trainer.full_name)}
                alt={trainer.full_name}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = trainerFallbackAvatar(trainer.full_name);
                }}
              />
              <div style={{ flex: 1 }}>
                <h2 className="client-card-title" style={{ marginBottom: 4 }}>{trainer.full_name}</h2>
                <div className="client-card-subtitle">{trainer.title} · {trainer.home_club_name || 'Клуб не указан'}</div>
                <div className="client-badge-row" style={{ marginTop: 10 }}>
                  <span className="client-chip client-chip-warning">★ {trainer.rating}</span>
                  <span className="client-chip client-chip-sky">Опыт {trainer.experience_years} лет</span>
                </div>
              </div>
            </div>
            <span className="client-link guest-profile-link">Открыть профиль →</span>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default GuestTrainers;
