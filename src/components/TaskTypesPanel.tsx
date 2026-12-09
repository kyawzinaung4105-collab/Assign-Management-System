import { useState } from 'react';
import { Plus, Eye, EyeOff, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { TaskType } from '@/types';

interface Props { taskTypes: TaskType[]; onRefetch: () => void }

const PRESET_COLORS = ['#3B82F6','#F97316','#22C55E','#A855F7','#EF4444','#06B6D4','#F59E0B','#EC4899'];

export default function TaskTypesPanel({ taskTypes, onRefetch }: Props) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#3B82F6');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const activeTaskCount = taskTypes.filter(task => task.is_active).length;
  const inactiveTaskCount = taskTypes.length - activeTaskCount;
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const filteredTaskTypes = taskTypes.filter(task =>
    statusFilter === 'all' || task.is_active === (statusFilter === 'active'),
  );

  const handleAdd = async () => {
    if (!name.trim()) return;
    if (taskTypes.some(task => task.name.trim().toLowerCase() === name.trim().toLowerCase())) {
      setErr('A task with this name already exists.');
      return;
    }
    setSaving(true); setErr('');
    const maxOrder = Math.max(0, ...taskTypes.map(t => t.sort_order));
    const { error } = await supabase.from('task_types').insert({ name: name.trim(), color, sort_order: maxOrder + 1 });
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setName('');
    onRefetch();
  };

  const toggleActive = async (t: TaskType) => {
    setErr('');
    const { error } = await supabase.from('task_types').update({ is_active: !t.is_active }).eq('id', t.id);
    if (error) { setErr(error.message); return; }
    onRefetch();
  };

  const handleDelete = async (t: TaskType) => {
    if (!window.confirm(`Delete “${t.name}”? This cannot be undone.`)) return;
    setDeletingId(t.id); setErr('');

    const [assignmentRes, callPlanRes] = await Promise.all([
      supabase.from('daily_assignments').select('id', { count: 'exact', head: true }).eq('task_type_id', t.id),
      supabase.from('daily_call_plans').select('id', { count: 'exact', head: true }).eq('task_type_id', t.id),
    ]);
    if (assignmentRes.error || callPlanRes.error) {
      setDeletingId(null);
      setErr('Could not check whether this task is in use. Please try again.');
      return;
    }
    if ((assignmentRes.count ?? 0) > 0 || (callPlanRes.count ?? 0) > 0) {
      setDeletingId(null);
      setErr(`“${t.name}” is used by saved assignments or call plans. Hide it instead so existing records stay safe.`);
      return;
    }

    const { error } = await supabase.from('task_types').delete().eq('id', t.id);
    setDeletingId(null);
    if (error) { setErr(error.message); return; }
    onRefetch();
  };

  return (
    <div className="max-w-2xl mx-auto p-3 sm:p-6 space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-1">Task Types</h2>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Add New Task Type</h3>
        <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
          <div className="flex-1">
            <input value={name} onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleAdd()}
              placeholder="Task name..."
              className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
          </div>
          <div className="flex flex-wrap gap-1.5 pb-0.5">
            {PRESET_COLORS.map(c => (
              <button key={c} onClick={() => setColor(c)}
                className={`w-7 h-7 rounded-full border-2 transition-all ${color === c ? 'border-slate-800 scale-110' : 'border-transparent hover:scale-105'}`}
                style={{ background: c }} />
            ))}
          </div>
          <button onClick={handleAdd} disabled={saving || !name.trim()}
            className="w-full sm:w-auto justify-center flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50">
            <Plus size={15} />
            {saving ? '...' : 'Add'}
          </button>
        </div>
        {err && <p className="mt-2 text-sm text-red-500">{err}</p>}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-700">All Task Types</h3>
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <button type="button" onClick={() => setStatusFilter('all')} aria-pressed={statusFilter === 'all'} className={`rounded-full px-2.5 py-1 ${statusFilter === 'all' ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>All {taskTypes.length}</button>
            <button type="button" onClick={() => setStatusFilter('active')} aria-pressed={statusFilter === 'active'} className={`rounded-full px-2.5 py-1 ${statusFilter === 'active' ? 'bg-green-700 text-white' : 'bg-green-50 text-green-700 hover:bg-green-100'}`}>Active {activeTaskCount}</button>
            <button type="button" onClick={() => setStatusFilter('inactive')} aria-pressed={statusFilter === 'inactive'} className={`rounded-full px-2.5 py-1 ${statusFilter === 'inactive' ? 'bg-slate-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>Inactive {inactiveTaskCount}</button>
          </div>
        </div>
        {filteredTaskTypes.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">{taskTypes.length === 0 ? 'No task types yet.' : `No ${statusFilter} task types.`}</p>
        ) : (
          <ul className="divide-y divide-slate-50">
            {filteredTaskTypes.map(t => (
              <li key={t.id} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50/60 transition-colors">
                <div className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded flex-shrink-0" style={{ background: t.color, opacity: t.is_active ? 1 : 0.3 }} />
                  <span className={`text-sm font-medium ${t.is_active ? 'text-slate-800' : 'text-slate-400 line-through'}`}>{t.name}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => toggleActive(t)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${t.is_active ? 'text-slate-500 hover:bg-slate-100' : 'text-green-600 hover:bg-green-50'}`}>
                    {t.is_active ? <><EyeOff size={13} />Hide</> : <><Eye size={13} />Show</>}
                  </button>
                  <button onClick={() => handleDelete(t)} disabled={deletingId !== null}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-medium text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-40"
                    title="Delete task type">
                    <Trash2 size={13} />
                    {deletingId === t.id ? '...' : 'Delete'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
