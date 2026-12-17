import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { Facility } from '../../types';
import { clubFallbackPhoto, apiError } from './utils';
import './client.css';

interface City {
  id: number;
  name: string;
}

interface ClubCard {
  id: number;
  name: string;
  city_name?: string | null;
  address: string;
  phone: string;
  email: string;
  opening_hours: string;
  description?: string | null;
  main_photo_url?: string | null;
  facilities: Array<{ id: number; name: string; icon?: string | null }>;
  rooms: Array<{ id: number; name: string; capacity: number }>;
}

export const ClientClubs: React.FC = () => {
  const [clubs, setClubs] = useState<ClubCard[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [cityId, setCityId] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.get<City[]>('/clubs/cities'),
      api.get<Facility[]>('/clubs/facilities'),
    ])
      .then(([citiesRes, facilitiesRes]) => {
        if (!mounted) return;
        setCities(citiesRes.data);
        setFacilities(facilitiesRes.data);
      })
      .catch((err) => { if (mounted) setError(apiError(err, 'Не удалось загрузить справочники.')); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (cityId) params.set('city_id', cityId);
    if (facilityId) params.set('facility_id', facilityId);
    if (search.trim()) params.set('search', search.trim());

    api.get<ClubCard[]>(`/client-portal/clubs?${params.toString()}`)
      .then((response) => { if (mounted) setClubs(response.data); })
      .catch((err) => { if (mounted) setError(apiError(err, 'Не удалось загрузить клубы.')); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [cityId, facilityId, search]);

  const totalRooms = useMemo(() => clubs.reduce((sum, club) => sum + club.rooms.length, 0), [clubs]);

  return (
    <div className="client-container">
      <div className="client-page-head">
        <div>
          <span className="client-eyebrow">Локации и инфраструктура</span>
          <h1>
            Клубы <em className="pf-editorial-italic">сети</em>
          </h1>
          <p>Выберите город и инфраструктуру, чтобы найти подходящий клуб</p>
        </div>
        <span className="client-chip client-chip-sky">Найдено: {clubs.length}</span>
      </div>

      {error && <div className="client-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="client-card client-card-flat">
        <div className="client-inline-form">
          <div className="client-field">
            <label className="client-label" htmlFor="club-city">Город</label>
            <select id="club-city" className="client-select" value={cityId} onChange={(e) => setCityId(e.target.value)}>
              <option value="">Все города</option>
              {cities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
            </select>
          </div>
          <div className="client-field">
            <label className="client-label" htmlFor="club-facility">Инфраструктура</label>
            <select id="club-facility" className="client-select" value={facilityId} onChange={(e) => setFacilityId(e.target.value)}>
              <option value="">Любая</option>
              {facilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.name}</option>)}
            </select>
          </div>
          <div className="client-field">
            <label className="client-label" htmlFor="club-search">Поиск</label>
            <input id="club-search" className="client-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Название или адрес" />
          </div>
          <div className="client-card-subtitle">Залов в выборке: {totalRooms}</div>
        </div>
      </div>

      <div className="client-section-gap">
        {loading ? (
          <div className="client-card client-loading">Подбираем клубы…</div>
        ) : clubs.length === 0 ? (
          <div className="client-empty">По вашим фильтрам клубов не найдено. Попробуйте изменить условия.</div>
        ) : (
          <div className="client-grid client-grid-2">
            {clubs.map((club) => (
              <div className="client-card" key={club.id}>
                <img
                  className="client-club-photo"
                  src={club.main_photo_url || clubFallbackPhoto(club.id)}
                  alt={club.name}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = clubFallbackPhoto(club.id);
                  }}
                />
                <div className="client-card-head" style={{ marginTop: 16 }}>
                  <div>
                    <h2 className="client-card-title">{club.name}</h2>
                    <p className="client-card-subtitle">{club.city_name} · {club.address}</p>
                  </div>
                </div>
                {club.description && <p className="client-card-subtitle" style={{ lineHeight: 1.6 }}>{club.description}</p>}
                <div className="client-badge-row" style={{ margin: '14px 0' }}>
                  {club.facilities.map((facility) => (
                    <span className="client-chip client-chip-muted" key={facility.id}>{facility.name}</span>
                  ))}
                </div>
                <div className="client-list-meta">
                  <span>{club.opening_hours}</span>
                  <span>{club.phone}</span>
                  <span>{club.email}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientClubs;