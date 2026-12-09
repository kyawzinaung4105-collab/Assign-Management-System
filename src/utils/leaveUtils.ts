import type { LeaveEntry } from '../types';

export const HALF_DAY_UNITS = 0.5;

/**
 * A half-day leave/training record counts as 0.5 of a working day.
 * Full-day records count as 1.0. The same weighting is used by the
 * task frequency table and the leave list so every screen agrees.
 */
export function leaveDurationUnits(entry: Pick<LeaveEntry, 'duration'>): number {
  return entry.duration === 'Half' ? HALF_DAY_UNITS : 1;
}

export function sumLeaveUnits(entries: Array<Pick<LeaveEntry, 'duration'>>): number {
  return entries.reduce((total, entry) => total + leaveDurationUnits(entry), 0);
}

export function formatLeaveUnits(units: number): string {
  return Number.isInteger(units) ? String(units) : units.toFixed(1);
}
