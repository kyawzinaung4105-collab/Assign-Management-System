import type { Employee, LeaveEntry } from '../types';
import { leaveDurationUnits } from './leaveUtils';

export interface AttendanceRow {
  employee: Employee;
  annualLeave: number;
  casualLeave: number;
  approvedMedicalLeave: number;
  medicalLeave: number;
  examLeave: number;
  unpaidLeave: number;
  totalLeave: number;
  totalDays: number;
  presentDays: number;
  attendancePercent: number;
}

export function daysInEmploymentMonth(employee: Employee, year: number, monthIndex: number): number {
  const monthStart = new Date(year, monthIndex, 1);
  const monthEnd = new Date(year, monthIndex + 1, 0);
  const employedFrom = employee.join_date ? new Date(`${employee.join_date}T00:00:00`) : monthStart;
  const employedThrough = employee.leave_date ? new Date(`${employee.leave_date}T00:00:00`) : monthEnd;
  const start = employedFrom > monthStart ? employedFrom : monthStart;
  const end = employedThrough < monthEnd ? employedThrough : monthEnd;
  if (start > end) return 0;
  return Math.floor((Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) - Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / 86_400_000) + 1;
}

export function buildAttendanceRows(employees: Employee[], entries: LeaveEntry[], year: number, monthIndex: number): AttendanceRow[] {
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
  const entriesByEmployee = new Map<string, LeaveEntry[]>();
  for (const entry of entries) {
    if (entry.leave_type !== 'Leave' || !entry.leave_category || !entry.date.startsWith(monthPrefix)) continue;
    const inEmployment = employees.find(employee => employee.id === entry.employee_id);
    if (!inEmployment) continue;
    const list = entriesByEmployee.get(entry.employee_id) ?? [];
    list.push(entry);
    entriesByEmployee.set(entry.employee_id, list);
  }

  return employees
    .map(employee => {
      const totals = { annualLeave: 0, casualLeave: 0, approvedMedicalLeave: 0, medicalLeave: 0, examLeave: 0, unpaidLeave: 0, totalLeave: 0 };
      for (const entry of entriesByEmployee.get(employee.id) ?? []) {
        const units = leaveDurationUnits(entry);
        totals.totalLeave += units;
        switch (entry.leave_category) {
          case 'Annual Leave': totals.annualLeave += units; break;
          case 'Casual Leave': totals.casualLeave += units; break;
          case 'Medical Leave (Approval)': totals.approvedMedicalLeave += units; break;
          case 'Medical Leave': totals.medicalLeave += units; break;
          case 'Exam Leave': totals.examLeave += units; break;
          case 'Unpaid Leave': totals.unpaidLeave += units; break;
        }
      }
      const totalDays = daysInEmploymentMonth(employee, year, monthIndex);
      const excusedDays = Math.min(totalDays, totals.annualLeave + totals.approvedMedicalLeave);
      const attendanceDays = Math.max(0, totalDays - excusedDays);
      const countedAbsent = Math.max(0, totals.totalLeave - totals.annualLeave - totals.approvedMedicalLeave);
      const presentDays = Math.max(0, attendanceDays - countedAbsent);
      return {
        employee,
        ...totals,
        totalDays,
        presentDays,
        attendancePercent: attendanceDays === 0 ? 100 : Math.round((presentDays / attendanceDays) * 100),
      };
    })
    .filter(row => row.totalDays > 0)
    .sort((a, b) => a.employee.name.localeCompare(b.employee.name));
}
