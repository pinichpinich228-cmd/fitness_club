import React, { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { ClientMe } from './types';
import { apiError, formatDate, initials } from './utils';
import './client.css';

interface ProfileForm {
  first_name: string;
  last_name: string;
  middle_name: string;
  phone: string;
  birth_date: string;
  gender: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
}

export const ClientProfile: React.FC = () => {
  const [profile, setProfile] = useState<ClientMe | null>(null);
  const [form, setForm] = useState<ProfileForm>({
    first_name: '', last_name: '', middle_name: '', phone: '', birth_date: '', gender: '',
    emergency_contact_name: '', emergency_contact_phone: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    api.get<ClientMe>('/client-portal/me')
      .then((response) => {
        if (!mounted) return;
        const data = response.data;
        setProfile(data);
        setForm({
          first_name: data.first_name || '',
          last_name: data.last_name || '',
          middle_name: data.middle_name || '',
          phone: data.phone || '',
          birth_date: data.profile.birth_date || '',
          gender: data.profile.gender || '',
          emergency_contact_name: data.profile.emergency_contact_name || '',
          emergency_contact_phone: data.profile.emergency_contact_phone || '',
        });
      })
      .catch((err) => { if (mounted) setError(apiError(err, 'Не удалось загрузить профиль.')); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const setField = (field: keyof ProfileForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      // Клиент может менять только ФИО, остальные поля доступны только для просмотра.
      const response = await api.put<ClientMe>('/client-portal/me', {
        first_name: form.first_name,
        last_name: form.last_name,
        middle_name: form.middle_name || null,
      });
      setProfile(response.data);
      setMessage('ФИО сохранено.');
    } catch (err) {
      setError(apiError(err, 'Не удалось сохранить ФИО.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="client-container client-loading">Загружаем профиль…</div>;

  return (
    <div className="client-container">
      <div className="client-page-head">
        <div>
          <span className="client-eyebrow">Личная информация</span>
          <h1>
            Мой <em className="pf-editorial-italic">профиль</em>
          </h1>
          <p>Персональные данные и контактная информация</p>
        </div>
      </div>

      {error && <div className="client-error" style={{ marginBottom: 16 }}>{error}</div>}
      {message && <div className="client-success" style={{ marginBottom: 16 }}>{message}</div>}

      <div className="client-grid client-grid-2">
        <div className="client-card">
          <div className="client-card-head">
            <div>
              <h2 className="client-card-title">Основные данные</h2>
              <p className="client-card-subtitle">Доступно редактирование только ФИО</p>
            </div>
            <div className="client-avatar" style={{ width: 52, height: 52, fontSize: 16 }}>
              {profile ? initials(profile.first_name, profile.last_name) : 'PF'}
            </div>
          </div>

          <form className="client-form" onSubmit={handleSave}>
            <div className="client-form-row">
              <div className="client-field">
                <label className="client-label" htmlFor="profile-first">Имя *</label>
                <input id="profile-first" className="client-input" value={form.first_name} onChange={(e) => setField('first_name', e.target.value)} required />
              </div>
              <div className="client-field">
                <label className="client-label" htmlFor="profile-last">Фамилия *</label>
                <input id="profile-last" className="client-input" value={form.last_name} onChange={(e) => setField('last_name', e.target.value)} required />
              </div>
            </div>
            <div className="client-field">
              <label className="client-label" htmlFor="profile-middle">Отчество</label>
              <input id="profile-middle" className="client-input" value={form.middle_name} onChange={(e) => setField('middle_name', e.target.value)} />
            </div>

            <div className="client-form-row">
              <div className="client-field">
                <label className="client-label" htmlFor="profile-phone">Телефон</label>
                <input id="profile-phone" className="client-input" value={form.phone} disabled />
                <span className="client-field-hint">Изменение телефона — через администратора клуба</span>
              </div>
              <div className="client-field">
                <label className="client-label" htmlFor="profile-birth">Дата рождения</label>
                <input id="profile-birth" type="date" className="client-input" value={form.birth_date} disabled />
                <span className="client-field-hint">Только для просмотра</span>
              </div>
            </div>
            <div className="client-field">
              <label className="client-label" htmlFor="profile-gender">Пол</label>
              <select id="profile-gender" className="client-select" value={form.gender} disabled>
                <option value="">Не указан</option>
                <option value="MALE">Мужской</option>
                <option value="FEMALE">Женский</option>
                <option value="OTHER">Другое</option>
              </select>
              <span className="client-field-hint">Только для просмотра</span>
            </div>

            <button type="submit" className="client-btn client-btn-primary" disabled={saving}>
              {saving ? 'Сохраняем…' : 'Сохранить ФИО'}
            </button>
          </form>
        </div>

        <div className="client-card">
          <div className="client-card-head">
            <div>
              <h2 className="client-card-title">Безопасность и контакты</h2>
              <p className="client-card-subtitle">Данные доступны только для просмотра</p>
            </div>
          </div>

          <div className="client-list" style={{ marginBottom: 22 }}>
            <div className="client-list-item">
              <div className="client-list-main">
                <div className="client-list-title">{profile?.email || '—'}</div>
                <div className="client-list-meta"><span>Email для входа</span></div>
              </div>
            </div>
            <div className="client-list-item">
              <div className="client-list-main">
                <div className="client-list-title">{profile ? formatDate(profile.created_at) : '—'}</div>
                <div className="client-list-meta"><span>Дата регистрации</span></div>
              </div>
            </div>
            <div className="client-list-item">
              <div className="client-list-main">
                <div className="client-list-title">
                  {profile?.profile.medical_clearance ? 'Медицинский допуск есть' : 'Медицинский допуск не подтверждён'}
                </div>
                <div className="client-list-meta"><span>Проверяется клубом перед допуском к занятиям</span></div>
              </div>
            </div>
          </div>

          <div className="client-form">
            <div className="client-field">
              <label className="client-label" htmlFor="profile-emergency-name">Экстренный контакт</label>
              <input id="profile-emergency-name" className="client-input" value={form.emergency_contact_name} disabled />
              <span className="client-field-hint">Изменение контактов — через администратора клуба</span>
            </div>
            <div className="client-field">
              <label className="client-label" htmlFor="profile-emergency-phone">Телефон экстренного контакта</label>
              <input id="profile-emergency-phone" className="client-input" value={form.emergency_contact_phone} disabled />
              <span className="client-field-hint">Только для просмотра</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ClientProfile;