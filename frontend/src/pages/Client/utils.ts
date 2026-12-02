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