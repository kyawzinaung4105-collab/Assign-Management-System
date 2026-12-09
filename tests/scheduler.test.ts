import assert from 'node:assert/strict';
import { autoAssignDate, InsufficientStaffError, TaskRotationError } from '../src/utils/scheduler.ts';
import type {
  DailyAssignment,
  DailyCallPlan,
  Employee,
  LeaveEntry,
  PublicHoliday,
  TaskType,
  WorkingWeekendDay,
} from '../src/types/index.ts';

const employees: Employee[] = [
  { id: 'e1', employee_code: 'E1', name: 'One', is_active: true, sort_order: 1 },
  { id: 'e2', employee_code: 'E2', name: 'Two', is_active: true, sort_order: 2 },
  { id: 'e3', employee_code: 'E3', name: 'Three', is_active: true, sort_order: 3 },
  { id: 'inactive', employee_code: 'E0', name: 'Inactive', is_active: false, sort_order: 0 },
];

const tasks: TaskType[] = [
  { id: 't1', name: 'Inbound', color: '#111111', is_active: true, sort_order: 1 },
  { id: 't2', name: 'Recall', color: '#222222', is_active: true, sort_order: 2 },
  { id: 'off', name: 'Inactive task', color: '#333333', is_active: false, sort_order: 0 },
];

const plan = (date: string, task_type_id: string, headcount = 1): DailyCallPlan => ({
  id: `${date}-${task_type_id}`,
  date,
  task_type_id,
  headcount,
});

const assignment = (date: string, employee_id: string, task_type_id: string, is_manual = false): DailyAssignment => ({
  id: `${date}-${employee_id}`,
  date,
  employee_id,
  task_type_id,
  is_manual,
});

const leave = (date: string, employee_id: string, duration: 'Full' | 'Half' = 'Full'): LeaveEntry => ({
  id: `${date}-${employee_id}`,
  date,
  employee_id,
  leave_type: 'Leave',
  leave_category: null,
  duration,
  half_day: duration === 'Half' ? 'Morning' : null,
});

const holiday = (date: string): PublicHoliday => ({ id: date, date, name: 'Holiday' });
const workingWeekendDay = (date: string): WorkingWeekendDay => ({ id: date, date, name: 'Working Saturday' });

function run(
  date: string,
  leaveEntries: LeaveEntry[] = [],
  existingAssignments: DailyAssignment[] = [],
  callPlans: DailyCallPlan[] = [plan(date, 't1')],
  holidays: PublicHoliday[] = [],
  workingWeekendDays: WorkingWeekendDay[] = [],
) {
  return autoAssignDate(
    date,
    employees,
    tasks,
    leaveEntries,
    existingAssignments,
    callPlans,
    holidays,
    workingWeekendDays,
    '2027-01-01',
  );
}

assert.deepEqual(run('2027-01-02'), [], 'ordinary Saturdays must remain closed');
assert.deepEqual(run('2027-01-03'), [], 'ordinary Sundays must remain closed');
assert.deepEqual(run('2027-01-01', [], [], [plan('2027-01-01', 't1')], [holiday('2027-01-01')]), [], 'public holidays must remain closed');
assert.equal(run('2027-01-02', [], [], [plan('2027-01-02', 't1')], [], [workingWeekendDay('2027-01-02')]).length, 1, 'enabled Saturdays must be assignable');
assert.equal(run('2027-01-03', [], [], [plan('2027-01-03', 't1')], [], [workingWeekendDay('2027-01-03')]).length, 1, 'enabled Sundays must be assignable');
assert.deepEqual(run('2026-12-31'), [], 'dates before the planner start must be rejected');

const leaveResults = run('2027-01-04', [leave('2027-01-04', 'e1')], [], [plan('2027-01-04', 't1', 2)]);
assert.deepEqual(leaveResults.map(result => result.employeeId).sort(), ['e2', 'e3'], 'full-day leave and inactive staff must be excluded');
assert.throws(
  () => run('2027-01-04', [leave('2027-01-04', 'e1')], [], [plan('2027-01-04', 't1', 3)]),
  /Insufficient staff/,
  'full-day leave must reduce capacity and block an over-capacity plan',
);

const headcountResults = run('2027-01-05', [], [], [plan('2027-01-05', 't1', 2), plan('2027-01-05', 't2', 1)]);
assert.equal(headcountResults.length, 3, 'headcounts must be fulfilled when enough staff are available');
assert.equal(new Set(headcountResults.map(result => result.employeeId)).size, 3, 'one employee must receive at most one task per day');
assert.deepEqual(
  headcountResults.map(result => result.taskTypeId).sort(),
  ['t1', 't1', 't2'],
  'only planned task headcounts may be assigned',
);
assert.throws(
  () => run('2027-01-05', [], [], [plan('2027-01-05', 't1', 3), plan('2027-01-05', 't2', 1)]),
  /Insufficient staff for 2027-01-05: 4 remaining slot\(s\), 3 available employee\(s\)/,
  'the scheduler must reject total requested headcount above available staff instead of silently leaving a slot unfilled',
);
const thirteenStaff: Employee[] = Array.from({ length: 13 }, (_, index) => ({
  id: `staff-${index + 1}`,
  employee_code: `S${index + 1}`,
  name: `Staff ${index + 1}`,
  is_active: true,
  sort_order: index + 1,
}));
assert.throws(
  () => autoAssignDate(
    '2027-01-05',
    thirteenStaff,
    tasks,
    [],
    [],
    [plan('2027-01-05', 't1', 7), plan('2027-01-05', 't2', 7)],
    [],
    [],
    '2027-01-01',
  ),
  error => error instanceof InsufficientStaffError && error.required === 14 && error.available === 13,
  '13 employees must not be automatically assigned a 14-person call plan',
);

