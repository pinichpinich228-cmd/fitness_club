import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { Club, Specialization, Trainer } from '../../types';
import { apiError, trainerFallbackAvatar } from './utils';
import './client.css';

export const ClientTrainers: React.FC = () => {
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [specializations, setSpecializations] = useState<Specialization[]>([]);
  const [clubId, setClubId] = useState('');
  const [specializationId, setSpecializationId] = useState('');
  const [requested, setRequested] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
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
        setTrainers(trainersRes.data.filter((item) => item.is_active === 1));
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
      <div className="client-page-head">
        <div>
          <span className="client-eyebrow">Наставники клуба</span>
          <h1>
            Команда <em className="pf-editorial-italic">тренеров</em>
          </h1>
          <p>Специализация, опыт и запись на персональную тренировку по заявке</p>
        </div>
        <span className="client-chip client-chip-sky">Тренеров: {filtered.length}</span>
      </div>

      {error && <div className="client-error" style={{ marginBottom: 16 }}>{error}</div>}
      {message && <div className="client-success" style={{ marginBottom: 16 }}>{message}</div>}

      <div className="client-card client-card-flat">
        <div className="client-inline-form">
          <div className="client-field">
            <label className="client-label" htmlFor="trainer-club">Клуб</label>
            <select id="trainer-club" className="client-select" value={clubId} onChange={(e) => setClubId(e.target.value)}>
              <option value="">Все клубы</option>
              {clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}
            </select>
          </div>
          <div className="client-field">
            <label className="client-label" htmlFor="trainer-spec">Направление</label>
            <select id="trainer-spec" className="client-select" value={specializationId} onChange={(e) => setSpecializationId(e.target.value)}>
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
          <div className="client-card" key={trainer.user_id}>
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
                  {trainer.is_personal === 1 && <span className="client-chip client-chip-muted">Персональные</span>}
                  {trainer.is_group === 1 && <span className="client-chip client-chip-muted">Групповые</span>}
                </div>
              </div>
            </div>

            {trainer.bio && <p className="client-card-subtitle" style={{ marginTop: 16, lineHeight: 1.6 }}>{trainer.bio}</p>}

            <div className="client-badge-row" style={{ marginTop: 12 }}>
              {trainer.specializations.map((item) => (
                <span className="client-chip client-chip-success" key={item.id}>{item.name}</span>
              ))}
            </div>

            <div style={{ marginTop: 18 }}>
              {requested === trainer.user_id ? (
                <span className="client-chip client-chip-success">Заявка отправлена — тренер свяжется с вами</span>
              ) : (
                <button
                  type="button"
                  className="client-btn client-btn-outline"
                  onClick={() => {
                    setRequested(trainer.user_id);
                    setMessage(`Заявка на персональную тренировку отправлена: ${trainer.full_name}.`);
                  }}
                >
                  Записаться на персональную
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ClientTrainers;