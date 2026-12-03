import { useState } from 'react';
import { X, PhoneCall, Save, Check } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { TaskType, DailyCallPlan } from '@/types';

interface Props {
  date: string;
  taskTypes: TaskType[];
  plans: DailyCallPlan[];
  onClose: () => void;
  onSaved: () => void;
}

export default function CallPlanModal({ date, taskTypes, plans, onClose, onSaved }: Props) {
  const planned = new Set(plans.filter(p => p.date === date).map(p => p.task_type_id));
  const [selected, setSelected] = useState<Set<string>>(planned);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const activeTasks = taskTypes.filter(t => t.is_active);

  const toggle = (id: string) => {
    setSelected(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setErr('');
    const { error: deleteError } = await supabase.from('daily_call_plans').delete().eq('date', date);
    if (deleteError) { setErr(deleteError.message); setSaving(false); return; }
    const rows = Array.from(selected).map(task_type_id => ({ date, task_type_id }));
    if (rows.length > 0) {
      const { error: insertError } = await supabase.from('daily_call_plans').insert(rows);
      if (insertError) { setErr(insertError.message); setSaving(false); return; }
    }
    setSaving(false);
    onSaved();
    onClose();
  };

  const displayDate = new Date(date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center"><PhoneCall size={18} /></div>
            <div>
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Calls for the day</p>
              <h3 className="text-base font-semibold text-slate-800">{displayDate}</h3>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors"><X size={18} className="text-slate-500" /></button>
        </div>
        <div className="p-5">
          <p className="text-sm text-slate-600 mb-4">Select the calls the owner wants to use. Auto-assignment will balance staff history using only these calls.</p>
          <div className="space-y-2">
            {activeTasks.map(task => {
              const isSelected = selected.has(task.id);
              return (
                <button key={task.id} onClick={() => toggle(task.id)}
                  className="w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-all"
                  style={{ borderColor: isSelected ? task.color : '#e2e8f0', background: isSelected ? task.color + '12' : 'white' }}>
                  <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: task.color }} />
                  <span className="flex-1 text-sm font-semibold text-slate-700">{task.name}</span>
                  <span className="w-5 h-5 rounded border flex items-center justify-center"
                    style={{ borderColor: isSelected ? task.color : '#cbd5e1', background: isSelected ? task.color : 'white' }}>
                    {isSelected && <Check size={13} className="text-white" />}
                  </span>
                </button>
              );
            })}
          </div>
          {activeTasks.length === 0 && <p className="text-sm text-slate-400 text-center py-5">Add task types before planning calls.</p>}
          {err && <p className="mt-3 text-sm text-red-500">{err}</p>}
        </div>
        <div className="p-5 pt-0 flex gap-2">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">Cancel</button>
          <button onClick={handleSave} disabled={saving || selected.size === 0}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50">
            <Save size={14} />
            {saving ? 'Saving...' : 'Save call plan'}
          </button>
        </div>
      </div>
    </div>
  );
}
