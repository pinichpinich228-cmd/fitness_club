import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { FamilyMember } from './types';
import { apiError, formatDate } from './utils';
import './client.css';

interface ChildForm {
  first_name: string;
  last_name: string;
  birth_date: string;
  gender: string;
}

const emptyChild: ChildForm = { first_name: '', last_name: '', birth_date: '', gender: '' };

export const ClientFamily: React.FC = () => {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [form, setForm] = useState<ChildForm>(emptyChild);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<FamilyMember[]>('/client-portal/family');
      setMembers(response.data);
    } catch (err) {
      setError(apiError(err, 'Не удалось загрузить данные семьи.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const setField = (field: keyof ChildForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await api.post('/client-portal/family', {
        ...form,
        birth_date: form.birth_date || null,
        gender: form.gender || null,
      });
      setMessage('Профиль ребёнка добавлен. Теперь вы можете записывать его на детские занятия.');
      setForm(emptyChild);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(apiError(err, 'Не удалось добавить ребёнка.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="client-container">
      <div className="client-page-head">
        <div>
          <h1>Моя семья</h1>
          <p>Профили детей для записи на детские программы и управления абонементами</p>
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
              <h2 className="client-card-title">Новый профиль ребёнка</h2>
              <p className="client-card-subtitle">Данные будут доступны только вам как родителю</p>
            </div>
          </div>
          <form className="client-form" onSubmit={handleAdd}>
            <div className="client-form-row">
              <div className="client-field">
                <label className="client-label" htmlFor="child-first">Имя *</label>
                <input id="child-first" className="client-input" value={form.first_name} onChange={(e) => setField('first_name', e.target.value)} required />
              </div>
              <div className="client-field">
                <label className="client-label" htmlFor="child-last">Фамилия *</label>
                <input id="child-last" className="client-input" value={form.last_name} onChange={(e) => setField('last_name', e.target.value)} required />
              </div>
            </div>
            <div className="client-form-row">
              <div className="client-field">
                <label className="client-label" htmlFor="child-birth">Дата рождения</label>
                <input id="child-birth" type="date" className="client-input" value={form.birth_date} onChange={(e) => setField('birth_date', e.target.value)} />
              </div>
              <div className="client-field">
                <label className="client-label" htmlFor="child-gender">Пол</label>
                <select id="child-gender" className="client-select" value={form.gender} onChange={(e) => setField('gender', e.target.value)}>
                  <option value="">Не указан</option>
                  <option value="MALE">Мужской</option>
                  <option value="FEMALE">Женский</option>
                  <option value="OTHER">Другое</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="client-btn client-btn-primary" disabled={saving}>
                {saving ? 'Сохраняем…' : 'Сохранить профиль'}
              </button>
              <button type="button" className="client-btn client-btn-outline" onClick={() => setShowForm(false)}>Отмена</button>
            </div>
          </form>
        </div>
      )}

      <div className="client-card">
        <div className="client-card-head">
          <div>
            <h2 className="client-card-title">Связанные профили</h2>
            <p className="client-card-subtitle">Всего: {members.length}</p>
          </div>
        </div>

        {loading ? (
          <div className="client-loading">Загружаем семью…</div>
        ) : members.length === 0 ? (
          <div className="client-empty">
            Пока нет добавленных детей. Добавьте профиль ребёнка, чтобы записывать его на детские занятия.
          </div>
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
    </div>
  );
};

export default ClientFamily;
