import type { DailyAssignment, LeaveEntry } from '../types';
import { HALF_DAY_UNITS, leaveDurationUnits } from './leaveUtils';

export interface TaskFrequencyTotals {
  counts: Map<string, number>;
  leaveCount: number;
  workingDays: number;
}

export function calculateTaskFrequencyTotals(
  employeeId: string,
  taskTypeIds: string[],
  assignments: DailyAssignment[],
  leaveEntries: LeaveEntry[],
  dateKeys: ReadonlySet<string>,
): TaskFrequencyTotals {
  const employeeLeaves = leaveEntries.filter(entry =>
    entry.employee_id === employeeId && dateKeys.has(entry.date),
  );
  const durationByDate = new Map<string, LeaveEntry['duration']>();

  for (const entry of employeeLeaves) {
    const currentDuration = durationByDate.get(entry.date);
    if (currentDuration === undefined || entry.duration === 'Full') {
      durationByDate.set(entry.date, entry.duration);
    }
  }

  const counts = new Map(taskTypeIds.map(taskTypeId => [taskTypeId, 0]));
  for (const assignment of assignments) {
    if (assignment.employee_id !== employeeId || !dateKeys.has(assignment.date)) continue;

    const currentCount = counts.get(assignment.task_type_id);
    if (currentCount === undefined) continue;

    const leaveDuration = durationByDate.get(assignment.date);
    if (leaveDuration === 'Full') continue;
    counts.set(assignment.task_type_id, currentCount + (leaveDuration === 'Half' ? HALF_DAY_UNITS : 1));
  }

  const leaveCount = employeeLeaves
    .filter(entry => entry.leave_type === 'Leave')
    .reduce((total, entry) => total + leaveDurationUnits(entry), 0);
  const workingDays = [...counts.values()].reduce((total, count) => total + count, 0);

  return { counts, leaveCount, workingDays };
}
