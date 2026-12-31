import { useEffect, useMemo, useState } from 'react';
import { Download, UserCheck } from 'lucide-react';
import type { Employee, LeaveEntry } from '@/types';
import { formatLeaveUnits } from '@/utils/leaveUtils';
import { buildAttendanceRows, getAttendanceCategories } from '@/utils/attendanceUtils';
import { PLANNER_START_DATE } from '@/config/planner';

interface Props { employees: Employee[]; leaveEntries: LeaveEntry[]; canEdit: boolean }

function getInitialMonth(entries: LeaveEntry[]): string {
  const leaveDates = entries
    .filter(entry => entry.leave_type === 'Leave')
    .map(entry => entry.date)
    .sort();
  const latestLeaveDate = leaveDates[leaveDates.length - 1];
  if (latestLeaveDate && latestLeaveDate.slice(0, 7) >= PLANNER_START_DATE.slice(0, 7)) return latestLeaveDate.slice(0, 7);
  const now = new Date();
  const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return current < PLANNER_START_DATE.slice(0, 7) ? PLANNER_START_DATE.slice(0, 7) : current;
}

function csvCell(value: string | number): string { return `"${String(value).replace(/"/g, '""')}"`; }

function categoryLabel(category: string): string {
  const labels: Record<string, string> = {
    'Annual Leave': 'AL',
    'Casual Leave': 'CL',
    'Medical Leave (Approval)': 'ML (Approval)',
    'Medical Leave': 'ML',
    'Exam Leave': 'Exam Leave',
    'Unpaid Leave': 'LWP',
  };
  return labels[category] ?? category;
}

export default function AttendancePanel({ employees, leaveEntries, canEdit }: Props) {
  const [selectedMonth, setSelectedMonth] = useState(() => getInitialMonth(leaveEntries));
  const [monthManuallySelected, setMonthManuallySelected] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  useEffect(() => {
    if (!monthManuallySelected) setSelectedMonth(getInitialMonth(leaveEntries));
  }, [leaveEntries, monthManuallySelected]);

  const [yearText, monthText] = selectedMonth.split('-');
  const year = Number(yearText);
  const monthIndex = Number(monthText) - 1;
  const categories = useMemo(() => getAttendanceCategories(leaveEntries), [leaveEntries]);
  const rows = useMemo(() => buildAttendanceRows(employees, leaveEntries, year, monthIndex)
    .filter(row => !selectedEmployee || row.employee.id === selectedEmployee), [employees, leaveEntries, year, monthIndex, selectedEmployee]);

  const handleExport = () => {
    if (!canEdit) return;
    const headers = ['Name', 'Staff ID', ...categories.map(categoryLabel), 'Total Leave', 'Total Working Days', 'Present Days', 'Attendance %'];
    const lines = [headers, ...rows.map(row => [
      row.employee.name,
      row.employee.employee_code ?? '',
      ...categories.map(category => formatLeaveUnits(row.leaveByCategory[category] ?? 0)),
      formatLeaveUnits(row.totalLeave),
      formatLeaveUnits(row.totalDays),
      formatLeaveUnits(row.presentDays),
      `${row.attendancePercent}%`,
    ])].map(line => line.map(csvCell).join(','));
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `attendance-${selectedMonth}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 p-3 sm:p-6 lg:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.14em] text-[#75808a]"><UserCheck size={16} /> Monthly summary</div><h3 className="mt-1 text-xl font-semibold tracking-tight text-[#20252b]">Attendance</h3></div>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="flex-1 text-xs font-semibold uppercase tracking-wide text-[#68737c]">Month<input type="month" min={PLANNER_START_DATE.slice(0, 7)} value={selectedMonth} onChange={event => { setSelectedMonth(event.target.value); setMonthManuallySelected(true); }} className="mt-1.5 block w-full rounded-lg border border-[#dedbd5] bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal text-[#30373d]" /></label>
        <label className="flex-1 text-xs font-semibold uppercase tracking-wide text-[#68737c]">Staff<select value={selectedEmployee} onChange={event => setSelectedEmployee(event.target.value)} className="mt-1.5 block w-full rounded-lg border border-[#dedbd5] bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal text-[#30373d]"><option value="">All staff</option>{employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name}{employee.employee_code ? ` · ${employee.employee_code}` : ''}</option>)}</select></label>
        <button onClick={handleExport} disabled={!canEdit} title={!canEdit ? 'Sign in as an editor to export attendance data.' : undefined} className="self-end flex items-center justify-center gap-2 rounded-lg border border-[#dedbd5] bg-white px-4 py-2.5 text-sm font-medium text-[#434d56] transition-colors hover:bg-[#f7f5f1] disabled:cursor-not-allowed disabled:opacity-45"><Download size={15} />Export CSV</button>
      </div>
      <section className="overflow-hidden rounded-xl border border-[#e5ded4] bg-white">
        <div className="flex items-center justify-between border-b border-[#eee9e1] px-4 py-3 sm:px-5"><h4 className="text-sm font-semibold text-[#36404a]">Monthly attendance · {selectedMonth}</h4><span className="text-xs text-[#7a858d]">{rows.length} staff</span></div>
        {rows.length === 0 ? <div className="px-5 py-12 text-center text-sm text-[#8b969d]">No staff records for this month.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[1120px] text-sm"><thead><tr className="border-b border-[#eee9e1] bg-[#faf9f6] text-left text-xs uppercase tracking-wide text-[#75808a]"><th className="sticky left-0 z-10 bg-[#faf9f6] px-4 py-3 font-semibold">Name</th><th className="px-3 py-3 font-semibold">Staff ID</th>{categories.map(category => <th key={category} className="px-3 py-3 text-right font-semibold">{categoryLabel(category)}</th>)}<th className="px-3 py-3 text-right font-semibold">Total Leave</th><th className="px-3 py-3 text-right font-semibold">Total Working Days</th><th className="px-3 py-3 text-right font-semibold">Present Days</th><th className="px-4 py-3 text-right font-semibold">Attendance</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.employee.id} className="border-b border-[#f2eee8] last:border-0 hover:bg-[#fffaf5]"><td className="sticky left-0 bg-white px-4 py-3 font-semibold text-[#30373d]">{row.employee.name}</td><td className="px-3 py-3 text-[#5d6870]">{row.employee.employee_code || '—'}</td>{categories.map(category => <td key={category} className="px-3 py-3 text-right tabular-nums">{formatLeaveUnits(row.leaveByCategory[category] ?? 0)}</td>)}<td className="px-3 py-3 text-right font-semibold tabular-nums">{formatLeaveUnits(row.totalLeave)}</td><td className="px-3 py-3 text-right tabular-nums">{formatLeaveUnits(row.totalDays)}</td><td className="px-3 py-3 text-right tabular-nums">{formatLeaveUnits(row.presentDays)}</td><td className="px-4 py-3 text-right"><span className={`inline-flex min-w-14 justify-center rounded-full px-2.5 py-1 text-xs font-bold ${row.attendancePercent >= 95 ? 'bg-emerald-50 text-emerald-700' : row.attendancePercent >= 80 ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>{row.attendancePercent}%</span></td></tr>)}</tbody>
        </table></div>}
      </section>
    </div>
  );
}
