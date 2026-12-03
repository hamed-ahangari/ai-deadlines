import { parseISO, isValid } from 'date-fns';
import { zonedTimeToUtc } from 'date-fns-tz';

/**
 * Normalize conference timezone strings into IANA names or fixed UTC offsets
 * supported by date-fns-tz.
 */
export function normalizeTimezone(tz: string | undefined): string {
  if (!tz) return 'UTC';
  if (tz === 'AoE') return '-12:00';

  const gmtMatch = tz.match(/^GMT([+-])(\d+)$/);
  if (gmtMatch) {
    const [, sign, hours] = gmtMatch;
    return `${sign}${hours.padStart(2, '0')}:00`;
  }

  if (!tz.toUpperCase().startsWith('UTC') && !tz.toUpperCase().startsWith('GMT')) {
    return tz;
  }

  const utcMatch = tz.match(/^UTC([+-])(\d+)$/);
  if (utcMatch) {
    const [, sign, hours] = utcMatch;
    return `${sign}${hours.padStart(2, '0')}:00`;
  }

  if (tz === 'UTC+0' || tz === 'UTC-0' || tz === 'UTC+00' || tz === 'UTC-00') {
    return 'UTC';
  }

  return 'UTC';
}

/**
 * Parse a deadline date string in its conference/deadline timezone and return
 * the exact UTC instant as a JS Date, or null if missing/TBD/invalid.
 */
export function parseDeadlineToUtc(
  deadline: string | undefined,
  timezone: string | undefined
): Date | null {
  if (!deadline || deadline === 'TBD') {
    return null;
  }

  try {
    const parsedDate = parseISO(deadline);
    if (!isValid(parsedDate)) {
      return null;
    }

    const utcDate = zonedTimeToUtc(parsedDate, normalizeTimezone(timezone));
    return isValid(utcDate) ? utcDate : parsedDate;
  } catch {
    return null;
  }
}

/**
 * Parse a calendar date (`start` / `end` from YAML, which may be a quoted
 * string or an unquoted YAML Date parsed at UTC midnight) into a local-midnight Date.
 */
export function parseCalendarDate(value: string | Date | undefined): Date | null {
  if (!value || value === 'TBD') {
    return null;
  }

  if (value instanceof Date) {
    if (!isValid(value)) return null;
    return new Date(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  }

  if (typeof value !== 'string') {
    return null;
  }

  const parts = value.split('-');
  const normalized =
    parts.length === 3
      ? `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`
      : value;

  const parsed = parseISO(normalized);
  return isValid(parsed) ? parsed : null;
}
