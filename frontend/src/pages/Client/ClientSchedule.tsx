import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { Club, Trainer, WorkoutSession } from '../../types';
import { ClientBooking, ClientWaitlistEntry } from './types';
import { apiError, formatDate, formatMoney, formatTime, statusLabel, statusTone } from './utils';
import './client.css';

const isPastSession = (startTime?: string | null): boolean => {
  if (!startTime) return false;
  const normalized = startTime.replace(' ', 'T').slice(0, 19);
  const value = new Date(normalized).getTime();
  return !Number.isNaN(value) && value <= Date.now();
};

export const ClientSchedule: React.FC = () => {
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [bookings, setBookings] = useState<ClientBooking[]>([]);
  const [waitlist, setWaitlist] = useState<ClientWaitlistEntry[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [clubId, setClubId] = useState('');
  const [date, setDate] = useState('');
  const [trainerId, setTrainerId] = useState('');
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = async () => {
    const params = new URLSearchParams();
    if (clubId) params.set('club_id', clubId);
    if (date) params.set('date', date);
    if (trainerId) params.set('trainer_id', trainerId);
    const response = await api.get<WorkoutSession[]>(`/schedule/sessions?${params.toString()}`);
    setSessions(response.data);
  };

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [clubsRes, trainersRes, bookingsRes, waitlistRes] = await Promise.all([
        api.get<Club[]>('/clubs'),
        api.get<Trainer[]>('/trainers'),
        api.get<ClientBooking[]>('/client-portal/bookings'),
        api.get<ClientWaitlistEntry[]>('/client-portal/waitlist'),
      ]);
      setClubs(clubsRes.data);
      setTrainers(trainersRes.data.filter((item) => item.is_active === 1));
      setBookings(bookingsRes.data);
      setWaitlist(waitlistRes.data);
      await loadSessions();
    } catch (err) {
      setError(apiError(err, 'Не удалось загрузить расписание.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading) {
      loadSessions().catch((err) => setError(apiError(err, 'Не удалось обновить расписание.')));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubId, date, trainerId]);

  const confirmedBySession = useMemo(() => {
    const map = new Map<number, ClientBooking>();
    bookings.filter((item) => item.status === 'CONFIRMED').forEach((item) => map.set(item.session_id, item));
    return map;
  }, [bookings]);

  const waitlistBySession = useMemo(() => {
    const map = new Map<number, ClientWaitlistEntry>();
    waitlist.forEach((item) => map.set(item.session_id, item));
    return map;
  }, [waitlist]);

  const handleBook = async (sessionId: number) => {
    setActingId(sessionId);
    setError(null);
    setMessage(null);
    try {
      const response = await api.post<{ type: string; message: string }>(
        `/schedule/sessions/${sessionId}/book`,
        { session_id: sessionId },
      );
      setMessage(response.data.message);
      const [bookingsRes, waitlistRes] = await Promise.all([
        api.get<ClientBooking[]>('/client-portal/bookings'),
        api.get<ClientWaitlistEntry[]>('/client-portal/waitlist'),
      ]);
      setBookings(bookingsRes.data);
      setWaitlist(waitlistRes.data);
      await loadSessions();
    } catch (err) {
      setError(apiError(err, 'Не удалось записаться на тренировку.'));
    } finally {
      setActingId(null);
    }
  };

  const handleCancel = async (bookingId: number) => {
    setActingId(bookingId);
    setError(null);
    setMessage(null);
    try {
      const response = await api.post<{ message: string }>(
        `/client-portal/bookings/${bookingId}/cancel?reason=${encodeURIComponent('Отменено клиентом через личный кабинет')}`,
      );
      setMessage(response.data.message || 'Запись отменена');
      const [bookingsRes, sessionsRes] = await Promise.all([
        api.get<ClientBooking[]>('/client-portal/bookings'),
        loadSessions(),
      ]);
      setBookings(bookingsRes.data);
    } catch (err) {
      setError(apiError(err, 'Не удалось отменить запись.'));
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="client-container">
      <div className="client-page-head">
        <div>
          <h1>Расписание занятий</h1>
          <p>Выберите клуб, дату и тренера — и запишитесь на подходящую тренировку</p>
        </div>
      </div>

      {error && <div className="client-error" style={{ marginBottom: 16 }}>{error}</div>}
      {message && <div className="client-success" style={{ marginBottom: 16 }}>{message}</div>}

      <div className="client-card client-card-flat">
        <div className="client-inline-form">
          <div className="client-field">
            <label className="client-label" htmlFor="club-filter">Клуб</label>
            <select id="club-filter" className="client-select" value={clubId} onChange={(e) => setClubId(e.target.value)}>
              <option value="">Все клубы</option>
              {clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}
            </select>
          </div>
          <div className="client-field">
            <label className="client-label" htmlFor="date-filter">Дата</label>
            <input id="date-filter" type="date" className="client-input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="client-field">
            <label className="client-label" htmlFor="trainer-filter">Тренер</label>
            <select id="trainer-filter" className="client-select" value={trainerId} onChange={(e) => setTrainerId(e.target.value)}>
              <option value="">Все тренеры</option>
              {trainers.map((trainer) => (
                <option key={trainer.user_id} value={trainer.user_id}>{trainer.full_name}</option>
              ))}
            </select>
          </div>
          <button type="button" className="client-btn client-btn-outline" onClick={() => { setClubId(''); setDate(''); setTrainerId(''); }}>
            Сбросить
          </button>
        </div>
      </div>

      <div className="client-section-gap">
        {loading ? (
          <div className="client-card client-loading">Загружаем расписание…</div>
        ) : sessions.length === 0 ? (
          <div className="client-empty">На выбранную дату занятий нет. Попробуйте изменить фильтры.</div>
        ) : (
          <div className="client-grid client-grid-2">
            {sessions.map((session) => {
              const booking = confirmedBySession.get(session.id);
              const waiting = waitlistBySession.get(session.id);
              const isPast = isPastSession(session.start_time);
              const isActing = actingId === session.id || actingId === booking?.id;
              return (
                <div className="client-card" key={session.id}>
                  <div className="client-card-head">
                    <div>
                      <h3 className="client-card-title">{session.workout_name || 'Групповое занятие'}</h3>
                      <p className="client-card-subtitle">
                        {formatDate(session.start_time)} · {formatTime(session.start_time)} — {formatTime(session.end_time)}
                      </p>
                    </div>
                    <div className="client-badge-row">
                      <span className={`client-chip client-chip-${statusTone(session.status)}`}>
                        {statusLabel(session.status)}
                      </span>
                      {isPast && <span className="client-chip client-chip-danger">Время прошло</span>}
                    </div>
                  </div>

                  <div className="client-list-meta" style={{ marginBottom: 16 }}>
                    <span>{session.club_name || 'Клуб'}</span>
                    <span>{session.room_name || 'Зал'}</span>
                    <span>Тренер: {session.trainer_name || 'не назначен'}</span>
                    <span>Свободно мест: {session.available_spots}</span>
                  </div>

                  <div className="client-badge-row" style={{ marginBottom: 16 }}>
                    <span className="client-chip client-chip-muted">Вместимость {session.capacity}</span>
                    {session.waitlist_count > 0 && (
                      <span className="client-chip client-chip-warning">В очереди {session.waitlist_count}</span>
                    )}
                    {waiting && (
                      <span className="client-chip client-chip-warning">Вы в очереди №{waiting.queue_position}</span>
                    )}
                  </div>

                  {booking ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span className="client-chip client-chip-success">Вы записаны</span>
                      <button
                        type="button"
                        className="client-btn client-btn-danger client-btn-small"
                        disabled={isActing || isPast}
                        onClick={() => handleCancel(booking.id)}
                      >
                        Отменить запись
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="client-btn client-btn-primary"
                      disabled={isActing || isPast || session.status !== 'SCHEDULED'}
                      onClick={() => handleBook(session.id)}
                    >
                      {isPast
                        ? 'Тренировка завершилась'
                        : session.available_spots > 0
                          ? 'Записаться'
                          : 'Встать в лист ожидания'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientSchedule;
