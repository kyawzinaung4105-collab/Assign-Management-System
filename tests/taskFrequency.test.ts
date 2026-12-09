import assert from 'node:assert/strict';
import { calculateTaskFrequencyTotals } from '../src/utils/taskFrequency.ts';
import type { DailyAssignment, LeaveEntry } from '../src/types/index.ts';

const assignment = (date: string, employee_id: string, task_type_id: string): DailyAssignment => ({
  id: `${date}-${employee_id}`,
  date,
  employee_id,
  task_type_id,
  is_manual: false,
});

const leave = (date: string, employee_id: string, duration: 'Full' | 'Half'): LeaveEntry => ({
  id: `${date}-${employee_id}`,
  date,
  employee_id,
  leave_type: 'Leave',
  leave_category: null,
  duration,
  half_day: duration === 'Half' ? 'Morning' : null,
});

const totals = calculateTaskFrequencyTotals(
  'e1',
  ['t1', 't2'],
  [
    assignment('2027-01-04', 'e1', 't1'),
    assignment('2027-01-05', 'e1', 't1'),
    assignment('2027-01-06', 'e1', 't2'),
    assignment('2027-01-05', 'e2', 't2'),
    assignment('2027-01-07', 'e1', 't2'),
  ],
  [
    leave('2027-01-04', 'e1', 'Full'),
    leave('2027-01-05', 'e1', 'Half'),
  ],
  new Set(['2027-01-04', '2027-01-05', '2027-01-06']),
);

assert.equal(totals.counts.get('t1'), 0.5, 'Half Leave must weight that assigned task as 0.5 and exclude a Full Leave assignment');
assert.equal(totals.counts.get('t2'), 1, 'assignments outside the selected employee or period must not count');
assert.equal(totals.leaveCount, 1.5, 'Leave totals must count a full day as 1 and a half day as 0.5');
assert.equal(totals.workingDays, 1.5, 'Working Day must equal weighted task frequency');

console.log('task frequency tests passed');
