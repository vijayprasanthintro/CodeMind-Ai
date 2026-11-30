export function formatNumber(value) {
  const number = Number(value) || 0;
  return new Intl.NumberFormat('en-US', { notation: number >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(number);
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (!value) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  return `${(value / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatDate(value, options = {}) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatRelativeTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  const ranges = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1]
  ];
  for (const [unit, secondsInUnit] of ranges) {
    if (Math.abs(seconds) >= secondsInUnit || unit === 'second') {
      return formatter.format(Math.round(seconds / secondsInUnit), unit);
    }
  }
  return 'just now';
}

export function truncate(value, length = 80) {
  const text = String(value || '');
  if (text.length <= length) return text;
  return `${text.slice(0, length - 1)}…`;
}

export function initials(name) {
  return String(name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${formatNumber(count)} ${Number(count) === 1 ? singular : plural}`;
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const body = error?.response?.data;
  if (body?.error?.details?.length) {
    return body.error.details.map((detail) => detail.message).join(' · ');
  }
  if (body?.error?.message) return body.error.message;
  if (body?.message) return body.message;
  if (error?.code === 'ECONNABORTED') return 'The request timed out. The AI provider may be slow — try again.';
  if (error?.message === 'Network Error') return 'Cannot reach the API. Check that the backend is running and VITE_API_URL is correct.';
  return error?.message || fallback;
}

export function getErrorCode(error) {
  return error?.response?.data?.error?.code || '';
}

export function shortPath(path, segments = 2) {
  const parts = String(path || '').split('/');
  if (parts.length <= segments + 1) return path;
  return `…/${parts.slice(-segments).join('/')}`;
}

export function percent(value, total) {
  if (!total) return 0;
  return Math.min(100, Math.round((value / total) * 100));
}

export function downloadTextFile(filename, content, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
