import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { FamilyLinkRequestsResponse, FamilyMember, FamilyParent } from './types';
import { apiError, formatDate } from './utils';
import './client.css';

export const ClientFamily: React.FC = () => {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [parents, setParents] = useState<FamilyParent[]>([]);
  const [requests, setRequests] = useState<FamilyLinkRequestsResponse>({ incoming: [], outgoing: [] });
  const [login, setLogin] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [familyRes, parentsRes, requestsRes] = await Promise.all([
        api.get<FamilyMember[]>('/client-portal/family'),
        api.get<FamilyParent[]>('/client-portal/family/parents'),
        api.get<FamilyLinkRequestsResponse>('/client-portal/family/requests'),
      ]);
      setMembers(familyRes.data);
      setParents(parentsRes.data);
      setRequests(requestsRes.data);
    } catch (err) {
      setError(apiError(err, 'Не удалось загрузить данные семьи.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const response = await api.post<{ message: string }>('/client-portal/family/request', {
        login: login.trim(),
        relationship_type: 'PARENT',
      });
      setMessage(response.data.message || 'Запрос отправлен. Ожидайте подтверждения.');
      setLogin('');
      setShowForm(false);
      await load();
    } catch (err) {
      setError(apiError(err, 'Не удалось отправить запрос. Проверьте логин и попробуйте снова.'));
    } finally {
      setSaving(false);
    }
  };

  const handleRequest = async (requestId: number, action: 'confirm' | 'reject') => {
    setActionId(requestId);
    setError(null);
    setMessage(null);
    try {
      const response = await api.post<{ message: string }>(
        `/client-portal/family/requests/${requestId}/${action}`,
      );
      setMessage(response.data.message || (action === 'confirm' ? 'Связь подтверждена.' : 'Запрос отклонён.'));
      await load();
    } catch (err) {
      setError(apiError(err, 'Не удалось обработать запрос.'));
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="client-container">
      <div className="client-page-head">
        <div>
          <span className="client-eyebrow">Семейный доступ</span>
          <h1>
            Моя <em className="pf-editorial-italic">семья</em>
          </h1>
          <p>Свяжите профили близких: ребёнок подтверждает запрос, и только после этого семья появляется в кабинетах</p>
        </div>
        <button type="button" className="client-btn client-btn-primary" onClick={() => setShowForm((value) => !value)}>
          {showForm ? 'Скрыть форму' : 'Добавить ребёнка'}
        </button>
      </div>

      {error && <div className="client-error" style={{ marginBottom: 16 }}>{error}</div>}
      {message && <div className="client-success" style={{ marginBottom: 16 }}>{message}</div>}

      {showForm && (
        <div className="client-card" style={{ marginBottom: 20 }}>
          <div className="client-card-head">
            <div>
              <h2 className="client-card-title">Запрос на семейную связь</h2>
              <p className="client-card-subtitle">Введите логин существующего профиля — email или телефон</p>
            </div>
          </div>
          <form className="client-form" onSubmit={handleSubmit}>
            <div className="client-field">
              <label className="client-label" htmlFor="child-login">Логин ребёнка *</label>
              <input
                id="child-login"
                className="client-input"
                value={login}
                onChange={(event) => setLogin(event.target.value)}
                placeholder="например, i.petrov@gmail.com или +79990000000"
                required
              />
            </div>
            <p className="client-card-subtitle" style={{ marginTop: 10 }}>
              Профиль ребёнка появится в вашей семье только после того, как он подтвердит запрос в своём личном кабинете.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
              <button type="submit" className="client-btn client-btn-primary" disabled={saving}>
                {saving ? 'Отправляем…' : 'Отправить запрос'}
              </button>
              <button type="button" className="client-btn client-btn-outline" onClick={() => setShowForm(false)}>
                Отмена
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="client-loading">Загружаем семью…</div>
      ) : (
        <>
          {requests.incoming.length > 0 && (
            <div className="client-card client-section-gap">
              <div className="client-card-head">
                <div>
                  <h2 className="client-card-title">Запросы на подтверждение</h2>
                  <p className="client-card-subtitle">Подтвердите, что это ваш родитель</p>
                </div>
              </div>
              <div className="client-list">
                {requests.incoming.map((item) => (
                  <div className="client-list-item" key={item.id}>
                    <div className="client-list-main">
                      <div className="client-list-title">{item.parent_name}</div>
                      <div className="client-list-meta">
                        <span>Отправлен: {formatDate(item.created_at)}</span>
                        <span>Связь: {item.relationship_type === 'PARENT' ? 'Родитель' : item.relationship_type}</span>
                      </div>
                    </div>
                    <div className="client-list-actions">
                      <button
                        type="button"
                        className="client-btn client-btn-primary client-btn-small"
                        disabled={actionId === item.id}
                        onClick={() => handleRequest(item.id, 'confirm')}
                      >
                        Подтвердить
                      </button>
                      <button
                        type="button"
                        className="client-btn client-btn-outline client-btn-small"
                        disabled={actionId === item.id}
                        onClick={() => handleRequest(item.id, 'reject')}
                      >
                        Отклонить
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {requests.outgoing.length > 0 && (
            <div className="client-card client-section-gap">
              <div className="client-card-head">
                <div>
                  <h2 className="client-card-title">Отправленные запросы</h2>
                  <p className="client-card-subtitle">Ожидают подтверждения в профиле ребёнка</p>
                </div>
              </div>
              <div className="client-list">
                {requests.outgoing.map((item) => (
                  <div className="client-list-item" key={item.id}>
                    <div className="client-list-main">
                      <div className="client-list-title">{item.child_name}</div>
                      <div className="client-list-meta"><span>Отправлен: {formatDate(item.created_at)}</span></div>
                    </div>
                    <span className="client-chip client-chip-warning">Ожидает подтверждения</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="client-card client-section-gap">
            <div className="client-card-head">
              <div>
                <h2 className="client-card-title">Мои дети</h2>
                <p className="client-card-subtitle">Подтверждённые профили: {members.length}</p>
              </div>
            </div>
            {members.length === 0 ? (
              <div className="client-empty">Подтверждённых детей пока нет. Отправьте запрос и дождитесь подтверждения.</div>
            ) : (
              <div className="client-list">
                {members.map((member) => (
                  <div className="client-list-item" key={member.relation_id}>
                    <div className="client-list-main">
                      <div className="client-list-title">{member.child_name}</div>
                      <div className="client-list-meta">
                        <span>Дата рождения: {formatDate(member.birth_date)}</span>
                        <span>Связь: {member.relationship_type === 'PARENT' ? 'Родитель' : member.relationship_type}</span>
                      </div>
                    </div>
                    <div className="client-badge-row">
                      <span className="client-chip client-chip-success">Запись на занятия</span>
                      <span className="client-chip client-chip-success">Абонемент</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="client-card client-section-gap">
            <div className="client-card-head">
              <div>
                <h2 className="client-card-title">Мои родители</h2>
                <p className="client-card-subtitle">Подтверждённые связи видны и в профиле ребёнка: {parents.length}</p>
              </div>
            </div>
            {parents.length === 0 ? (
              <div className="client-empty">Родители не привязаны. Когда родитель отправит запрос, подтвердите его выше.</div>
            ) : (
              <div className="client-list">
                {parents.map((parent) => (
                  <div className="client-list-item" key={parent.relation_id}>
                    <div className="client-list-main">
                      <div className="client-list-title">{parent.parent_name}</div>
                      <div className="client-list-meta">
                        <span>{parent.parent_email || 'Email не указан'}</span>
                        <span>Связь: {parent.relationship_type === 'PARENT' ? 'Родитель' : parent.relationship_type}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default ClientFamily;
