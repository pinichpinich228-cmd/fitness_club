import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { TokenResponse } from '../../types';
import { ClientRegisterPayload } from './types';
import { apiError } from './utils';
import './client.css';

interface RegisterResponse {
  access_token: string;
  role: string;
  user_id: number;
  name: string;
}

type Mode = 'register' | 'login';

const emptyForm: ClientRegisterPayload = {
  first_name: '',
  last_name: '',
  middle_name: '',
  email: '',
  phone: '',
  password: '',
  birth_date: '',
  gender: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
};

interface ClientAuthPageProps {
  mode: Mode;
}

export const ClientAuthPage: React.FC<ClientAuthPageProps> = ({ mode }) => {
  const navigate = useNavigate();
  const [form, setForm] = useState<ClientRegisterPayload>(emptyForm);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const setField = (field: keyof ClientRegisterPayload, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const completeAuth = (token: string) => {
    localStorage.setItem('pf_access_token', token);
    window.location.replace('/client');
  };

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await api.post<RegisterResponse>('/client-portal/register', {
        ...form,
        middle_name: form.middle_name || null,
        birth_date: form.birth_date || null,
        gender: form.gender || null,
        emergency_contact_name: form.emergency_contact_name || null,
        emergency_contact_phone: form.emergency_contact_phone || null,
      });
      completeAuth(response.data.access_token);
    } catch (err) {
      setError(apiError(err, 'Не удалось зарегистрироваться. Проверьте данные и попробуйте снова.'));
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await api.post<TokenResponse>('/auth/login-json', {
        email: loginEmail,
        password: loginPassword,
      });
      if (response.data.role !== 'CLIENT') {
        setError('Этот аккаунт не является клиентским. Войдите под ролью администратора.');
        return;
      }
      completeAuth(response.data.access_token);
    } catch (err) {
      setError(apiError(err, 'Не удалось войти. Проверьте email и пароль.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="client-app">
      <div className="client-auth">
        <div className="client-auth-card">
          <div className="client-auth-topbar">
            <Link to="/" className="client-link" style={{ fontSize: 13 }}>← На главную</Link>
          </div>
          <div className="client-auth-head">
            <div className="client-brand" style={{ justifyContent: 'center' }}>
              <span className="client-brand-mark">PF</span>
            </div>
            <h1>
              {mode === 'register' ? (
                <>Регистрация <em className="pf-editorial-italic">клиента</em></>
              ) : (
                <>Вход в <em className="pf-editorial-italic">личный кабинет</em></>
              )}
            </h1>
            <p>
              {mode === 'register'
                ? 'Создайте аккаунт, чтобы записываться на тренировки и управлять абонементом'
                : 'Рады видеть вас снова — продолжим с того места, где вы остановились'}
            </p>
          </div>

          {error && <div className="client-error" style={{ marginBottom: 16 }}>{error}</div>}

          {mode === 'register' ? (
            <form className="client-form" onSubmit={handleRegister}>
              <div className="client-form-row">
                <div className="client-field">
                  <label className="client-label" htmlFor="first_name">Имя *</label>
                  <input
                    id="first_name"
                    className="client-input"
                    value={form.first_name}
                    onChange={(e) => setField('first_name', e.target.value)}
                    required
                  />
                </div>
                <div className="client-field">
                  <label className="client-label" htmlFor="last_name">Фамилия *</label>
                  <input
                    id="last_name"
                    className="client-input"
                    value={form.last_name}
                    onChange={(e) => setField('last_name', e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="client-field">
                <label className="client-label" htmlFor="middle_name">Отчество</label>
                <input
                  id="middle_name"
                  className="client-input"
                  value={form.middle_name}
                  onChange={(e) => setField('middle_name', e.target.value)}
                />
              </div>

              <div className="client-form-row">
                <div className="client-field">
                  <label className="client-label" htmlFor="email">Email *</label>
                  <input
                    id="email"
                    type="email"
                    className="client-input"
                    value={form.email}
                    onChange={(e) => setField('email', e.target.value)}
                    required
                  />
                </div>
                <div className="client-field">
                  <label className="client-label" htmlFor="phone">Телефон *</label>
                  <input
                    id="phone"
                    type="tel"
                    className="client-input"
                    placeholder="+7 999 000-00-00"
                    value={form.phone}
                    onChange={(e) => setField('phone', e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="client-form-row">
                <div className="client-field">
                  <label className="client-label" htmlFor="password">Пароль *</label>
                  <input
                    id="password"
                    type="password"
                    className="client-input"
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setField('password', e.target.value)}
                    required
                  />
                </div>
                <div className="client-field">
                  <label className="client-label" htmlFor="birth_date">Дата рождения</label>
                  <input
                    id="birth_date"
                    type="date"
                    className="client-input"
                    value={form.birth_date}
                    onChange={(e) => setField('birth_date', e.target.value)}
                  />
                </div>
              </div>

              <div className="client-field">
                <label className="client-label" htmlFor="gender">Пол</label>
                <select
                  id="gender"
                  className="client-select"
                  value={form.gender}
                  onChange={(e) => setField('gender', e.target.value)}
                >
                  <option value="">Не указан</option>
                  <option value="MALE">Мужской</option>
                  <option value="FEMALE">Женский</option>
                  <option value="OTHER">Другое</option>
                </select>
              </div>

              <div className="client-form-row">
                <div className="client-field">
                  <label className="client-label" htmlFor="emergency_name">Контакт в чрезвычайной ситуации</label>
                  <input
                    id="emergency_name"
                    className="client-input"
                    value={form.emergency_contact_name}
                    onChange={(e) => setField('emergency_contact_name', e.target.value)}
                  />
                </div>
                <div className="client-field">
                  <label className="client-label" htmlFor="emergency_phone">Телефон контакта</label>
                  <input
                    id="emergency_phone"
                    className="client-input"
                    value={form.emergency_contact_phone}
                    onChange={(e) => setField('emergency_contact_phone', e.target.value)}
                  />
                </div>
              </div>

              <button type="submit" className="client-btn client-btn-primary" disabled={loading}>
                {loading ? 'Создаём аккаунт…' : 'Зарегистрироваться и войти'}
              </button>
            </form>
          ) : (
            <form className="client-form" onSubmit={handleLogin}>
              <div className="client-field">
                <label className="client-label" htmlFor="login-email">Email</label>
                <input
                  id="login-email"
                  type="email"
                  className="client-input"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="i.petrov@gmail.com"
                  required
                />
              </div>
              <div className="client-field">
                <label className="client-label" htmlFor="login-password">Пароль</label>
                <input
                  id="login-password"
                  type="password"
                  className="client-input"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="client123"
                  required
                />
              </div>
              <button type="submit" className="client-btn client-btn-primary" disabled={loading}>
                {loading ? 'Входим…' : 'Войти в личный кабинет'}
              </button>

              <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--pf-line)' }}>
                <div className="client-card-subtitle" style={{ textAlign: 'center', marginBottom: 10 }}>
                  Быстрый вход (демо-аккаунты)
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="client-btn client-btn-outline client-btn-small"
                    onClick={() => {
                      setLoginEmail('i.petrov@gmail.com');
                      setLoginPassword('client123');
                    }}
                  >
                    Иван Петров
                  </button>
                  <button
                    type="button"
                    className="client-btn client-btn-outline client-btn-small"
                    onClick={() => {
                      setLoginEmail('a.sidorova@yandex.ru');
                      setLoginPassword('client123');
                    }}
                  >
                    Анна Сидорова
                  </button>
                  <button
                    type="button"
                    className="client-btn client-btn-outline client-btn-small"
                    onClick={() => {
                      setLoginEmail('s.morozov@mail.ru');
                      setLoginPassword('client123');
                    }}
                  >
                    Сергей Морозов
                  </button>
                  <button
                    type="button"
                    className="client-btn client-btn-outline client-btn-small"
                    onClick={() => {
                      setLoginEmail('m.sidorov.child@yandex.ru');
                      setLoginPassword('client123');
                    }}
                  >
                    Михаил (ребёнок)
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="client-auth-switch">
            {mode === 'register' ? 'Уже есть аккаунт? ' : 'Нет аккаунта? '}
            <button
              type="button"
              className="client-link"
              onClick={() => navigate(mode === 'register' ? '/client/login' : '/client/register')}
            >
              {mode === 'register' ? 'Войти' : 'Зарегистрироваться'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ClientRegisterPage: React.FC = () => <ClientAuthPage mode="register" />;
export const ClientLoginPage: React.FC = () => <ClientAuthPage mode="login" />;

export default ClientAuthPage;