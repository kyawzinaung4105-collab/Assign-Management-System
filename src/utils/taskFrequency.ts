import type { DailyAssignment, Employee, LeaveEntry } from '../types';
import { HALF_DAY_UNITS, leaveDurationUnits } from './leaveUtils';

export interface TaskFrequencyTotals {
  counts: Map<string, number>;
  leaveCount: number;
  workingDays: number;
}

export function getEmployeeFrequencyDateKeys(
  employee: Pick<Employee, 'join_date' | 'leave_date'>,
  dateKeys: ReadonlySet<string>,
): Set<string> {
  return new Set([...dateKeys].filter(date =>
    (!employee.join_date || date >= employee.join_date) &&
    (!employee.leave_date || date <= employee.leave_date),
  ));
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
  const workedDates = new Set<string>();
  for (const assignment of assignments) {
    if (assignment.employee_id !== employeeId || !dateKeys.has(assignment.date)) continue;

    const currentCount = counts.get(assignment.task_type_id);
    if (currentCount === undefined) continue;

    const leaveDuration = durationByDate.get(assignment.date);
    if (leaveDuration === 'Full') continue;
    counts.set(assignment.task_type_id, currentCount + (leaveDuration === 'Half' ? HALF_DAY_UNITS : 1));
    workedDates.add(assignment.date);
  }

  const leaveCount = employeeLeaves
    .filter(entry => entry.leave_type === 'Leave')
    .reduce((total, entry) => total + leaveDurationUnits(entry), 0);
  // Working Day counts every day the employee came to work as one full day.
  // A half-day leave still counts as a working day; only full-day leave or
  // full-day training removes the day from this total.
  const workingDays = workedDates.size;

  return { counts, leaveCount, workingDays };
}
