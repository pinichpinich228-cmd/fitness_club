import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { ClientBooking, ClientWaitlistEntry } from './types';
import { apiError, formatDateTime, statusLabel, statusTone } from './utils';
import './client.css';

type Tab = 'upcoming' | 'history' | 'waitlist';

export const ClientBookings: React.FC = () => {
  const [bookings, setBookings] = useState<ClientBooking[]>([]);
  const [waitlist, setWaitlist] = useState<ClientWaitlistEntry[]>([]);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [cancelId, setCancelId] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [bookingsRes, waitlistRes] = await Promise.all([
        api.get<ClientBooking[]>('/client-portal/bookings'),
        api.get<ClientWaitlistEntry[]>('/client-portal/waitlist'),
      ]);
      setBookings(bookingsRes.data);
      setWaitlist(waitlistRes.data);
    } catch (err) {
      setError(apiError(err, 'Не удалось загрузить записи.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const upcoming = useMemo(
    () => bookings.filter((item) => item.status === 'CONFIRMED').sort((a, b) => (a.start_time || '').localeCompare(b.start_time || '')),
    [bookings],
  );
  const history = useMemo(
    () => bookings.filter((item) => item.status !== 'CONFIRMED').sort((a, b) => (b.booked_at || '').localeCompare(a.booked_at || '')),
    [bookings],
  );

  const handleCancel = async (bookingId: number) => {
    if (reason.trim().length < 3) {
      setError('Укажите причину отмены (не менее 3 символов).');
      return;
    }
    setError(null);
    setMessage(null);
    try {
      const response = await api.post<{ message: string }>(
        `/client-portal/bookings/${bookingId}/cancel?reason=${encodeURIComponent(reason.trim())}`,
      );
      setMessage(response.data.message || 'Запись отменена');
      setCancelId(null);
      setReason('');
      await load();
    } catch (err) {
      setError(apiError(err, 'Не удалось отменить запись.'));
    }
  };

  const renderBooking = (item: ClientBooking) => (
    <div className="client-list-item" key={item.id}>
      <div className="client-list-main">
        <div className="client-list-title">
          {item.workout_name || 'Тренировка'}
          {item.is_child && <span className="client-chip client-chip-muted" style={{ marginLeft: 8 }}>Ребёнок</span>}
        </div>
        <div className="client-list-meta">
          <span>{formatDateTime(item.start_time)}</span>
          <span>{item.club_name || 'Клуб'}</span>
          <span>{item.trainer_name || 'Тренер'}</span>
          {item.is_child && item.client_name && <span>Ребёнок: {item.client_name}</span>}
          {item.cancellation_reason && <span>Причина: {item.cancellation_reason}</span>}
        </div>
      </div>
      <div className="client-list-actions">
        <span className={`client-chip client-chip-${statusTone(item.status)}`}>{statusLabel(item.status)}</span>
        {item.status === 'CONFIRMED' && (
          <button type="button" className="client-btn client-btn-danger client-btn-small" onClick={() => setCancelId(item.id)}>
            Отменить
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="client-container">
      <div className="client-page-head">
        <div>
          <span className="client-eyebrow">Календарь посещений</span>
          <h1>
            Мои <em className="pf-editorial-italic">тренировки</em>
          </h1>
          <p>Активные записи, история посещений и лист ожидания</p>
        </div>
      </div>

      <div className="client-tabs">
        <button type="button" className={`client-tab${tab === 'upcoming' ? ' active' : ''}`} onClick={() => setTab('upcoming')}>
          Предстоящие ({upcoming.length})
        </button>
        <button type="button" className={`client-tab${tab === 'history' ? ' active' : ''}`} onClick={() => setTab('history')}>
          История ({history.length})
        </button>
        <button type="button" className={`client-tab${tab === 'waitlist' ? ' active' : ''}`} onClick={() => setTab('waitlist')}>
          Лист ожидания ({waitlist.length})
        </button>
      </div>

      {error && <div className="client-error" style={{ marginBottom: 16 }}>{error}</div>}
      {message && <div className="client-success" style={{ marginBottom: 16 }}>{message}</div>}

      {loading ? (
        <div className="client-card client-loading">Загружаем записи…</div>
      ) : (
        <div className="client-card">
          {tab === 'upcoming' && (
            upcoming.length > 0
              ? <div className="client-list">{upcoming.map(renderBooking)}</div>
              : <div className="client-empty">Нет предстоящих тренировок. Выберите занятие в расписании.</div>
          )}
          {tab === 'history' && (
            history.length > 0
              ? <div className="client-list">{history.map(renderBooking)}</div>
              : <div className="client-empty">История записей пуста.</div>
          )}
          {tab === 'waitlist' && (
            waitlist.length > 0
              ? (
                <div className="client-list">
                  {waitlist.map((item) => (
                    <div className="client-list-item" key={item.id}>
                      <div className="client-list-main">
                        <div className="client-list-title">{item.workout_name || 'Тренировка'}</div>
                        <div className="client-list-meta">
                          <span>{item.club_name || 'Клуб'}</span>
                          <span>{formatDateTime(item.start_time)}</span>
                          <span>Позиция в очереди: {item.queue_position}</span>
                        </div>
                      </div>
                      <span className={`client-chip client-chip-${statusTone(item.status)}`}>{statusLabel(item.status)}</span>
                    </div>
                  ))}
                </div>
              )
              : <div className="client-empty">Вы не состояте в листе ожидания.</div>
          )}
        </div>
      )}

      {cancelId !== null && (
        <div className="client-card client-section-gap">
          <div className="client-card-head">
            <div>
              <h2 className="client-card-title">Причина отмены записи</h2>
              <p className="client-card-subtitle">После отмены место предлагается следующему клиенту из очереди</p>
            </div>
          </div>
          <div className="client-form">
            <div className="client-field">
              <label className="client-label" htmlFor="cancel-reason">Комментарий</label>
              <input
                id="cancel-reason"
                className="client-input"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Например: изменились планы"
              />
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="client-btn client-btn-danger" onClick={() => handleCancel(cancelId)}>
                Подтвердить отмену
              </button>
              <button type="button" className="client-btn client-btn-outline" onClick={() => { setCancelId(null); setReason(''); }}>
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClientBookings;