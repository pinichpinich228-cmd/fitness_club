import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { ClientNotification } from './types';
import { apiError, formatDateTime } from './utils';
import './client.css';

const typeLabels: Record<string, string> = {
  WAITLIST_OFFER: 'Освободилось место',
  SCHEDULE_CHANGE: 'Изменение расписания',
  BOOKING_CONFIRMED: 'Подтверждение записи',
  FREEZE_END: 'Окончание заморозки',
  FREEZE_STATUS: 'Статус заморозки',
  MEMBERSHIP_EXPIRING: 'Истекает абонемент',
  SYSTEM: 'Системное',
};

export const ClientNotifications: React.FC = () => {
  const [notifications, setNotifications] = useState<ClientNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<ClientNotification[]>('/client-portal/notifications?limit=100');
      setNotifications(response.data);
    } catch (err) {
      setError(apiError(err, 'Не удалось загрузить уведомления.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const markRead = async (id: number) => {
    try {
      await api.post(`/client-portal/notifications/${id}/read`);
      setNotifications((prev) => prev.map((item) => item.id === id ? { ...item, is_read: 1 } : item));
    } catch (err) {
      setError(apiError(err, 'Не удалось отметить уведомление.'));
    }
  };

  const unreadCount = notifications.filter((item) => item.is_read === 0).length;

  return (
    <div className="client-container">
      <div className="client-page-head">
        <div>
          <span className="client-eyebrow">События и оповещения</span>
          <h1>
            Центр <em className="pf-editorial-italic">уведомлений</em>
          </h1>
          <p>Изменения расписания, статус записи и события по абонементу</p>
        </div>
        <span className="client-chip client-chip-sky">Непрочитанных: {unreadCount}</span>
      </div>

      {error && <div className="client-error" style={{ marginBottom: 16 }}>{error}</div>}

      {loading ? (
        <div className="client-card client-loading">Загружаем уведомления…</div>
      ) : notifications.length === 0 ? (
        <div className="client-empty">Уведомлений пока нет. Новые события появятся здесь.</div>
      ) : (
        <div className="client-list">
          {notifications.map((item) => (
            <div className={`client-notification${item.is_read === 0 ? ' unread' : ''}`} key={item.id}>
              <span className="client-notification-dot" />
              <div style={{ flex: 1 }}>
                <h4>
                  {item.title}
                  <span className="client-chip client-chip-muted" style={{ marginLeft: 10 }}>
                    {typeLabels[item.type] || item.type}
                  </span>
                </h4>
                <p>{item.message}</p>
                <div className="client-list-meta" style={{ marginTop: 8 }}>
                  <span>{formatDateTime(item.created_at)}</span>
                </div>
              </div>
              {item.is_read === 0 && (
                <button type="button" className="client-btn client-btn-outline client-btn-small" onClick={() => markRead(item.id)}>
                  Прочитано
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ClientNotifications;