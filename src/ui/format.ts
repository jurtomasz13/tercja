export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function formatPercent(value: number | null): string {
  return value === null ? '-' : `${Math.round(value * 100)}%`;
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} godz. ${Math.round(minutes % 60)} min`;
}

const dateFormat = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function formatDateTime(timestamp: number): string {
  return dateFormat.format(timestamp);
}

/** A day key YYYY-MM-DD as "11.12". */
export function formatDay(day: string): string {
  return `${Number(day.slice(8))}.${day.slice(5, 7)}`;
}

/** Measures counted from 0, shown from 1: "takt 3" or "takty 3-4". */
export function formatMeasures(first: number, last: number): string {
  return first === last ? `takt ${first + 1}` : `takty ${first + 1}-${last + 1}`;
}

/** Polish noun after a number: 1 podejście, 2 podejścia, 5 podejść, 12 podejść, 22 podejścia. */
function countOf(count: number, one: string, few: string, many: string): string {
  const units = Math.abs(count) % 10;
  const tens = Math.abs(count) % 100;
  const form = Math.abs(count) === 1 ? one : units >= 2 && units <= 4 && (tens < 12 || tens > 14) ? few : many;
  return `${count} ${form}`;
}

export const formatDays = (count: number) => countOf(count, 'dzień', 'dni', 'dni');
export const formatAttempts = (count: number) => countOf(count, 'podejście', 'podejścia', 'podejść');
export const formatNotes = (count: number) => countOf(count, 'nuta', 'nuty', 'nut');
export const formatSemitones = (count: number) => countOf(count, 'półton', 'półtony', 'półtonów');

/** Sources send SPDX identifiers (shown as they are) or `public-domain`, which readers know in Polish. */
export function formatLicense(license?: string | null): string | null {
  return license === 'public-domain' ? 'domena publiczna' : (license ?? null);
}
