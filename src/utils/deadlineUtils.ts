import type { Conference, Deadline } from '../types/conference';
import { parseDeadlineToUtc } from './dateUtils';

interface DeadlineWithTimestamp {
  deadline: Deadline;
  timestamp: number | null;
}

function withTimestamps(
  deadlines: Deadline[],
  fallbackTimezone?: string
): DeadlineWithTimestamp[] {
  return deadlines.map((deadline) => {
    const utc = parseDeadlineToUtc(deadline.date, deadline.timezone || fallbackTimezone);
    return {
      deadline,
      timestamp: utc ? utc.getTime() : null,
    };
  });
}

/**
 * Get all deadlines for a conference, combining `deadlines[]` and legacy flat
 * fields, sorted chronologically.
 */
export function getAllDeadlines(conference: Conference): Deadline[] {
  const deadlines: Deadline[] = [];
  const seenTypes = new Set<string>();

  if (conference.deadlines && conference.deadlines.length > 0) {
    for (const deadline of conference.deadlines) {
      deadlines.push(deadline);
      seenTypes.add(deadline.type);
    }
  }

  const legacyFields: Array<{
    value: string | undefined;
    type: string;
    aliasTypes?: string[];
    label: string;
  }> = [
    { value: conference.abstract_deadline, type: 'abstract', label: 'Abstract Submission' },
    { value: conference.deadline, type: 'submission', label: 'Paper Submission' },
    { value: conference.review_release_date, type: 'review_release', label: 'Reviews Released' },
    { value: conference.rebuttal_period_end, type: 'rebuttal_end', label: 'Rebuttal Period End' },
    {
      value: conference.final_decision_date,
      type: 'final_decision',
      aliasTypes: ['notification'],
      label: 'Final Decision',
    },
  ];

  for (const field of legacyFields) {
    const alreadyPresent =
      seenTypes.has(field.type) ||
      (field.aliasTypes?.some((t) => seenTypes.has(t)) ?? false);
    if (field.value && !alreadyPresent) {
      deadlines.push({
        type: field.type,
        label: field.label,
        date: field.value,
        timezone: conference.timezone,
      });
    }
  }

  return withTimestamps(deadlines, conference.timezone)
    .sort((a, b) => {
      if (a.timestamp === null || b.timestamp === null) return 0;
      return a.timestamp - b.timestamp;
    })
    .map((entry) => entry.deadline);
}

/**
 * Get all upcoming deadlines sorted chronologically.
 */
export function getUpcomingDeadlines(
  conference: Conference,
  now: Date = new Date()
): Deadline[] {
  const nowMs = now.getTime();
  return withTimestamps(getAllDeadlines(conference), conference.timezone)
    .filter((entry): entry is { deadline: Deadline; timestamp: number } =>
      entry.timestamp !== null && entry.timestamp > nowMs
    )
    .sort((a, b) => a.timestamp - b.timestamp)
    .map((entry) => entry.deadline);
}

/**
 * Get the next upcoming deadline for a conference.
 */
export function getNextUpcomingDeadline(
  conference: Conference,
  now: Date = new Date()
): Deadline | null {
  const upcoming = getUpcomingDeadlines(conference, now);
  return upcoming.length > 0 ? upcoming[0] : null;
}

/**
 * Get the primary deadline for sorting purposes (next upcoming or most recent past).
 */
export function getPrimaryDeadline(
  conference: Conference,
  now: Date = new Date()
): Deadline | null {
  const nextDeadline = getNextUpcomingDeadline(conference, now);
  if (nextDeadline) {
    return nextDeadline;
  }

  const validPast = withTimestamps(getAllDeadlines(conference), conference.timezone)
    .filter((entry): entry is { deadline: Deadline; timestamp: number } => entry.timestamp !== null)
    .sort((a, b) => b.timestamp - a.timestamp);

  return validPast.length > 0 ? validPast[0].deadline : null;
}

/**
 * Check if a conference has any upcoming deadlines.
 */
export function hasUpcomingDeadlines(
  conference: Conference,
  now: Date = new Date()
): boolean {
  return getNextUpcomingDeadline(conference, now) !== null;
}

/**
 * Check if a conference has at least one submission deadline that hasn't passed yet.
 * Covers multi-round conferences (e.g. WACV Round 1 + Round 2).
 */
export function hasOpenSubmissions(
  conference: Conference,
  now: Date = new Date()
): boolean {
  const nowMs = now.getTime();
  return getAllDeadlines(conference).some((deadline) => {
    if (deadline.type !== 'submission') return false;
    const utc = parseDeadlineToUtc(deadline.date, deadline.timezone || conference.timezone);
    return utc !== null && utc.getTime() > nowMs;
  });
}

/**
 * Get the number of days remaining until a deadline (null if invalid/TBD).
 */
export function getDaysRemaining(
  deadline: Deadline,
  fallbackTimezone?: string,
  now: Date = new Date()
): number | null {
  const deadlineDate = parseDeadlineToUtc(
    deadline.date,
    deadline.timezone || fallbackTimezone
  );
  if (!deadlineDate) return null;

  const diff = deadlineDate.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

/**
 * Get the Tailwind color class for a countdown based on days remaining.
 */
export function getCountdownColorClass(daysRemaining: number | null): string {
  if (daysRemaining === null || daysRemaining <= 0) return 'text-neutral-600';
  if (daysRemaining <= 7) return 'text-red-600';
  if (daysRemaining <= 30) return 'text-orange-600';
  return 'text-green-600';
}
