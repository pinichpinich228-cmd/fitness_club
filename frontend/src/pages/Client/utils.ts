export const apiError = (error: unknown, fallback: string): string => {
  const err = error as { response?: { data?: { detail?: unknown } }; message?: string };
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: string };
    if (first?.msg) return first.msg;
  }
  return err?.message || fallback;
};

export const formatDate = (value?: string | null): string => {
  if (!value) return '—';
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'long', year: 'numeric' });
};

export const formatDateTime = (value?: string | null): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatTime = (value?: string | null): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
};

export const formatMoney = (value?: number | null): string => {
  if (value === null || value === undefined) return '—';
  return `${new Intl.NumberFormat('ru-RU').format(value)} ₽`;
};

export const statusLabel = (status?: string | null): string => {
  const labels: Record<string, string> = {
    ACTIVE: 'Активен',
    FROZEN: 'Заморожен',
    EXPIRED: 'Истёк',
    CONFIRMED: 'Подтверждена',
    CANCELLED: 'Отменена',
    ATTENDED: 'Посещена',
    NO_SHOW: 'Не явка',
    SCHEDULED: 'Запланировано',
    COMPLETED: 'Завершено',
    WAITING: 'В листе ожидания',
    OFFERED: 'Место предложено',
    PENDING: 'На рассмотрении',
    TERMINATED: 'Отклонён',
    SUCCESS: 'Оплачено',
    REQUESTED: 'Заявка отправлена',
  };
  return labels[status || ''] || status || '—';
};

export const statusTone = (status?: string | null): string => {
  if (['ACTIVE', 'CONFIRMED', 'SUCCESS', 'SCHEDULED', 'COMPLETED', 'ATTENDED', 'OFFERED'].includes(status || '')) {
    return 'success';
  }
  if (['FROZEN', 'WAITING', 'PENDING', 'REQUESTED'].includes(status || '')) {
    return 'warning';
  }
  if (['CANCELLED', 'EXPIRED', 'NO_SHOW', 'TERMINATED'].includes(status || '')) {
    return 'danger';
  }
  return 'muted';
};

export const initials = (first: string, last: string): string =>
  `${first?.[0] || ''}${last?.[0] || ''}`.toUpperCase();

export const CLUB_FALLBACK_PHOTO = '/images/program-clubs.jpg';

const CLUB_FALLBACKS = [
  '/images/program-clubs.jpg',
  '/images/editorial-detail.jpg',
  '/images/program-trainers.jpg',
  '/images/cta-horizon.jpg',
];

export const clubFallbackPhoto = (clubId?: number): string =>
  CLUB_FALLBACKS[Math.abs((clubId || 1) - 1) % CLUB_FALLBACKS.length];

export const trainerFallbackAvatar = (fullName?: string | null): string => {
  const parts = (fullName || 'PF').trim().split(/\s+/);
  const chars = `${parts[0]?.[0] || 'P'}${parts[1]?.[0] || parts[0]?.[1] || 'F'}`.toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#D7E8F3"/><stop offset="100%" stop-color="#B9D5E8"/></linearGradient></defs><rect width="128" height="128" rx="28" fill="url(#g)"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Manrope, Arial, sans-serif" font-size="40" font-weight="700" fill="#1C4E6B">${chars}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};