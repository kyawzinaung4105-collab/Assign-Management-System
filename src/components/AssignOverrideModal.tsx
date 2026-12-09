import { useState } from 'react';
import { X, Save } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Employee, TaskType, DailyAssignment } from '@/types';
import { addDays, parseLocalDate, toDateStr } from '@/utils/dateUtils';

interface Props {
  date: string;
  employee: Employee;
  taskTypes: TaskType[];
  existing: DailyAssignment | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function AssignOverrideModal({ date, employee, taskTypes, existing, onClose, onSaved }: Props) {
  const [taskTypeId, setTaskTypeId] = useState(existing?.task_type_id ?? taskTypes[0]?.id ?? '');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const activeTasks = taskTypes.filter(t => t.is_active);

  const handleSave = async () => {
    if (!taskTypeId) return;
    setSaving(true);
    setErr('');
    const previousDate = toDateStr(addDays(parseLocalDate(date), -1));
    const { data: previousAssignment, error: previousDayError } = await supabase
      .from('daily_assignments')
      .select('task_type_id')
      .eq('date', previousDate)
      .eq('employee_id', employee.id)
      .maybeSingle();
    if (previousDayError) {
      setErr(`Could not check the previous day's assignment. ${previousDayError.message}`);
      setSaving(false);
      return;
    }
    if (previousAssignment?.task_type_id === taskTypeId) {
      setErr('The same task cannot be assigned to the same employee on consecutive days. Choose a different task or leave a day between assignments.');
      setSaving(false);
      return;
    }

    const { error } = await supabase.from('daily_assignments').upsert(
      { date, employee_id: employee.id, task_type_id: taskTypeId, is_manual: true },
      { onConflict: 'date,employee_id' }
    );
    setSaving(false);
    if (error) { setErr(error.message); return; }
    const { error: historyError } = await supabase.from('assignment_history').insert({
      date,
      employee_id: employee.id,
      previous_task_type_id: existing?.task_type_id ?? null,
      new_task_type_id: taskTypeId,
      source: 'manual',
      reason: reason.trim() || null,
    });
    if (historyError) { setErr(historyError.message); setSaving(false); return; }
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm max-h-[calc(100vh-2rem)] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div>
            <p className="text-sm text-slate-500 font-medium uppercase tracking-wide">Manual Override</p>
            <h3 className="text-base font-semibold text-slate-800 mt-0.5">{employee.name}</h3>
            <p className="text-sm text-slate-500">{new Date(date + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
            <X size={18} className="text-slate-500" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          {activeTasks.map(t => (
            <label key={t.id} className="flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all"
              style={{ borderColor: taskTypeId === t.id ? t.color : '#e2e8f0', background: taskTypeId === t.id ? t.color + '18' : 'white' }}>
              <input type="radio" name="task" value={t.id} checked={taskTypeId === t.id}
                onChange={() => setTaskTypeId(t.id)} className="hidden" />
              <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: t.color }} />
              <span className="font-medium text-slate-700">{t.name}</span>
              {taskTypeId === t.id && <span className="ml-auto text-sm font-semibold" style={{ color: t.color }}>Selected</span>}
            </label>
          ))}
          <input value={reason} onChange={event => setReason(event.target.value)} placeholder="Reason (optional)" className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
          {err && <p className="text-sm text-red-500">{err}</p>}
        </div>
        <div className="p-5 pt-0 flex gap-2">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">
            Cancel
          </button>
          <button onClick={handleSave} disabled={saving || !taskTypeId}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50">
            <Save size={14} />
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
