import { useMemo, useState } from 'react';
import { Plus, Trash2, Calendar, Pencil } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Employee, LeaveEntry, PublicHoliday } from '@/types';
import AddLeaveModal from './AddLeaveModal';
import EditLeaveModal from './EditLeaveModal';
import { formatDateMy } from '@/utils/locale';
import { leaveCategoryLabel } from '@/utils/labels';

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
  onRefetch: () => void;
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

function isExcludedDate(date: string, holidayDates: Set<string>): boolean {
  const day = parseDate(date).getDay();
  return day === 0 || day === 6 || holidayDates.has(date);
}

function isNextWorkingDay(previous: string, current: string, holidayDates: Set<string>): boolean {
  const next = parseDate(previous);
  next.setDate(next.getDate() + 1);
  while (isExcludedDate(dateKey(next), holidayDates)) next.setDate(next.getDate() + 1);
  return dateKey(next) === current;
}

function formatDate(date: string): string {
  return formatDateMy(date);
}

export default function LeavePanel({ employees, leaveEntries, holidays, onRefetch }: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<LeaveEntry | null>(null);
  const [filterEmp, setFilterEmp] = useState('');

  const empMap = useMemo(() => new Map(employees.map(employee => [employee.id, employee.name])), [employees]);
  const holidayDates = useMemo(() => new Set(holidays.map(holiday => holiday.date)), [holidays]);

  const groups = useMemo<LeaveGroup[]>(() => {
    const eligible = leaveEntries
      .filter(entry => !filterEmp || entry.employee_id === filterEmp)
      .filter(entry => !isExcludedDate(entry.date, holidayDates))
      .sort((a, b) => a.date.localeCompare(b.date));
    const grouped = new Map<string, LeaveGroup[]>();

    for (const entry of eligible) {
      const key = [entry.employee_id, entry.leave_type, entry.leave_category ?? '', entry.duration, entry.half_day ?? ''].join('|');
      const employeeGroups = grouped.get(key) ?? [];
      const current = employeeGroups[employeeGroups.length - 1];
      if (current && isNextWorkingDay(current.to, entry.date, holidayDates)) {
        current.entries.push(entry);
        current.to = entry.date;
      } else {
        employeeGroups.push({
          key: `${key}|${entry.date}`,
          employeeId: entry.employee_id,
          employeeName: empMap.get(entry.employee_id) ?? 'အမည်မသိ',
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
  }, [leaveEntries, filterEmp, holidayDates, empMap]);

  const handleDelete = async (ids: string[]) => {
    const { error } = await supabase.from('leave_entries').delete().in('id', ids);
    if (error) window.alert('ခွင့်မှတ်တမ်းကို ဖျက်မရပါ။ ပြန်ကြိုးစားပါ။');
    onRefetch();
  };

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-6 space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-1">ခွင့်နှင့် သင်တန်း</h2>
        <p className="text-sm text-slate-500">ဆက်တိုက်ခွင့်ရက်များကို စာရင်းတစ်ကြောင်းတည်းအဖြစ် စုပြထားသည်။ ရုံးပိတ်ရက်နှင့် စနေ/တနင်္ဂနွေကို ခွင့်ရက်အရေအတွက်တွင် မထည့်ပါ။</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <select value={filterEmp} onChange={event => setFilterEmp(event.target.value)} className="flex-1 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300">
          <option value="">ဝန်ထမ်းအားလုံး</option>
          {employees.filter(employee => employee.is_active).map(employee => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
        </select>
        <button onClick={() => setShowAdd(true)} className="w-full sm:w-auto justify-center flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"><Plus size={15} />ခွင့် / သင်တန်း ထည့်ရန်</button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-700">ခွင့်ကာလများ</h3>
          <span className="text-sm text-slate-500">{groups.length} ကာလ</span>
        </div>
        {groups.length === 0 ? (
          <div className="flex flex-col items-center py-10 text-slate-400"><Calendar size={28} className="mb-2" /><p className="text-sm">ခွင့် သို့မဟုတ် သင်တန်းမှတ်တမ်း မရှိသေးပါ။</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead><tr className="border-b border-slate-100 text-left text-slate-500"><th className="px-5 py-3 font-semibold">ဝန်ထမ်း</th><th className="px-3 py-3 font-semibold">အမျိုးအစား</th><th className="px-3 py-3 font-semibold">ရက်အပိုင်းအခြား</th><th className="px-3 py-3 font-semibold">ရက်အရေအတွက်</th><th className="px-5 py-3 text-right font-semibold">လုပ်ဆောင်ချက်</th></tr></thead>
              <tbody>{groups.map(group => (
                <tr key={group.key} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 transition-colors">
                  <td className="px-5 py-3 font-medium text-slate-800">{group.employeeName}</td>
                  <td className="px-3 py-3"><span className={`inline-flex items-center px-2.5 py-1 rounded-md text-sm font-semibold ${group.leaveType === 'Training' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>{group.leaveType === 'Leave' ? leaveCategoryLabel(group.leaveCategory ?? 'Leave') : 'သင်တန်း'}</span></td>
                  <td className="px-3 py-3 text-slate-700">{formatDate(group.from)}{group.from !== group.to ? ` – ${formatDate(group.to)}` : ''}<span className="block text-sm text-slate-500">{group.duration === 'Half' ? `နေ့တစ်ဝက် · ${group.halfDay === 'Morning' ? 'မနက်ပိုင်း' : 'ညနေပိုင်း'}` : 'တစ်ရက်လုံး'}</span></td>
                  <td className="px-3 py-3 font-semibold text-slate-800">{group.entries.length}</td>
                  <td className="px-5 py-3"><div className="flex items-center justify-end gap-1"><button onClick={() => setEditing(group.entries[0])} title="မှတ်တမ်းပြင်ရန်" className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-600"><Pencil size={15} /></button><button onClick={() => handleDelete(group.entries.map(entry => entry.id))} title="ခွင့်ကာလဖျက်ရန်" className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"><Trash2 size={15} /></button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      {showAdd && <AddLeaveModal employees={employees} holidays={holidays} onClose={() => setShowAdd(false)} onSaved={onRefetch} />}
      {editing && <EditLeaveModal employees={employees} entry={editing} onClose={() => setEditing(null)} onSaved={onRefetch} />}
    </div>
  );
}
