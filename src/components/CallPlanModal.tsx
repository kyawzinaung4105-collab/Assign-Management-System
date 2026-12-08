import { useState } from 'react';
import { X, PhoneCall, Save, Check } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { TaskType, DailyCallPlan } from '@/types';
import { isLockedDate } from '@/utils/dateUtils';
import { formatLongDateMy } from '@/utils/locale';

interface Props {
  date: string;
  taskTypes: TaskType[];
  plans: DailyCallPlan[];
  availableEmployeeCount: number;
  onClose: () => void;
  onSaved: () => void;
}

export default function CallPlanModal({ date, taskTypes, plans, availableEmployeeCount, onClose, onSaved }: Props) {
  const planned = plans.filter(p => p.date === date).reduce<Record<string, number>>((result, plan) => {
    result[plan.task_type_id] = Math.max(1, plan.headcount ?? 1);
    return result;
  }, {});
  const [selected, setSelected] = useState<Record<string, number>>(planned);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const activeTasks = taskTypes.filter(t => t.is_active);
  const locked = isLockedDate(date);

  const toggle = (id: string) => {
    setSelected(current => {
      const next = { ...current };
      if (next[id]) delete next[id]; else next[id] = 1;
      return next;
    });
  };

  const setHeadcount = (id: string, value: string) => {
    const headcount = Math.max(1, Math.min(99, Number.parseInt(value, 10) || 1));
    setSelected(current => ({ ...current, [id]: headcount }));
  };

  const handleSave = async () => {
    if (locked) { setErr('ယနေ့နှင့် အတိတ်ရက်များကို ပြင်လို့မရပါ။ နောင်လာမည့်ရက်ကို ရွေးပါ။'); return; }
    const requestedHeadcount = Object.values(selected).reduce((total, count) => total + count, 0);
    if (requestedHeadcount > availableEmployeeCount) {
      setErr(`စုစုပေါင်းလူဦးရေ ${requestedHeadcount} ဦး လိုအပ်သော်လည်း ထိုနေ့တွင် အလုပ်လုပ်နိုင်သူ ${availableEmployeeCount} ဦးသာ ရှိပါသည်။ လူဦးရေ/အလုပ်အမျိုးအစား သို့မဟုတ် ခွင့်စာရင်းကို ပြင်ဆင်ပါ။ စနစ်က အလိုအလျောက် လျှော့ချခြင်းမပြုဘဲ အစီအစဉ်ကို မသိမ်းပါ။`);
      return;
    }
    setSaving(true);
    setErr('');
    const { error: deleteError } = await supabase.from('daily_call_plans').delete().eq('date', date);
    if (deleteError) { setErr('ယခင်ခေါ်ဆိုမှုအစီအစဉ်ကို ဖျက်မရပါ။ ပြန်ကြိုးစားပါ။'); setSaving(false); return; }
    const rows = Object.entries(selected).map(([task_type_id, headcount]) => ({ date, task_type_id, headcount }));
    if (rows.length > 0) {
      const { error: insertError } = await supabase.from('daily_call_plans').insert(rows);
      if (insertError) { setErr('ခေါ်ဆိုမှုအစီအစဉ်ကို သိမ်းဆည်းမရပါ။ ပြန်ကြိုးစားပါ။'); setSaving(false); return; }
    }
    setSaving(false);
    onSaved();
    onClose();
  };

  const displayDate = formatLongDateMy(date);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[calc(100vh-2rem)] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center"><PhoneCall size={18} /></div>
            <div>
              <p className="text-sm text-slate-500 font-medium uppercase tracking-wide">နေ့စဉ် ခေါ်ဆိုမှုအစီအစဉ်</p>
              <h3 className="text-base font-semibold text-slate-800">{displayDate}</h3>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors"><X size={18} className="text-slate-500" /></button>
        </div>
        <div className="p-5">
          <p className="text-sm text-slate-600 mb-4">ထိုနေ့တွင် အလုပ်လုပ်နိုင်သူ <strong>{availableEmployeeCount} ဦး</strong> ရှိပါသည်။ လုပ်ငန်းအမျိုးအစားနှင့် လူဦးရေကို သတ်မှတ်ပါ။ စုစုပေါင်းလိုအပ်သူက ဤအရေအတွက်ထက်များပါက စနစ်က ကိုယ်တိုင်လျှော့မချဘဲ အစီအစဉ်သိမ်းခြင်းနှင့် တာဝန်ခွဲဝေခြင်းကို တားမြစ်ပါမည်။</p>
          <div className="space-y-2">
            {activeTasks.map(task => {
              const headcount = selected[task.id];
              const isSelected = Boolean(headcount);
              return (
                <div key={task.id} onClick={() => !locked && toggle(task.id)} role="button" tabIndex={locked ? -1 : 0}
                  onKeyDown={event => { if (!locked && (event.key === 'Enter' || event.key === ' ')) toggle(task.id); }}
                  className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-all ${locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                  style={{ borderColor: isSelected ? task.color : '#e2e8f0', background: isSelected ? task.color + '12' : 'white' }}>
                  <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: task.color }} />
                  <span className="flex-1 text-sm font-semibold text-slate-700">{task.name}</span>
                  {isSelected && <label className="flex items-center gap-1 text-sm text-slate-500" onClick={event => event.stopPropagation()}>လူဦးရေ
                    <input type="number" min="1" max="99" value={headcount} disabled={locked} onChange={event => setHeadcount(task.id, event.target.value)} onClick={event => event.stopPropagation()} className="w-14 rounded border border-slate-200 bg-white px-2 py-1 text-center text-sm font-semibold text-slate-700" />
                  </label>}
                  <span className="w-5 h-5 rounded border flex items-center justify-center"
                    style={{ borderColor: isSelected ? task.color : '#cbd5e1', background: isSelected ? task.color : 'white' }}>
                    {isSelected && <Check size={13} className="text-white" />}
                  </span>
                </div>
              );
            })}
          </div>
          {locked && <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">ဤရက်သည် ပြီးဆုံးပြီးဖြစ်၍ ပြင်ဆင်ခွင့်ပိတ်ထားသည်။ ခေါ်ဆိုမှုအစီအစဉ်အတွက် နောင်ရက်ကို ရွေးပါ။</p>}
          {activeTasks.length === 0 && <p className="text-sm text-slate-400 text-center py-5">ခေါ်ဆိုမှုအစီအစဉ်မဆွဲမီ အလုပ်အမျိုးအစားများ ထည့်ပါ။</p>}
          {err && <p className="mt-3 text-sm text-red-500">{err}</p>}
        </div>
        <div className="p-5 pt-0 flex gap-2">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">မလုပ်တော့ပါ</button>
          <button onClick={handleSave} disabled={locked || saving || Object.keys(selected).length === 0}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50">
            <Save size={14} />
            {saving ? 'သိမ်းဆည်းနေသည်…' : 'ခေါ်ဆိုမှုအစီအစဉ် သိမ်းရန်'}
          </button>
        </div>
      </div>
    </div>
  );
}
