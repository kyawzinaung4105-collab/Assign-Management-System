import { useState } from 'react';
import { X, Calendar } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Employee, PublicHoliday } from '@/types';
import { leaveCategoryLabel } from '@/utils/labels';

const STANDARD_LEAVE_CATEGORIES = ['Casual Leave', 'Annual Leave', 'Medical Leave', 'Exam Leave', 'Unpaid Leave'] as const;

interface Props {
  employees: Employee[];
  holidays: PublicHoliday[];
  onClose: () => void;
  onSaved: () => void;
}

export default function AddLeaveModal({ employees, holidays, onClose, onSaved }: Props) {
  const [employeeId, setEmployeeId] = useState('');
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

  const handleSave = async () => {
    const finalLeaveCategory = leaveCategory === 'Custom' ? customLeaveCategory.trim() : leaveCategory;
    if (!employeeId || !dateFrom || (leaveType === 'Leave' && !finalLeaveCategory)) { setErr('လိုအပ်သော အချက်အလက်များကို ဖြည့်ပါ။'); return; }
    setSaving(true);
    setErr('');

    const end = dateTo || dateFrom;
    const start = new Date(dateFrom + 'T00:00:00');
    const endDate = new Date(end + 'T00:00:00');
    const holidayDates = new Set(holidays.map(holiday => holiday.date));
    const rows: { employee_id: string; date: string; leave_type: string; leave_category: string | null; duration: string; half_day: string | null }[] = [];
    const current = new Date(start);
    while (current <= endDate) {
      const year = current.getFullYear();
      const month = String(current.getMonth() + 1).padStart(2, '0');
      const day = String(current.getDate()).padStart(2, '0');
      const dateKey = `${year}-${month}-${day}`;
      if (current.getDay() === 0 || current.getDay() === 6 || holidayDates.has(dateKey)) {
        current.setDate(current.getDate() + 1);
        continue;
      }
      rows.push({
        employee_id: employeeId,
        date: dateKey,
        leave_type: leaveType,
        leave_category: leaveType === 'Leave' ? finalLeaveCategory : null,
        duration,
        half_day: duration === 'Half' ? halfDay : null,
      });
      current.setDate(current.getDate() + 1);
    }

    if (rows.length === 0) { setSaving(false); setErr('ရွေးထားသောရက်အပိုင်းအခြားတွင် အလုပ်လုပ်ရက် မပါပါ။'); return; }
    const { error } = await supabase.from('leave_entries').upsert(rows, { onConflict: 'employee_id,date' });
    setSaving(false);
    if (error) { setErr('ခွင့်/သင်တန်းမှတ်တမ်းကို သိမ်းဆည်းမရပါ။ ပြန်ကြိုးစားပါ။'); return; }
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[calc(100vh-2rem)] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div className="flex items-center gap-2"><Calendar size={18} className="text-slate-500" /><h3 className="text-base font-semibold text-slate-800">ခွင့် / သင်တန်း မှတ်တမ်းထည့်ရန်</h3></div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors"><X size={18} className="text-slate-500" /></button>
        </div>
        <div className="p-6 space-y-5">
          <div><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">ဝန်ထမ်း *</label><select value={employeeId} onChange={event => setEmployeeId(event.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"><option value="">ဝန်ထမ်းရွေးပါ…</option>{active.map(employee => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><div><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">စတင်ရက် *</label><input type="date" value={dateFrom} onChange={event => setDateFrom(event.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" /></div><div><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">ပြီးဆုံးရက်</label><input type="date" value={dateTo} onChange={event => setDateTo(event.target.value)} min={dateFrom} className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" /></div></div>
          <div><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">အမျိုးအစား *</label><div className="flex gap-2">{(['Leave', 'Training'] as const).map(type => <button key={type} onClick={() => { setLeaveType(type); if (type === 'Training') setLeaveCategory(''); }} className={`flex-1 py-2.5 text-sm font-medium rounded-lg border-2 transition-all ${leaveType === type ? (type === 'Leave' ? 'border-red-400 bg-red-50 text-red-700' : 'border-amber-400 bg-amber-50 text-amber-700') : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>{type === 'Leave' ? 'ခွင့်' : 'သင်တန်း'}</button>)}</div></div>
          {leaveType === 'Leave' && <div className="rounded-lg border border-red-100 bg-red-50/40 p-4"><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">ခွင့်အမျိုးအစား *</label><select value={leaveCategory} onChange={event => setLeaveCategory(event.target.value)} className="w-full border border-slate-200 rounded-lg bg-white px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"><option value="">ခွင့်အမျိုးအစား ရွေးပါ…</option>{STANDARD_LEAVE_CATEGORIES.map(category => <option key={category} value={category}>{leaveCategoryLabel(category)}</option>)}<option value="Custom">+ အခြားခွင့်အမျိုးအစား ထည့်ရန်</option></select>{leaveCategory === 'Custom' && <input value={customLeaveCategory} onChange={event => setCustomLeaveCategory(event.target.value)} placeholder="ခွင့်အမျိုးအစားကို ရေးပါ…" maxLength={80} className="mt-3 w-full border border-slate-200 rounded-lg bg-white px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />}</div>}
          <div><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">ကြာချိန် *</label><div className="flex gap-2">{(['Full', 'Half'] as const).map(value => <button key={value} onClick={() => setDuration(value)} className={`flex-1 py-2.5 text-sm font-medium rounded-lg border-2 transition-all ${duration === value ? 'border-slate-700 bg-slate-100 text-slate-800' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>{value === 'Full' ? 'တစ်ရက်လုံး' : 'နေ့တစ်ဝက်'}</button>)}</div></div>
          {duration === 'Half' && <div><label className="block text-sm font-semibold text-slate-600 uppercase tracking-wide mb-1.5">နေ့တစ်ဝက်၏ အချိန်ပိုင်း *</label><div className="flex gap-2">{(['Morning', 'Evening'] as const).map(value => <button key={value} onClick={() => setHalfDay(value)} className={`flex-1 py-2.5 text-sm font-medium rounded-lg border-2 transition-all ${halfDay === value ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>{value === 'Morning' ? 'မနက်ပိုင်း' : 'ညနေပိုင်း'}</button>)}</div></div>}
          {err && <p className="text-sm text-red-500">{err}</p>}
        </div>
        <div className="p-6 pt-0 flex gap-3"><button onClick={onClose} className="flex-1 px-4 py-3 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">မလုပ်တော့ပါ</button><button onClick={handleSave} disabled={saving} className="flex-1 px-4 py-3 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50">{saving ? 'သိမ်းဆည်းနေသည်…' : 'မှတ်တမ်းထည့်ရန်'}</button></div>
      </div>
    </div>
  );
}
