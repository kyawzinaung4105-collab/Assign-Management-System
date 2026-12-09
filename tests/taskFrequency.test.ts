import assert from 'node:assert/strict';
import { calculateTaskFrequencyTotals, getEmployeeFrequencyDateKeys } from '../src/utils/taskFrequency.ts';
import type { DailyAssignment, LeaveEntry } from '../src/types/index.ts';

const assignment = (date: string, employee_id: string, task_type_id: string): DailyAssignment => ({
  id: `${date}-${employee_id}`,
  date,
  employee_id,
  task_type_id,
  is_manual: false,
});

const leave = (
  date: string,
  employee_id: string,
  duration: 'Full' | 'Half',
  leave_type: LeaveEntry['leave_type'] = 'Leave',
): LeaveEntry => ({
  id: `${date}-${employee_id}`,
  date,
  employee_id,
  leave_type,
  leave_category: leave_type === 'Leave' ? 'Casual Leave' : null,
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
    assignment('2027-01-07', 'e1', 't2'),
    assignment('2027-01-08', 'e1', 't1'),
    assignment('2027-01-05', 'e2', 't2'),
  ],
  [
    leave('2027-01-04', 'e1', 'Full'),
    leave('2027-01-05', 'e1', 'Half'),
    leave('2027-01-07', 'e1', 'Full', 'Training'),
  ],
  new Set(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']),
);

assert.equal(
  totals.counts.get('t1'),
  0.5,
  'Half leave must weight that assigned task as 0.5 and exclude a full leave assignment',
);
assert.equal(
  totals.counts.get('t2'),
  1,
  'Training must block task counts and assignments outside the selected period must not count',
);
assert.equal(totals.leaveCount, 1.5, 'Leave count must count a full day as 1 and a half day as 0.5, excluding training');
assert.equal(
  totals.workingDays,
  2,
  'Working Day must count a half-day leave date as a full working day while full leave and training dates are excluded',
);

const formerEmployee = { join_date: '2027-01-01', leave_date: '2027-01-10' };
assert.deepEqual(
  [...getEmployeeFrequencyDateKeys(formerEmployee, new Set(['2027-01-01', '2027-01-10', '2027-01-11']))],
  ['2027-01-01', '2027-01-10'],
  'Former staff frequency should include dates through their final employment date only',
);
assert.equal(
  getEmployeeFrequencyDateKeys(formerEmployee, new Set(['2027-02-01', '2027-02-02'])).size,
  0,
  'Former staff should not have frequency rows in later months',
);

console.log('task frequency tests passed');
