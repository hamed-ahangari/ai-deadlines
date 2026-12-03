import type { Conference } from '../types/conference';

/**
 * Gets all unique sorted countries from conferences data.
 */
export function getAllCountries(conferences: Conference[]): string[] {
  if (!Array.isArray(conferences)) return [];

  const countries = new Set<string>();

  for (const conf of conferences) {
    if (conf.country) {
      countries.add(conf.country);
    }
  }

  return Array.from(countries).sort();
}
