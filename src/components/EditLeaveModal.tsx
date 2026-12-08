import { useState } from 'react';
import { Calendar, Save, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Employee, LeaveEntry } from '@/types';
import { leaveCategoryLabel } from '@/utils/labels';

const STANDARD_LEAVE_CATEGORIES = ['Casual Leave', 'Annual Leave', 'Medical Leave', 'Exam Leave', 'Unpaid Leave'] as const;

interface Props {
  employees: Employee[];
  entry: LeaveEntry;
  onClose: () => void;
  onSaved: () => void;
}

export default function EditLeaveModal({ employees, entry, onClose, onSaved }: Props) {
  const initialCategory = entry.leave_category ?? '';
  const [employeeId, setEmployeeId] = useState(entry.employee_id);
  const [date, setDate] = useState(entry.date);
  const [leaveType, setLeaveType] = useState<'Leave' | 'Training'>(entry.leave_type);
  const [leaveCategory, setLeaveCategory] = useState(STANDARD_LEAVE_CATEGORIES.includes(initialCategory as typeof STANDARD_LEAVE_CATEGORIES[number]) ? initialCategory : initialCategory ? 'Custom' : '');
  const [customLeaveCategory, setCustomLeaveCategory] = useState(leaveCategory === 'Custom' ? initialCategory : '');
  const [duration, setDuration] = useState<'Full' | 'Half'>(entry.duration);
  const [halfDay, setHalfDay] = useState<'Morning' | 'Evening'>(entry.half_day ?? 'Morning');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const active = employees.filter(employee => employee.is_active);

  const handleSave = async () => {
    const finalCategory = leaveCategory === 'Custom' ? customLeaveCategory.trim() : leaveCategory;
    if (!employeeId || !date || (leaveType === 'Leave' && !finalCategory)) {
      setErr('လိုအပ်သော အချက်အလက်များကို ဖြည့်ပါ။');
      return;
    }
    setSaving(true);
    setErr('');
    const { error } = await supabase.from('leave_entries').update({
      employee_id: employeeId,
      date,
      leave_type: leaveType,
      leave_category: leaveType === 'Leave' ? finalCategory : null,
      duration,
      half_day: duration === 'Half' ? halfDay : null,
    }).eq('id', entry.id);
    setSaving(false);
    if (error) { setErr('ခွင့်/သင်တန်းမှတ်တမ်းကို သိမ်းဆည်းမရပါ။ ပြန်ကြိုးစားပါ။'); return; }
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg max-h-[calc(100vh-2rem)] overflow-y-auto rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div className="flex items-center gap-2"><Calendar size={18} className="text-slate-500" /><h3 className="text-base font-semibold text-slate-800">ခွင့် / သင်တန်း မှတ်တမ်းပြင်ရန်</h3></div>
          <button onClick={onClose} className="rounded-lg p-2 transition-colors hover:bg-slate-100"><X size={18} className="text-slate-500" /></button>
        </div>
        <div className="space-y-5 p-6">
          <div><label className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-600">ဝန်ထမ်း *</label><select value={employeeId} onChange={event => setEmployeeId(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-slate-300"><option value="">ဝန်ထမ်းရွေးပါ…</option>{active.map(employee => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></div>
          <div><label className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-600">ရက်စွဲ *</label><input type="date" value={date} onChange={event => setDate(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-slate-300" /></div>
          <div><label className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-600">အမျိုးအစား *</label><div className="flex gap-2">{(['Leave', 'Training'] as const).map(type => <button key={type} onClick={() => { setLeaveType(type); if (type === 'Training') setLeaveCategory(''); }} className={`flex-1 rounded-lg border-2 py-2.5 text-sm font-medium transition-all ${leaveType === type ? (type === 'Leave' ? 'border-red-400 bg-red-50 text-red-700' : 'border-amber-400 bg-amber-50 text-amber-700') : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>{type === 'Leave' ? 'ခွင့်' : 'သင်တန်း'}</button>)}</div></div>
          {leaveType === 'Leave' && <div className="rounded-lg border border-red-100 bg-red-50/40 p-4"><label className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-600">ခွင့်အမျိုးအစား *</label><select value={leaveCategory} onChange={event => setLeaveCategory(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-slate-300"><option value="">ခွင့်အမျိုးအစား ရွေးပါ…</option>{STANDARD_LEAVE_CATEGORIES.map(category => <option key={category} value={category}>{leaveCategoryLabel(category)}</option>)}<option value="Custom">+ အခြားခွင့်အမျိုးအစား ထည့်ရန်</option></select>{leaveCategory === 'Custom' && <input value={customLeaveCategory} onChange={event => setCustomLeaveCategory(event.target.value)} placeholder="ခွင့်အမျိုးအစားကို ရေးပါ…" maxLength={80} className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-slate-300" />}</div>}
          <div><label className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-600">ကြာချိန် *</label><div className="flex gap-2">{(['Full', 'Half'] as const).map(value => <button key={value} onClick={() => setDuration(value)} className={`flex-1 rounded-lg border-2 py-2.5 text-sm font-medium transition-all ${duration === value ? 'border-slate-700 bg-slate-100 text-slate-800' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>{value === 'Full' ? 'တစ်ရက်လုံး' : 'နေ့တစ်ဝက်'}</button>)}</div></div>
          {duration === 'Half' && <div><label className="mb-1.5 block text-sm font-semibold uppercase tracking-wide text-slate-600">နေ့တစ်ဝက်၏ အချိန်ပိုင်း *</label><div className="flex gap-2">{(['Morning', 'Evening'] as const).map(value => <button key={value} onClick={() => setHalfDay(value)} className={`flex-1 rounded-lg border-2 py-2.5 text-sm font-medium transition-all ${halfDay === value ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}>{value === 'Morning' ? 'မနက်ပိုင်း' : 'ညနေပိုင်း'}</button>)}</div></div>}
          {err && <p className="text-sm text-red-500">{err}</p>}
        </div>
        <div className="flex gap-3 p-6 pt-0"><button onClick={onClose} className="flex-1 rounded-lg bg-slate-100 px-4 py-3 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200">မလုပ်တော့ပါ</button><button onClick={handleSave} disabled={saving} className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-800 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:opacity-50"><Save size={14} />{saving ? 'သိမ်းဆည်းနေသည်…' : 'ပြင်ဆင်ချက် သိမ်းရန်'}</button></div>
      </div>
    </div>
  );
}
