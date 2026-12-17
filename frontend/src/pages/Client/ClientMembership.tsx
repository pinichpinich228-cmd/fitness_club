import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { Tariff } from '../../types';
import { ClientClub, ClientMembership as ClientMembershipItem } from './types';
import { apiError, formatDate, formatMoney, statusLabel, statusTone } from './utils';
import './client.css';

const today = () => new Date().toISOString().slice(0, 10);

const addDays = (value: string, days: number): string => {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const clubLabel = (club: Pick<ClientClub, 'name' | 'city_name'>): string =>
  club.city_name ? `${club.name} (${club.city_name})` : club.name;

export const ClientMembership: React.FC = () => {
  const [memberships, setMemberships] = useState<ClientMembershipItem[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [clubs, setClubs] = useState<ClientClub[]>([]);
  const [freezeId, setFreezeId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState(addDays(today(), 7));
  const [reason, setReason] = useState('');
  const [requestTariff, setRequestTariff] = useState('');
  const [requestClub, setRequestClub] = useState('');
  const [requestDuration, setRequestDuration] = useState<number>(30);
  const [requestComment, setRequestComment] = useState('');
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [membershipsRes, tariffsRes, clubsRes] = await Promise.all([
        api.get<ClientMembershipItem[]>('/client-portal/memberships'),
        api.get<Tariff[]>('/memberships/tariffs'),
        api.get<ClientClub[]>('/client-portal/clubs'),
      ]);
      const activeTariffs = tariffsRes.data.filter((item) => item.is_active === 1);
      setMemberships(membershipsRes.data);
      setTariffs(activeTariffs);
      setClubs(clubsRes.data);
      if (!requestTariff && activeTariffs.length > 0) {
        setRequestTariff(String(activeTariffs[0].id));
        setRequestDuration(activeTariffs[0].duration_days || 30);
      }
      if (!requestClub && clubsRes.data.length > 0) setRequestClub(String(clubsRes.data[0].id));
    } catch (err) {
      setError(apiError(err, 'Не удалось загрузить абонементы.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openFreeze = (membership: ClientMembershipItem) => {
    setFreezeId(membership.id);
    setStartDate(today());
    setEndDate(addDays(today(), Math.max(membership.min_freeze_duration || 1, 7)));
    setReason('');
    setMessage(null);
    setError(null);
  };

  const handleFreeze = async () => {
    if (freezeId === null) return;
    const days = Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1;
    const membership = memberships.find((item) => item.id === freezeId);
    if (days < 1 || days < (membership?.min_freeze_duration || 1)) {
      setError('Срок заморозки меньше минимального для этого тарифа.');
      return;
    }
    if (membership?.max_freeze_days && days > membership.max_freeze_days) {
      setError('Срок заморозки превышает максимум для этого тарифа.');
      return;
    }
    if (reason.trim().length < 3) {
      setError('Укажите причину заморозки.');
      return;
    }
    try {
      const response = await api.post(`/memberships/${freezeId}/freeze`, {
        start_date: startDate,
        end_date: endDate,
        reason: reason.trim(),
      });
      setMessage((response.data as { message?: string })?.message || 'Абонемент заморожен');
      setFreezeId(null);
      await load();
    } catch (err) {
      setError(apiError(err, 'Не удалось заморозить абонемент.'));
    }
  };

  const handleUnfreeze = async (membershipId: number) => {
    setError(null);
    setMessage(null);
    try {
      const response = await api.post(`/memberships/${membershipId}/unfreeze`);
      setMessage((response.data as { message?: string })?.message || 'Абонемент разморожен');
      await load();
    } catch (err) {
      setError(apiError(err, 'Не удалось разморозить абонемент.'));
    }
  };

  const handleRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setRequestSubmitting(true);
    try {
      const response = await api.post('/client-portal/membership-requests', {
        tariff_id: Number(requestTariff),
        home_club_id: Number(requestClub),
        duration_days: Number(requestDuration) || 30,
        comment: requestComment.trim() || undefined,
      });
      setMessage(
        (response.data as { message?: string })?.message ||
          'Заявка отправлена администратору клуба. После подтверждения абонемент станет активным.'
      );
      setRequestComment('');
      await load();
    } catch (err) {
      setError(apiError(err, 'Не удалось отправить заявку на абонемент.'));
    } finally {
      setRequestSubmitting(false);
    }
  };

  return (
    <div className="client-container">
      <div className="client-page-head">
        <div>
          <span className="client-eyebrow">Клубная карта и тарифы</span>
          <h1>
            Мой <em className="pf-editorial-italic">абонемент</em>
          </h1>
          <p>Срок действия, заморозка, тарифы и заявки на продление</p>
        </div>
      </div>

      {error && <div className="client-error" style={{ marginBottom: 16 }}>{error}</div>}
      {message && <div className="client-success" style={{ marginBottom: 16 }}>{message}</div>}

      {loading ? (
        <div className="client-card client-loading">Загружаем абонементы…</div>
      ) : (
        <div className="client-grid client-grid-2">
          {memberships.length === 0 ? (
            <div className="client-empty">У вас пока нет абонемента. Выберите тариф ниже и оставьте заявку.</div>
          ) : memberships.map((membership) => {
            const homeClub = clubs.find((club) => club.id === membership.home_club_id);
            const homeClubName = membership.home_club_name
              ? clubLabel({ name: membership.home_club_name, city_name: homeClub?.city_name })
              : '—';
            const effectiveStatus =
              membership.status === 'ACTIVE' &&
              membership.days_left !== undefined &&
              membership.days_left !== null &&
              membership.days_left < 0
                ? 'EXPIRED'
                : membership.status;
            return (
            <div className="client-card" key={membership.id}>
              <div className="client-card-head">
                <div>
                  <h2 className="client-card-title">{membership.tariff_name || 'Абонемент'}</h2>
                  <p className="client-card-subtitle">Договор {membership.contract_number}</p>
                </div>
                <span className={`client-chip client-chip-${statusTone(effectiveStatus)}`}>
                  {statusLabel(effectiveStatus)}
                </span>
              </div>

              <div className="client-list-meta" style={{ marginBottom: 14 }}>
                <span>Клуб: {homeClubName}</span>
                <span>С {formatDate(membership.start_date)}</span>
                <span>По {formatDate(membership.end_date)}</span>
                {effectiveStatus !== 'PENDING' && membership.days_left !== undefined && membership.days_left !== null && (
                  <span>
                    {membership.days_left > 0
                      ? `Осталось ${membership.days_left} дн.`
                      : membership.days_left === 0
                      ? 'Истекает сегодня'
                      : `Истёк ${Math.abs(membership.days_left)} дн. назад`}
                  </span>
                )}
                <span>{formatMoney(membership.price)}</span>
                {membership.client_name && <span>Владелец: {membership.client_name}</span>}
              </div>

              {effectiveStatus === 'PENDING' ? (
                <div className="client-card-subtitle" style={{ marginTop: 8 }}>
                  Заявка отправлена администратору клуба. После подтверждения абонемент станет активным.
                </div>
              ) : (
                <>
                  <div className="client-progress">
                    <div
                      className="client-progress-fill"
                      style={{ width: `${Math.min(100, Math.max(5, (membership.remaining_freeze_days / Math.max(1, membership.max_freeze_days || 30)) * 100))}%` }}
                    />
                  </div>
                  <div className="client-card-subtitle" style={{ marginTop: 8 }}>
                    Доступно дней заморозки: {membership.remaining_freeze_days} из {membership.max_freeze_days || 0}
                  </div>
                </>
              )}

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
                {effectiveStatus === 'ACTIVE' && membership.is_freeze_allowed === 1 && (
                  <button type="button" className="client-btn client-btn-outline" onClick={() => openFreeze(membership)}>
                    Заморозить
                  </button>
                )}
                {effectiveStatus === 'FROZEN' && (
                  <button type="button" className="client-btn client-btn-primary" onClick={() => handleUnfreeze(membership.id)}>
                    Разморозить
                  </button>
                )}
              </div>

              {membership.freezes.length > 0 && (
                <div className="client-section-gap">
                  <div className="client-card-subtitle" style={{ marginBottom: 8 }}>История заморозок</div>
                  <div className="client-list">
                    {membership.freezes.map((freeze) => (
                      <div className="client-list-item" key={freeze.id}>
                        <div className="client-list-main">
                          <div className="client-list-title">{freeze.duration_days} дней</div>
                          <div className="client-list-meta">
                            <span>{formatDate(freeze.start_date)} — {formatDate(freeze.end_date)}</span>
                            <span>{freeze.reason}</span>
                          </div>
                        </div>
                        <span className={`client-chip client-chip-${statusTone(freeze.status)}`}>{statusLabel(freeze.status)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {freezeId === membership.id && (
                <div className="client-card client-card-flat client-section-gap">
                  <div className="client-field" style={{ marginBottom: 14 }}>
                    <label className="client-label">Условия тарифа</label>
                    <div className="client-card-subtitle">
                      Минимум {membership.min_freeze_duration || 1} дней, максимум {membership.max_freeze_days || 0} дней.
                      Дата окончания абонемента будет сдвинута.
                    </div>
                  </div>
                  <div className="client-form">
                    <div className="client-form-row">
                      <div className="client-field">
                        <label className="client-label" htmlFor="freeze-start">Дата начала</label>
                        <input id="freeze-start" type="date" className="client-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                      </div>
                      <div className="client-field">
                        <label className="client-label" htmlFor="freeze-end">Дата окончания</label>
                        <input id="freeze-end" type="date" className="client-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                      </div>
                    </div>
                    <div className="client-field">
                      <label className="client-label" htmlFor="freeze-reason">Причина</label>
                      <input id="freeze-reason" className="client-input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Например: отпуск" />
                    </div>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <button type="button" className="client-btn client-btn-primary" onClick={handleFreeze}>Подтвердить заморозку</button>
                      <button type="button" className="client-btn client-btn-outline" onClick={() => setFreezeId(null)}>Отмена</button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}

      <div className="client-card client-section-gap">
        <div className="client-card-head">
          <div>
            <h2 className="client-card-title">Тарифы членства</h2>
            <p className="client-card-subtitle">Сравните условия и оставьте заявку на покупку или продление</p>
          </div>
        </div>

        <div className="client-grid client-grid-3">
          {tariffs.map((tariff) => (
            <div className="client-card client-card-flat" key={tariff.id}>
              <h3 style={{ margin: '0 0 8px', fontSize: 17 }}>{tariff.name}</h3>
              <div className="client-stat-value" style={{ fontSize: 24, marginBottom: 12 }}>{formatMoney(tariff.price)}</div>
              <div className="client-badge-row">
                <span className="client-chip client-chip-muted">{tariff.is_multiclub ? 'Все клубы' : 'Один клуб'}</span>
                <span className="client-chip client-chip-muted">{tariff.is_freeze_allowed ? `Заморозка до ${tariff.max_freeze_days} дн.` : 'Без заморозки'}</span>
                {tariff.is_children_only === 1 && <span className="client-chip client-chip-warning">Детский</span>}
              </div>
              {tariff.description && <p className="client-card-subtitle" style={{ marginTop: 12 }}>{tariff.description}</p>}
            </div>
          ))}
        </div>

        <form className="client-form client-section-gap" onSubmit={handleRequest}>
          <div className="client-form-row-3">
            <div className="client-field">
              <label className="client-label" htmlFor="request-tariff">Выбранный тариф</label>
              <select
                id="request-tariff"
                className="client-select"
                value={requestTariff}
                onChange={(e) => {
                  const idVal = e.target.value;
                  setRequestTariff(idVal);
                  const chosen = tariffs.find((t) => String(t.id) === idVal);
                  if (chosen?.duration_days) {
                    setRequestDuration(chosen.duration_days);
                  }
                }}
                required
              >
                {tariffs.map((tariff) => (
                  <option key={tariff.id} value={tariff.id}>
                    {tariff.name}{tariff.is_children_only === 1 ? ' (Детский < 18 лет)' : ''} — {formatMoney(tariff.price)}
                  </option>
                ))}
              </select>
            </div>
            <div className="client-field">
              <label className="client-label" htmlFor="request-club">Клуб</label>
              <select id="request-club" className="client-select" value={requestClub} onChange={(e) => setRequestClub(e.target.value)} required>
                {clubs.map((club) => <option key={club.id} value={club.id}>{clubLabel(club)}</option>)}
              </select>
            </div>
            <div className="client-field">
              <label className="client-label" htmlFor="request-duration">Срок действия</label>
              <select
                id="request-duration"
                className="client-select"
                value={requestDuration}
                onChange={(e) => setRequestDuration(Number(e.target.value))}
              >
                <option value={1}>1 день (пробный визит)</option>
                <option value={30}>1 месяц (30 дней)</option>
                <option value={90}>3 месяца (90 дней)</option>
                <option value={180}>6 месяцев (180 дней)</option>
                <option value={365}>12 месяцев (365 дней)</option>
              </select>
            </div>
          </div>
          <div className="client-field">
            <label className="client-label" htmlFor="request-comment">Комментарий для администратора (необязательно)</label>
            <input
              id="request-comment"
              className="client-input"
              value={requestComment}
              onChange={(e) => setRequestComment(e.target.value)}
              placeholder="Например: удобное время звонка или пожелания по оформлению"
            />
          </div>
          <button type="submit" className="client-btn client-btn-primary" disabled={requestSubmitting}>
            {requestSubmitting ? 'Отправляем заявку…' : 'Оставить заявку на оформление'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ClientMembership;