const MYANMAR_LOCALE = 'my-MM-u-ca-gregory';

function localDate(value: Date | string): Date {
  if (value instanceof Date) return value;
  return new Date(`${value}T00:00:00`);
}

export function formatDateMy(value: Date | string): string {
  return new Intl.DateTimeFormat(MYANMAR_LOCALE, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(localDate(value));
}

export function formatLongDateMy(value: Date | string): string {
  return new Intl.DateTimeFormat(MYANMAR_LOCALE, {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(localDate(value));
}

export function formatShortDateMy(value: Date | string): string {
  return new Intl.DateTimeFormat(MYANMAR_LOCALE, {
    day: '2-digit',
    month: 'short',
  }).format(localDate(value));
}

export function formatMonthYearMy(value: Date | string): string {
  return new Intl.DateTimeFormat(MYANMAR_LOCALE, {
    month: 'long',
    year: 'numeric',
  }).format(localDate(value));
}

export function formatWeekdayMy(value: Date | string, style: 'short' | 'long' = 'short'): string {
  return new Intl.DateTimeFormat(MYANMAR_LOCALE, { weekday: style }).format(localDate(value));
}
