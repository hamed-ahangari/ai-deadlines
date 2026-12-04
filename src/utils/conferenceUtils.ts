import type { Conference } from '../types/conference';
import { parseDeadlineToUtc } from './dateUtils';
import { getPrimaryDeadline } from './deadlineUtils';

/**
 * Format `city, country` for compact display (deduplicating city-states like Singapore).
 */
export function getCityCountry(
  conference: { city?: string | null; country?: string | null }
): string {
  const parts = [conference.city, conference.country].filter(
    (part): part is string => Boolean(part)
  );
  return Array.from(new Set(parts)).join(', ');
}

/**
 * Format full location preferring `venue`, then `city, country`.
 */
export function getLocationString(
  conference: { venue?: string | null; city?: string | null; country?: string | null },
  fallback = ''
): string {
  if (conference.venue) {
    return conference.venue;
  }
  return getCityCountry(conference) || fallback;
}

/**
 * Sort conferences by their primary deadline (next upcoming or most recent past).
 */
export function sortConferencesByDeadline(conferences: Conference[]): Conference[] {
  const now = new Date();
  const withTime = conferences.map((conf) => {
    const primary = getPrimaryDeadline(conf, now);
    const utc = primary
      ? parseDeadlineToUtc(primary.date, primary.timezone || conf.timezone)
      : null;
    return {
      conf,
      timestamp: utc ? utc.getTime() : null,
    };
  });

  withTime.sort((a, b) => {
    if (a.timestamp === null && b.timestamp === null) return 0;
    if (a.timestamp === null) return 1;
    if (b.timestamp === null) return -1;
    return a.timestamp - b.timestamp;
  });

  return withTime.map((entry) => entry.conf);
}
