import type { Conference } from '../types/conference';
import { parseDeadlineToUtc } from './dateUtils';
import { getPrimaryDeadline } from './deadlineUtils';

/**
 * Format `city, country` for compact display.
 */
export function getCityCountry(
  conference: Pick<Conference, 'city' | 'country'>
): string {
  return [conference.city, conference.country].filter(Boolean).join(', ');
}

/**
 * Format full location preferring `venue`, then `city, country`.
 */
export function getLocationString(
  conference: Pick<Conference, 'venue' | 'city' | 'country'>,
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
