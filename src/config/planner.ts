export const PLANNER_START_DATE = '2027-01-01';

// Weekend is a normal call type in this application, not a calendar closure.
// Dates are closed only when they are explicitly listed in public_holidays.
export const PLANNER_POLICY = {
  oneAssignmentPerEmployeePerDate: true,
  weekendIsAssignable: true,
  fullDayLeaveIsUnavailable: true,
  preserveManualAssignments: true,
} as const;