const occupiedResults = run('2027-01-06', [], [assignment('2027-01-06', 'e1', 't2')], [plan('2027-01-06', 't1', 2)]);
assert.deepEqual(occupiedResults.map(result => result.employeeId).sort(), ['e2', 'e3'], 'existing assignments must reserve employees for that date');

const manualFulfillmentResults = run(
  '2027-01-06',
  [],
  [assignment('2027-01-06', 'e1', 't1', true)],
  [plan('2027-01-06', 't1', 2), plan('2027-01-06', 't2', 1)],
);
assert.deepEqual(
  manualFulfillmentResults.map(result => result.taskTypeId).sort(),
  ['t1', 't2'],
  'a manual assignment must reduce only its matching planned task type headcount',
);

const balancedResults = run(
  '2027-01-07',
  [],
  [assignment('2027-01-04', 'e1', 't1'), assignment('2027-01-04', 'e2', 't2')],
  [plan('2027-01-07', 't1', 1)],
);
assert.equal(balancedResults[0]?.employeeId, 'e3', 'the least-loaded employee must be preferred');

const afterManualResults = run(
  '2027-01-08',
  [],
  [assignment('2027-01-07', 'e1', 't1', true)],
  [plan('2027-01-08', 't1', 1)],
);
assert.equal(afterManualResults[0]?.employeeId, 'e2', 'a prior-day manual assignment must count toward next-day balancing');

const monthlyTaskResults = run(
  '2027-01-08',
  [],
  [assignment('2027-01-07', 'e1', 't1'), assignment('2027-01-07', 'e2', 't2')],
  [plan('2027-01-08', 't1', 1)],
);
assert.notEqual(monthlyTaskResults[0]?.employeeId, 'e1', 'monthly task gaps must be closed before repeating a task for the same employee');

const changedTaskResults = run(
  '2027-01-08',
  [],
  [assignment('2027-01-07', 'e1', 't2', true)],
  [plan('2027-01-08', 't2', 1)],
);
assert.notEqual(changedTaskResults[0]?.employeeId, 'e1', 'a manual Post-to-Miss change must count as Miss for monthly fairness');

const leaveAfterAssignmentResults = run(
  '2027-01-08',
  [leave('2027-01-07', 'e1')],
  [assignment('2027-01-07', 'e1', 't1')],
  [plan('2027-01-08', 't1', 1)],
);
assert.equal(leaveAfterAssignmentResults[0]?.employeeId, 'e1', 'an assignment on a later-added full-day leave must not count as completed work');

const noConsecutiveRepeatResults = run(
  '2027-01-08',
  [],
  [
    assignment('2027-01-07', 'e1', 't1'),
    assignment('2027-01-05', 'e2', 't1'),
    assignment('2027-01-06', 'e2', 't1'),
    assignment('2027-01-04', 'e3', 't1'),
    assignment('2027-01-05', 'e3', 't2'),
    assignment('2027-01-06', 'e3', 't2'),
  ],
  [plan('2027-01-08', 't1')],
);
assert.notEqual(noConsecutiveRepeatResults[0]?.employeeId, 'e1', 'the employee assigned this task yesterday must not receive it again today, even if their monthly count is lower');

const manualConsecutiveRepeatResults = run(
  '2027-01-08',
  [],
  [
    assignment('2027-01-07', 'e1', 't1'),
    assignment('2027-01-08', 'e1', 't1', true),
  ],
  [plan('2027-01-08', 't1', 2)],
);
assert.equal(manualConsecutiveRepeatResults.length, 1, 'a manual consecutive repeat must not block automatic assignment of the remaining task slot');
assert.notEqual(manualConsecutiveRepeatResults[0]?.employeeId, 'e1', 'automatic assignment must still avoid repeating a task for the same employee consecutively');

const allowedAfterOneDayGapResults = autoAssignDate(
  '2027-01-09',
  employees,
  tasks,
  [leave('2027-01-09', 'e2'), leave('2027-01-09', 'e3')],
  [assignment('2027-01-07', 'e1', 't1')],
  [plan('2027-01-09', 't1')],
  [],
  [workingWeekendDay('2027-01-09')],
  '2027-01-01',
);
assert.equal(allowedAfterOneDayGapResults[0]?.employeeId, 'e1', 'the same task may be assigned again after a full calendar day without that task');

assert.throws(
  () => run('2027-01-08', [], [
    assignment('2027-01-07', 'e1', 't1'),
    assignment('2027-01-07', 'e2', 't1'),
    assignment('2027-01-07', 'e3', 't1'),
  ], [plan('2027-01-08', 't1')]),
  TaskRotationError,
  'the scheduler must report a rotation conflict instead of assigning a task consecutively when no eligible employee is available',
);

const weeklyTaskBalanceResults = run(
  '2027-02-10',
  [],
  [
    assignment('2027-02-08', 'e1', 't1'),
    assignment('2027-02-02', 'e2', 't1'),
    assignment('2027-02-03', 'e2', 't2'),
    assignment('2027-02-04', 'e2', 't2'),
    assignment('2027-02-01', 'e3', 't1'),
    assignment('2027-02-02', 'e3', 't2'),
    assignment('2027-02-03', 'e3', 't2'),
    assignment('2027-02-05', 'e3', 't2'),
  ],
  [plan('2027-02-10', 't1')],
);
assert.equal(weeklyTaskBalanceResults[0]?.employeeId, 'e2', 'within-week task counts must be balanced before total workload or monthly task counts');

console.log('scheduler tests passed');
