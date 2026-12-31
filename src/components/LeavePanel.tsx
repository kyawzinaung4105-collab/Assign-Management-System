import { useMemo, useState } from 'react';
import { Plus, Trash2, Calendar, Pencil, Download } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Employee, LeaveEntry, PublicHoliday, WorkingWeekendDay } from '@/types';
import { formatLeaveUnits, sumLeaveUnits } from '@/utils/leaveUtils';
import AddLeaveModal from './AddLeaveModal';
import EditLeaveModal from './EditLeaveModal';

interface LeaveGroup {
  key: string;
  employeeId: string;
  employeeName: string;
  leaveType: LeaveEntry['leave_type'];
  leaveCategory: string | null;
  duration: LeaveEntry['duration'];
  halfDay: LeaveEntry['half_day'];
  entries: LeaveEntry[];
  from: string;
  to: string;
}

interface Props {
  employees: Employee[];
  leaveEntries: LeaveEntry[];
  holidays: PublicHoliday[];
  workingWeekendDays: WorkingWeekendDay[];
  onRefetch: () => void;
  canEdit: boolean;
}

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00`);
}

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isExcludedDate(date: string, holidayDates: Set<string>, workingWeekendDates: Set<string>): boolean {
  if (holidayDates.has(date)) return true;
  if (workingWeekendDates.has(date)) return false;
  const day = parseDate(date).getDay();
  return day === 0 || day === 6;
}

function isNextWorkingDay(previous: string, current: string, holidayDates: Set<string>, workingWeekendDates: Set<string>): boolean {
  const next = parseDate(previous);
  next.setDate(next.getDate() + 1);
  while (isExcludedDate(dateKey(next), holidayDates, workingWeekendDates)) next.setDate(next.getDate() + 1);
  return dateKey(next) === current;
}

function formatDate(date: string): string {
  return parseDate(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function LeavePanel({ employees, leaveEntries, holidays, workingWeekendDays, onRefetch, canEdit }: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<LeaveEntry | null>(null);
  const [filterEmp, setFilterEmp] = useState('');

  const empMap = useMemo(() => new Map(employees.map(employee => [employee.id, employee.name])), [employees]);
  const holidayDates = useMemo(() => new Set(holidays.map(holiday => holiday.date)), [holidays]);
  const workingWeekendDates = useMemo(() => new Set(workingWeekendDays.map(day => day.date)), [workingWeekendDays]);

  const groups = useMemo<LeaveGroup[]>(() => {
    const eligible = leaveEntries
      .filter(entry => !filterEmp || entry.employee_id === filterEmp)
      .filter(entry => !isExcludedDate(entry.date, holidayDates, workingWeekendDates))
      .sort((a, b) => a.date.localeCompare(b.date));
    const grouped = new Map<string, LeaveGroup[]>();

    for (const entry of eligible) {
      const key = [entry.employee_id, entry.leave_type, entry.leave_category ?? '', entry.duration, entry.half_day ?? ''].join('|');
      const employeeGroups = grouped.get(key) ?? [];
      const current = employeeGroups[employeeGroups.length - 1];
      if (current && isNextWorkingDay(current.to, entry.date, holidayDates, workingWeekendDates)) {
        current.entries.push(entry);
        current.to = entry.date;
      } else {
        employeeGroups.push({
          key: `${key}|${entry.date}`,
          employeeId: entry.employee_id,
          employeeName: empMap.get(entry.employee_id) ?? 'Unknown',
          leaveType: entry.leave_type,
          leaveCategory: entry.leave_category,
          duration: entry.duration,
          halfDay: entry.half_day,
          entries: [entry],
          from: entry.date,
          to: entry.date,
        });
      }
      grouped.set(key, employeeGroups);
    }

    return [...grouped.values()].flat().sort((a, b) => b.from.localeCompare(a.from));
  }, [leaveEntries, filterEmp, holidayDates, workingWeekendDates, empMap]);

  const handleDelete = async (ids: string[]) => {
    await supabase.from('leave_entries').delete().in('id', ids);
    onRefetch();
  };

  const handleExport = () => {
    if (!canEdit) return;
    const rows = [...groups].sort((a, b) => a.from.localeCompare(b.from));
    const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const header = ['Staff ID', 'Staff Name', 'Type', 'Leave Category', 'Start Date', 'End Date', 'Duration', 'Half Day', 'Days'];
    const lines = [
      header,
      ...rows.map(group => {
        const employee = employees.find(item => item.id === group.employeeId);
        return [
          employee?.employee_code ?? '',
          group.employeeName,
          group.leaveType,
          group.leaveType === 'Leave' ? group.leaveCategory ?? '' : '',
          group.from,
          group.to,
          group.duration,
          group.duration === 'Half' ? group.halfDay ?? '' : '',
          formatLeaveUnits(sumLeaveUnits(group.entries)),
        ];
      }),
    ].map(row => row.map(csvCell).join(','));
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `leave-training-${filterEmp || 'all-staff'}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (!canEdit) return (
    <div className="mx-auto max-w-4xl space-y-5 p-3 sm:p-6">
      <div><h2 className="mb-1 text-lg font-bold text-slate-800">Leave & Training</h2></div>
      <select value={filterEmp} onChange={event => setFilterEmp(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700 sm:w-auto"><option value="">All staff</option>{employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name}{employee.is_active ? '' : ' (Inactive)'}</option>)}</select>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-3"><h3 className="text-sm font-semibold text-slate-700">Leave periods</h3><span className="text-sm text-slate-500">{groups.length} periods</span></div>{groups.length === 0 ? <div className="py-10 text-center text-sm text-slate-400">No leave or training records.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead><tr className="border-b border-slate-100 text-left text-slate-500"><th className="px-5 py-3 font-semibold">Staff</th><th className="px-3 py-3 font-semibold">Type</th><th className="px-3 py-3 font-semibold">Date range</th><th className="px-3 py-3 font-semibold">Days</th></tr></thead><tbody>{groups.map(group => <tr key={group.key} className="border-b border-slate-50 last:border-0"><td className="px-5 py-3 font-medium text-slate-800">{group.employeeName}</td><td className="px-3 py-3">{group.leaveType === 'Leave' ? group.leaveCategory ?? 'Leave' : 'Training'}</td><td className="px-3 py-3 text-slate-700">{formatDate(group.from)}{group.from !== group.to ? ` – ${formatDate(group.to)}` : ''}<span className="block text-xs text-slate-500">{group.duration === 'Half' ? `Half day · ${group.halfDay}` : 'Full day'}</span></td><td className="px-3 py-3 font-semibold">{formatLeaveUnits(sumLeaveUnits(group.entries))}</td></tr>)}</tbody></table></div>}</div>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-6 space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-1">Leave & Training</h2>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <select value={filterEmp} onChange={event => setFilterEmp(event.target.value)} className="flex-1 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300">
          <option value="">All staff</option>
          {employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name}{employee.is_active ? '' : ' (Inactive)'}</option>)}
        </select>
        <button onClick={handleExport} className="w-full sm:w-auto justify-center flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"><Download size={15} />Export CSV</button>
        <button onClick={() => setShowAdd(true)} className="w-full sm:w-auto justify-center flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"><Plus size={15} />Add Leave / Training</button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-700">Leave periods</h3>
          <span className="text-sm text-slate-500">{groups.length} periods</span>
        </div>
        {groups.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-slate-400"><Calendar size={28} className="mb-2" /><p className="text-sm">No leave or training records.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead><tr className="border-b border-slate-100 text-left text-slate-500"><th className="px-5 py-3 font-semibold">Staff</th><th className="px-3 py-3 font-semibold">Type</th><th className="px-3 py-3 font-semibold">Date range</th><th className="px-3 py-3 font-semibold">Days</th><th className="px-5 py-3 text-right font-semibold">Actions</th></tr></thead>
              <tbody>{groups.map(group => (
                <tr key={group.key} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 transition-colors">
                  <td className="px-5 py-3 font-medium text-slate-800">{group.employeeName}</td>
                  <td className="px-3 py-3"><span className={`inline-flex items-center px-2.5 py-1 rounded-md text-sm font-semibold ${group.leaveType === 'Training' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>{group.leaveType === 'Leave' ? group.leaveCategory ?? 'Leave' : 'Training'}</span></td>
                  <td className="px-3 py-3 text-slate-700">{formatDate(group.from)}{group.from !== group.to ? ` – ${formatDate(group.to)}` : ''}<span className="block text-sm text-slate-500">{group.duration === 'Half' ? `Half day · ${group.halfDay}` : 'Full day'}</span></td>
                  <td className="px-3 py-3 font-semibold text-slate-800">{formatLeaveUnits(sumLeaveUnits(group.entries))}</td>
                  <td className="px-5 py-3"><div className="flex items-center justify-end gap-1"><button onClick={() => setEditing(group.entries[0])} title="Edit record" className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-600"><Pencil size={15} /></button><button onClick={() => handleDelete(group.entries.map(entry => entry.id))} title="Delete leave period" className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"><Trash2 size={15} /></button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      {showAdd && <AddLeaveModal employees={employees} holidays={holidays} workingWeekendDays={workingWeekendDays} onClose={() => setShowAdd(false)} onSaved={onRefetch} />}
      {editing && <EditLeaveModal employees={employees} entry={editing} onClose={() => setEditing(null)} onSaved={onRefetch} />}
    </div>
  );
}
