import { useState } from 'react';
import { X, Calendar } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Employee, PublicHoliday, WorkingWeekendDay } from '@/types';

const STANDARD_LEAVE_CATEGORIES = ['Casual Leave', 'Annual Leave', 'Medical Leave (Approval)', 'Medical Leave', 'Exam Leave', 'Unpaid Leave'] as const;

interface Props {
  employees: Employee[];
  holidays: PublicHoliday[];
  workingWeekendDays: WorkingWeekendDay[];
  onClose: () => void;
  onSaved: () => void;
}

export default function AddLeaveModal({ employees, holidays, workingWeekendDays, onClose, onSaved }: Props) {
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [leaveType, setLeaveType] = useState<'Leave' | 'Training'>('Leave');
  const [leaveCategory, setLeaveCategory] = useState('');
  const [customLeaveCategory, setCustomLeaveCategory] = useState('');
  const [duration, setDuration] = useState<'Full' | 'Half'>('Full');
  const [halfDay, setHalfDay] = useState<'Morning' | 'Evening'>('Morning');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const active = employees.filter(employee => employee.is_active);
  const selectedEmployeeIdSet = new Set(selectedEmployeeIds);

  const toggleEmployee = (employeeId: string) => {
    setSelectedEmployeeIds(current => current.includes(employeeId)
      ? current.filter(id => id !== employeeId)
      : [...current, employeeId]);
  };

  const handleSave = async () => {
    const finalLeaveCategory = leaveCategory === 'Custom' ? customLeaveCategory.trim() : leaveCategory;
    if (selectedEmployeeIds.length === 0 || !dateFrom || (leaveType === 'Leave' && !finalLeaveCategory)) {
      setErr('Please select at least one staff member and fill all required fields.');
      return;
    }
    if (dateTo && dateTo < dateFrom) {
      setErr('The end date must be on or after the start date.');
      return;
    }
    setSaving(true);
    setErr('');

    const end = dateTo || dateFrom;
    const start = new Date(dateFrom + 'T00:00:00');
    const endDate = new Date(end + 'T00:00:00');
    const holidayDates = new Set(holidays.map(holiday => holiday.date));
    const workingWeekendDates = new Set(workingWeekendDays.map(day => day.date));
    const rows: { employee_id: string; date: string; leave_type: string; leave_category: string | null; duration: string; half_day: string | null }[] = [];
    const current = new Date(start);
    while (current <= endDate) {
      const year = current.getFullYear();
      const month = String(current.getMonth() + 1).padStart(2, '0');
      const day = String(current.getDate()).padStart(2, '0');
      const dateKey = `${year}-${month}-${day}`;
      const isWorkingWeekend = workingWeekendDates.has(dateKey);
      const isWeekend = current.getDay() === 0 || current.getDay() === 6;
      if (!holidayDates.has(dateKey) && (!isWeekend || isWorkingWeekend)) {
        for (const employeeId of selectedEmployeeIds) {
          rows.push({
            employee_id: employeeId,
            date: dateKey,
            leave_type: leaveType,
            leave_category: leaveType === 'Leave' ? finalLeaveCategory : null,
            duration,
            half_day: duration === 'Half' ? halfDay : null,
          });
        }
      }
      current.setDate(current.getDate() + 1);
    }

    if (rows.length === 0) { setSaving(false); setErr('The selected range contains no working days.'); return; }
    const { error } = await supabase.from('leave_entries').upsert(rows, { onConflict: 'employee_id,date' });
    setSaving(false);
    if (error) { setErr(error.message); return; }
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[calc(100vh-2rem)] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div className="flex items-center gap-2"><Calendar size={18} className="text-slate-500" /><h3 className="text-base font-semibold text-slate-800">Add Leave / Training</h3></div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors"><X size={18} className="text-slate-500" /></button>
        </div>
        <div className="p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide">Staff members *</label>
              <span className="text-xs text-slate-500">{selectedEmployeeIds.length} selected</span>
            </div>
            <div className="flex gap-3 mb-2">
              <button type="button" onClick={() => setSelectedEmployeeIds(active.map(employee => employee.id))} className="text-xs font-medium text-blue-700 hover:text-blue-900">Select all active</button>
              <button type="button" onClick={() => setSelectedEmployeeIds([])} className="text-xs font-medium text-slate-500 hover:text-slate-700">Clear selection</button>
            </div>
            <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
              {active.length === 0 ? (
                <p className="px-3 py-4 text-sm text-slate-500">No active staff members available.</p>
              ) : active.map(employee => (
                <label key={employee.id} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
                  <input type="checkbox" checked={selectedEmployeeIdSet.has(employee.id)} onChange={() => toggleEmployee(employee.id)} className="h-4 w-4 rounded border-slate-300 text-slate-800 focus:ring-slate-400" />
                  <span>{employee.name}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><div><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">From *</label><input type="date" value={dateFrom} onChange={event => setDateFrom(event.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" /></div><div><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">To</label><input type="date" value={dateTo} onChange={event => setDateTo(event.target.value)} min={dateFrom} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" /></div></div>
          <div><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Type *</label><div className="flex gap-2">{(['Leave', 'Training'] as const).map(type => <button key={type} onClick={() => { setLeaveType(type); if (type === 'Training') setLeaveCategory(''); }} className={`flex-1 py-2.5 text-sm font-medium rounded-lg border-2 transition-all ${leaveType === type ? (type === 'Leave' ? 'border-red-400 bg-red-50 text-red-700' : 'border-amber-400 bg-amber-50 text-amber-700') : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>{type}</button>)}</div></div>
          {leaveType === 'Leave' && <div className="rounded-lg border border-red-100 bg-red-50/40 p-4"><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Leave reason *</label><select value={leaveCategory} onChange={event => setLeaveCategory(event.target.value)} className="w-full border border-slate-200 rounded-lg bg-white px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"><option value="">Select leave reason...</option>{STANDARD_LEAVE_CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}<option value="Custom">+ Add another leave type</option></select>{leaveCategory === 'Custom' && <input value={customLeaveCategory} onChange={event => setCustomLeaveCategory(event.target.value)} placeholder="Enter leave type..." maxLength={80} className="mt-3 w-full border border-slate-200 rounded-lg bg-white px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />}</div>}
          <div><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Duration *</label><div className="flex gap-2">{(['Full', 'Half'] as const).map(value => <button key={value} onClick={() => setDuration(value)} className={`flex-1 py-2.5 text-sm font-medium rounded-lg border-2 transition-all ${duration === value ? 'border-slate-700 bg-slate-100 text-slate-800' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>{value} day</button>)}</div></div>
          {duration === 'Half' && <div><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Half-day period *</label><div className="flex gap-2">{(['Morning', 'Evening'] as const).map(value => <button key={value} onClick={() => setHalfDay(value)} className={`flex-1 py-2.5 text-sm font-medium rounded-lg border-2 transition-all ${halfDay === value ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>{value}</button>)}</div></div>}
          {err && <p className="text-sm text-red-500">{err}</p>}
        </div>
        <div className="p-6 pt-0 flex gap-3"><button onClick={onClose} className="flex-1 px-4 py-3 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">Cancel</button><button onClick={handleSave} disabled={saving || active.length === 0} className="flex-1 px-4 py-3 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50">{saving ? 'Saving...' : `Add ${selectedEmployeeIds.length > 1 ? 'records' : 'record'}`}</button></div>
      </div>
    </div>
  );
}
