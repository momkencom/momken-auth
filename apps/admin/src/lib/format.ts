export type FormatLocale = 'en' | 'ar';

export function formatTimestamp(
  iso: string | null | undefined,
  locale: FormatLocale = 'en',
): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const intlLocale = locale === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US';
  return new Intl.DateTimeFormat(intlLocale, {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatRelativeTime(
  iso: string | null | undefined,
  locale: FormatLocale = 'en',
): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);
  const intlLocale = locale === 'ar' ? 'ar-SA-u-nu-latn' : 'en';
  const rtf = new Intl.RelativeTimeFormat(intlLocale, { numeric: 'auto' });

  if (absSeconds < 60) return rtf.format(diffSeconds, 'second');
  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) return rtf.format(diffMinutes, 'minute');
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) return rtf.format(diffHours, 'hour');
  const diffDays = Math.round(diffHours / 24);
  return rtf.format(diffDays, 'day');
}

export function truncateId(value: string, head = 8, tail = 4): string {
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function formatMetadataSummary(
  metadata: Record<string, unknown>,
): string {
  const entries = Object.entries(metadata);
  if (entries.length === 0) return '—';
  return entries
    .slice(0, 3)
    .map(([key, value]) => {
      if (value === null || value === undefined) return `${key}=null`;
      if (typeof value === 'object') return `${key}=…`;
      return `${key}=${String(value)}`;
    })
    .join(' · ');
}
