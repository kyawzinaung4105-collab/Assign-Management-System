import assert from 'node:assert/strict';
import { buildAttendanceRows, daysInEmploymentMonth, getAttendanceCategories } from '../src/utils/attendanceUtils.ts';
import type { Employee, LeaveEntry } from '../src/types/index.ts';

const staff: Employee = {
  id: 'e1', employee_code: '001', name: 'Mya Thet Lael', join_date: null,
  leave_date: null, exit_reason: null, is_active: true, sort_order: 0,
};
const leave = (date: string, category: string, duration: 'Full' | 'Half' = 'Full'): LeaveEntry => ({
  id: `${date}-${category}`, employee_id: 'e1', date, leave_type: 'Leave',
  leave_category: category, duration, half_day: duration === 'Half' ? 'Morning' : null,
});

const row = buildAttendanceRows([staff], [
  leave('2027-01-04', 'Annual Leave'),
  leave('2027-01-05', 'Medical Leave (Approval)'),
  leave('2027-01-06', 'Casual Leave'),
  leave('2027-01-07', 'Medical Leave', 'Half'),
  leave('2027-02-01', 'Unpaid Leave'),
], 2027, 0)[0];

assert.equal(row.annualLeave, 1);
assert.equal(row.approvedMedicalLeave, 1);
assert.equal(row.casualLeave, 1);
assert.equal(row.medicalLeave, 0.5);
assert.equal(row.totalLeave, 3.5);
assert.equal(row.totalDays, 31);
assert.equal(row.presentDays, 27.5);
assert.equal(row.attendancePercent, 95, 'AL and Approved ML are excluded from denominator; other leaves reduce attendance');
assert.ok(getAttendanceCategories([leave('2027-01-08', 'Birthday Leave')]).includes('Birthday Leave'), 'Saved custom leave categories should automatically appear as attendance columns');
assert.equal(daysInEmploymentMonth({ ...staff, join_date: '2027-01-10', leave_date: '2027-01-20' }, 2027, 0), 11);
assert.equal(buildAttendanceRows([{ ...staff, join_date: '2027-02-01' }], [], 2027, 0).length, 0);

console.log('attendance tests passed');
