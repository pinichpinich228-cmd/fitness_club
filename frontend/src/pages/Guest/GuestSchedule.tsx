import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { Club, Trainer, WorkoutSession } from '../../types';
import { apiError, formatDate, formatTime } from '../Client/utils';
import '../Client/client.css';
import './guest.css';

export const GuestSchedule: React.FC = () => {
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [clubId, setClubId] = useState('');
  const [date, setDate] = useState('');
  const [trainerId, setTrainerId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.get<Club[]>('/clubs'),
      api.get<Trainer[]>('/trainers'),
    ])
      .then(([clubsRes, trainersRes]) => {
        if (!mounted) return;
        setClubs(clubsRes.data);
        setTrainers(trainersRes.data.filter((trainer) => trainer.is_active === 1));
      })
      .catch((err) => { if (mounted) setError(apiError(err, 'Не удалось загрузить справочники.')); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (clubId) params.set('club_id', clubId);
    if (date) params.set('date', date);
    if (trainerId) params.set('trainer_id', trainerId);

    api.get<WorkoutSession[]>(`/schedule/sessions?${params.toString()}`)
      .then((response) => { if (mounted) setSessions(response.data); })
      .catch((err) => { if (mounted) setError(apiError(err, 'Не удалось загрузить расписание.')); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [clubId, date, trainerId]);

  const visibleSessions = useMemo(
    () => sessions.filter((session) => session.status === 'SCHEDULED'),
    [sessions],
  );

  return (
    <div className="client-container">
      <div className="guest-notice">
        <span>Расписание доступно без входа. Запись на занятие — после входа в личный кабинет.</span>
        <Link to="/client/login" className="client-btn client-btn-primary client-btn-small">Войти</Link>
      </div>

      <div className="client-page-head">
        <div>
          <span className="client-eyebrow">Каталог тренировок</span>
          <h1>
            Расписание <em className="pf-editorial-italic">занятий</em>
          </h1>
          <p>Выберите клуб, дату и тренера, чтобы посмотреть предстоящие тренировки</p>
        </div>
        <span className="client-chip client-chip-sky">Найдено: {visibleSessions.length}</span>
      </div>

      {error && <div className="client-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="client-card client-card-flat">
        <div className="client-inline-form">
          <div className="client-field">
            <label className="client-label" htmlFor="guest-club">Клуб</label>
            <select id="guest-club" className="client-select" value={clubId} onChange={(event) => setClubId(event.target.value)}>
              <option value="">Все клубы</option>
              {clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}
            </select>
          </div>
          <div className="client-field">
            <label className="client-label" htmlFor="guest-date">Дата</label>
            <input id="guest-date" type="date" className="client-input" value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
          <div className="client-field">
            <label className="client-label" htmlFor="guest-trainer">Тренер</label>
            <select id="guest-trainer" className="client-select" value={trainerId} onChange={(event) => setTrainerId(event.target.value)}>
              <option value="">Все тренеры</option>
              {trainers.map((trainer) => <option key={trainer.user_id} value={trainer.user_id}>{trainer.full_name}</option>)}
            </select>
          </div>
          <button type="button" className="client-btn client-btn-outline" onClick={() => { setClubId(''); setDate(''); setTrainerId(''); }}>
            Сбросить
          </button>
        </div>
      </div>

      <div className="client-grid client-grid-2 client-section-gap">
        {loading ? (
          <div className="client-loading">Загружаем расписание…</div>
        ) : visibleSessions.length === 0 ? (
          <div className="client-empty">По выбранным фильтрам занятий пока нет.</div>
        ) : visibleSessions.map((session) => (
          <div className="client-card" key={session.id}>
            <div className="client-card-head">
              <div>
                <h2 className="client-card-title">{session.workout_name || 'Тренировка'}</h2>
                <p className="client-card-subtitle">
                  {formatDate(session.start_time)} · {formatTime(session.start_time)} — {formatTime(session.end_time)}
                </p>
              </div>
              {session.is_child && <span className="client-chip client-chip-sky">Детская</span>}
            </div>
            <div className="client-list-meta" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span>{session.club_name || 'Клуб не указан'}</span>
              <span>{session.room_name || 'Зал не указан'}</span>
              <span>Тренер: {session.trainer_name || 'не указан'}</span>
              <span>Свободно: {session.available_spots} из {session.capacity}</span>
            </div>
            <div style={{ marginTop: 16 }}>
              <Link to="/client/login" className="client-btn client-btn-outline client-btn-small">
                Войти, чтобы записаться
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default GuestSchedule;
