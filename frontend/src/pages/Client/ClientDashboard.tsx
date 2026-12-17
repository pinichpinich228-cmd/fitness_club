import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Club, Trainer } from '../../types';
import { ClientBooking, ClientMe, ClientMembership, ClientNotification } from './types';
import { apiError, formatDate, formatDateTime, formatMoney, statusLabel, statusTone, trainerFallbackAvatar } from './utils';
import './client.css';

export const ClientDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [me, setMe] = useState<ClientMe | null>(null);
  const [bookings, setBookings] = useState<ClientBooking[]>([]);
  const [memberships, setMemberships] = useState<ClientMembership[]>([]);
  const [notifications, setNotifications] = useState<ClientNotification[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const [meRes, bookingsRes, membershipsRes, notificationsRes, clubsRes, trainersRes] = await Promise.all([
          api.get<ClientMe>('/client-portal/me'),
          api.get<ClientBooking[]>('/client-portal/bookings'),
          api.get<ClientMembership[]>('/client-portal/memberships'),
          api.get<ClientNotification[]>('/client-portal/notifications?limit=5'),
          api.get<Club[]>('/clubs'),
          api.get<Trainer[]>('/trainers'),
        ]);
        if (!mounted) return;
        setMe(meRes.data);
        setBookings(bookingsRes.data);
        setMemberships(membershipsRes.data);
        setNotifications(notificationsRes.data);
        setClubs(clubsRes.data);
        setTrainers(trainersRes.data.filter((trainer) => trainer.is_active === 1).slice(0, 3));
      } catch (err) {
        if (mounted) setError(apiError(err, 'Не удалось загрузить данные личного кабинета.'));
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, []);

  if (loading) return <div className="client-container client-loading">Загружаем ваш кабинет…</div>;

  const activeMembership = memberships.find((item) => item.status === 'ACTIVE') || memberships[0];
  const upcomingBookings = bookings
    .filter((booking) => booking.status === 'CONFIRMED')
    .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''))
    .slice(0, 3);

  return (
    <div className="client-container">
      <section className="client-hero">
        <div className="client-hero-content">
          <span className="client-eyebrow">Prime Fitness · личный кабинет</span>
          <h1>
            Здравствуйте, <em className="pf-editorial-italic">{user?.first_name || me?.first_name || 'участник клуба'}</em>!
          </h1>
          <p>
            Здесь собрано всё, что нужно для тренировок: расписание, записи, абонемент, члены семьи
            и уведомления. Выбирайте занятие — мы позаботимся об остальном.
          </p>
          <div className="client-hero-actions">
            <button type="button" className="client-btn client-btn-primary" onClick={() => navigate('/client/schedule')}>
              Посмотреть расписание
            </button>
            <button type="button" className="client-btn client-btn-ghost" onClick={() => navigate('/client/bookings')}>
              Мои тренировки
            </button>
          </div>
        </div>
      </section>

      {error && <div className="client-error" style={{ marginBottom: 20 }}>{error}</div>}

      <div className="client-grid client-grid-3 client-stats">
        <div className="client-card client-stat-card">
          <div className="client-stat-value">{memberships.filter((item) => item.status === 'ACTIVE').length}</div>
          <div className="client-stat-label">Активных абонемента</div>
        </div>
        <div className="client-card client-stat-card">
          <div className="client-stat-value">{bookings.filter((booking) => booking.status === 'CONFIRMED').length}</div>
          <div className="client-stat-label">Предстоящих тренировок</div>
        </div>
        <div className="client-card client-stat-card">
          <div className="client-stat-value">{notifications.filter((item) => item.is_read === 0).length}</div>
          <div className="client-stat-label">Непрочитанных уведомлений</div>
        </div>
      </div>

      <div className="client-grid client-grid-2 client-section-gap">
        <div className="client-card">
          <div className="client-card-head">
            <div>
              <h2 className="client-card-title">Ваш абонемент</h2>
              <p className="client-card-subtitle">Основная информация и срок действия</p>
            </div>
            <Link to="/client/membership" className="client-link">Подробнее</Link>
          </div>

          {activeMembership ? (
            <div className="client-hero-membership">
              <div>
                <strong>{activeMembership.tariff_name || 'Абонемент'}</strong>
                <span>Договор {activeMembership.contract_number}</span>
                <span>Действует до {formatDate(activeMembership.end_date)}</span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span className={`client-chip client-chip-${statusTone(activeMembership.status)}`}>
                  {statusLabel(activeMembership.status)}
                </span>
                <div style={{ marginTop: 8, fontWeight: 700 }}>{formatMoney(activeMembership.price)}</div>
              </div>
            </div>
          ) : (
            <div className="client-empty">
              Активного абонемента пока нет. Ознакомьтесь с тарифами и оставьте заявку.
            </div>
          )}
        </div>

        <div className="client-card">
          <div className="client-card-head">
            <div>
              <h2 className="client-card-title">Ближайшие тренировки</h2>
              <p className="client-card-subtitle">Ваши подтверждённые записи</p>
            </div>
            <Link to="/client/bookings" className="client-link">Все записи</Link>
          </div>

          {upcomingBookings.length > 0 ? (
            <div className="client-list">
              {upcomingBookings.map((booking) => (
                <div className="client-list-item" key={booking.id}>
                  <div className="client-list-main">
                    <div className="client-list-title">{booking.workout_name || 'Тренировка'}</div>
                    <div className="client-list-meta">
                      <span>{formatDateTime(booking.start_time)}</span>
                      <span>{booking.club_name || 'Клуб'}</span>
                      <span>{booking.trainer_name || 'Тренер'}</span>
                      {booking.is_child && booking.client_name && <span>Ребёнок: {booking.client_name}</span>}
                    </div>
                  </div>
                  <span className={`client-chip client-chip-${statusTone(booking.status)}`}>
                    {statusLabel(booking.status)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="client-empty">Пока нет записей. Самое время выбрать занятие в расписании.</div>
          )}
        </div>
      </div>

      <div className="client-grid client-grid-2 client-section-gap">
        <div className="client-card">
          <div className="client-card-head">
            <div>
              <h2 className="client-card-title">Клубы сети</h2>
              <p className="client-card-subtitle">Выберите удобный клуб для тренировок</p>
            </div>
            <Link to="/client/clubs" className="client-link">Каталог</Link>
          </div>
          <div className="client-list">
            {clubs.slice(0, 3).map((club) => (
              <div className="client-list-item" key={club.id}>
                <div className="client-list-main">
                  <div className="client-list-title">{club.name}</div>
                  <div className="client-list-meta"><span>{club.address}</span></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="client-card">
          <div className="client-card-head">
            <div>
              <h2 className="client-card-title">Тренеры</h2>
              <p className="client-card-subtitle">Специалисты, которые помогут с результатом</p>
            </div>
            <Link to="/client/trainers" className="client-link">Все тренеры</Link>
          </div>
          <div className="client-list">
            {trainers.map((trainer) => (
              <div className="client-list-item" key={trainer.user_id}>
                <img
                  className="client-trainer-avatar"
                  src={trainer.avatar_url || trainerFallbackAvatar(trainer.full_name)}
                  alt={trainer.full_name}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = trainerFallbackAvatar(trainer.full_name);
                  }}
                />
                <div className="client-list-main">
                  <div className="client-list-title">{trainer.full_name}</div>
                  <div className="client-list-meta">
                    <span>{trainer.title}</span>
                    <span>Опыт {trainer.experience_years} лет</span>
                    <span>★ {trainer.rating}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="client-card client-section-gap">
        <div className="client-card-head">
          <div>
            <h2 className="client-card-title">Последние уведомления</h2>
            <p className="client-card-subtitle">Изменения расписания, записи и абонемента</p>
          </div>
          <Link to="/client/notifications" className="client-link">Все уведомления</Link>
        </div>
        {notifications.length > 0 ? (
          <div className="client-list">
            {notifications.map((item) => (
              <div className={`client-notification${item.is_read === 0 ? ' unread' : ''}`} key={item.id}>
                <span className="client-notification-dot" />
                <div>
                  <h4>{item.title}</h4>
                  <p>{item.message}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="client-empty">Уведомлений пока нет.</div>
        )}
      </div>
    </div>
  );
};

export default ClientDashboard;