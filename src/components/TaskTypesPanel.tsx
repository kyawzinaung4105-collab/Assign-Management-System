import { useState } from 'react';
import { Check, Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { PLANNER_START_DATE } from '@/config/planner';
import { supabase } from '@/lib/supabase';
import type { TaskType } from '@/types';

interface Props { taskTypes: TaskType[]; onRefetch: () => void; canEdit: boolean }

const PRESET_COLORS = ['#3B82F6', '#F97316', '#22C55E', '#A855F7', '#EF4444', '#06B6D4', '#F59E0B', '#EC4899'];
const COLOR_BUTTON_CLASS = 'h-7 w-7 rounded-full border-2 transition-all';

export default function TaskTypesPanel({ taskTypes, onRefetch, canEdit }: Props) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#3B82F6');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#3B82F6');
  const [err, setErr] = useState('');
  const activeTaskCount = taskTypes.filter(task => task.is_active).length;
  const inactiveTaskCount = taskTypes.length - activeTaskCount;
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const filteredTaskTypes = taskTypes.filter(task =>
    statusFilter === 'all' || task.is_active === (statusFilter === 'active'),
  );

  if (!canEdit) return (
    <div className="mx-auto max-w-2xl space-y-5 p-3 sm:p-6">
      <div><h2 className="mb-1 text-lg font-bold text-slate-800">Task Types</h2></div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3"><h3 className="text-sm font-semibold text-slate-700">All Task Types</h3><div className="flex gap-2 text-sm font-semibold"><button type="button" onClick={() => setStatusFilter('all')} className="rounded-full bg-slate-100 px-2.5 py-1">All {taskTypes.length}</button><button type="button" onClick={() => setStatusFilter('active')} className="rounded-full bg-green-50 px-2.5 py-1 text-green-700">Active {activeTaskCount}</button><button type="button" onClick={() => setStatusFilter('inactive')} className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">Inactive {inactiveTaskCount}</button></div></div>
        {filteredTaskTypes.length === 0 ? <p className="py-8 text-center text-sm text-slate-400">No task types.</p> : <ul className="divide-y divide-slate-50">{filteredTaskTypes.map(task => <li key={task.id} className="flex items-center gap-3 px-5 py-3"><span className="h-4 w-4 shrink-0 rounded" style={{ background: task.color, opacity: task.is_active ? 1 : 0.3 }} /><span className={`text-sm font-medium ${task.is_active ? 'text-slate-800' : 'text-slate-400'}`}>{task.name}</span>{!task.is_active && <span className="ml-auto text-xs text-slate-400">Hidden</span>}</li>)}</ul>}
      </div>
    </div>
  );

  const handleAdd = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) return;
    if (taskTypes.some(task => task.name.trim().toLowerCase() === trimmedName.toLowerCase())) {
      setErr('A task with this name already exists.');
      return;
    }
    setSaving(true);
    setErr('');
    const maxOrder = Math.max(0, ...taskTypes.map(task => task.sort_order));
    const { error } = await supabase.from('task_types').insert({ name: trimmedName, color, sort_order: maxOrder + 1 });
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setName('');
    onRefetch();
  };

  const startEdit = (task: TaskType) => {
    setEditingId(task.id);
    setEditName(task.name);
    setEditColor(task.color);
    setErr('');
  };

  const saveEdit = async (task: TaskType) => {
    const trimmedName = editName.trim();
    if (!trimmedName) { setErr('Task name cannot be empty.'); return; }
    if (taskTypes.some(item => item.id !== task.id && item.name.trim().toLowerCase() === trimmedName.toLowerCase())) {
      setErr('A task with this name already exists.');
      return;
    }
    setSaving(true);
    setErr('');
    const { error } = await supabase.from('task_types').update({ name: trimmedName, color: editColor }).eq('id', task.id);
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setEditingId(null);
    onRefetch();
  };

  const toggleActive = async (task: TaskType) => {
    setErr('');
    const { error } = await supabase.from('task_types').update({ is_active: !task.is_active }).eq('id', task.id);
    if (error) { setErr(error.message); return; }
    onRefetch();
  };

  const handleDelete = async (task: TaskType) => {
    if (deletingId !== null) return;
    setDeletingId(task.id);
    setErr('');
    try {
      const [assignmentRes, callPlanRes] = await Promise.all([
        supabase.from('daily_assignments').select('id', { count: 'exact', head: true }).eq('task_type_id', task.id).gte('date', PLANNER_START_DATE),
        supabase.from('daily_call_plans').select('id', { count: 'exact', head: true }).eq('task_type_id', task.id),
      ]);
      if (assignmentRes.error || callPlanRes.error) {
        setErr('Could not check the linked assignments and call plans. Please try again.');
        return;
      }

      const assignmentCount = assignmentRes.count ?? 0;
      const callPlanCount = callPlanRes.count ?? 0;
      if (assignmentCount > 0) {
        setErr(`Cannot delete “${task.name}” because it is used by ${assignmentCount} saved assignment${assignmentCount === 1 ? '' : 's'} dated on or after ${PLANNER_START_DATE}. Use Hide instead to preserve these assignments and remove it from future planning.`);
        return;
      }
      const details = [
        callPlanCount > 0 ? `${callPlanCount} call plan${callPlanCount === 1 ? '' : 's'}` : '',
      ].filter(Boolean).join(' and ');
      const linkedRecordsWarning = details
        ? ` This will also permanently delete ${details}. Task references in the assignment history will be cleared.`
        : ' Any task references in the assignment history will be cleared.';
      if (!window.confirm(`Permanently delete “${task.name}”?${linkedRecordsWarning} This cannot be undone.`)) return;

      const { error } = await supabase.from('task_types').delete().eq('id', task.id);
      if (error) { setErr(error.message); return; }
      if (editingId === task.id) setEditingId(null);
      onRefetch();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not delete this task type.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 p-3 sm:space-y-6 sm:p-6">
      <div>
        <h2 className="mb-1 text-lg font-bold text-slate-800">Task Types</h2>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <h3 className="mb-3 text-sm font-semibold text-slate-700">Add New Task Type</h3>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <input value={name} onChange={event => setName(event.target.value)}
              onKeyDown={event => event.key === 'Enter' && handleAdd()}
              placeholder="Task name..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
          </div>
          <div className="flex flex-wrap gap-1.5 pb-0.5" aria-label="Choose task color">
            {PRESET_COLORS.map(preset => (
              <button key={preset} type="button" onClick={() => setColor(preset)} aria-label={`Choose ${preset} color`} aria-pressed={color === preset}
                className={`${COLOR_BUTTON_CLASS} ${color === preset ? 'scale-110 border-slate-800' : 'border-transparent hover:scale-105'}`}
                style={{ background: preset }} />
            ))}
          </div>
          <button onClick={handleAdd} disabled={saving || !name.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:opacity-50 sm:w-auto">
            <Plus size={15} />{saving ? 'Adding...' : 'Add'}
          </button>
        </div>
        {err && <p role="alert" className="mt-2 text-sm text-red-500">{err}</p>}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <h3 className="text-sm font-semibold text-slate-700">All Task Types</h3>
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <button type="button" onClick={() => setStatusFilter('all')} aria-pressed={statusFilter === 'all'} className={`rounded-full px-2.5 py-1 ${statusFilter === 'all' ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>All {taskTypes.length}</button>
            <button type="button" onClick={() => setStatusFilter('active')} aria-pressed={statusFilter === 'active'} className={`rounded-full px-2.5 py-1 ${statusFilter === 'active' ? 'bg-green-700 text-white' : 'bg-green-50 text-green-700 hover:bg-green-100'}`}>Active {activeTaskCount}</button>
            <button type="button" onClick={() => setStatusFilter('inactive')} aria-pressed={statusFilter === 'inactive'} className={`rounded-full px-2.5 py-1 ${statusFilter === 'inactive' ? 'bg-slate-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>Inactive {inactiveTaskCount}</button>
          </div>
        </div>
        {filteredTaskTypes.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">{taskTypes.length === 0 ? 'No task types yet.' : `No ${statusFilter} task types.`}</p>
        ) : (
          <ul className="divide-y divide-slate-50">
            {filteredTaskTypes.map(task => (
              <li key={task.id} className="flex flex-col gap-3 px-5 py-3 transition-colors hover:bg-slate-50/60 sm:flex-row sm:items-center sm:justify-between">
                {editingId === task.id ? (
                  <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                    <input autoFocus value={editName} onChange={event => setEditName(event.target.value)}
                      onKeyDown={event => event.key === 'Enter' && saveEdit(task)} aria-label={`Edit ${task.name} name`}
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
                    <div className="flex flex-wrap gap-1.5" aria-label="Choose task color">
                      {PRESET_COLORS.map(preset => (
                        <button key={preset} type="button" onClick={() => setEditColor(preset)} aria-label={`Choose ${preset} color`} aria-pressed={editColor === preset}
                          className={`${COLOR_BUTTON_CLASS} ${editColor === preset ? 'scale-110 border-slate-800' : 'border-transparent hover:scale-105'}`}
                          style={{ background: preset }} />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="h-4 w-4 flex-shrink-0 rounded" style={{ background: task.color, opacity: task.is_active ? 1 : 0.3 }} />
                    <span className={`break-words text-sm font-medium ${task.is_active ? 'text-slate-800' : 'text-slate-400 line-through'}`}>{task.name}</span>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-1 sm:shrink-0">
                  {editingId === task.id ? (
                    <>
                      <button onClick={() => saveEdit(task)} disabled={saving || !editName.trim()} className="flex items-center gap-1.5 rounded-lg p-2 text-green-700 hover:bg-green-50 disabled:opacity-40" title="Save changes" aria-label="Save task changes"><Check size={16} /><span className="text-sm">Save</span></button>
                      <button onClick={() => setEditingId(null)} disabled={saving} className="flex items-center gap-1.5 rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40" title="Cancel editing" aria-label="Cancel editing"><X size={16} /><span className="text-sm">Cancel</span></button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => startEdit(task)} disabled={deletingId !== null} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40" title="Edit task type"><Pencil size={13} />Edit</button>
                      <button onClick={() => toggleActive(task)} disabled={saving || deletingId !== null}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-40 ${task.is_active ? 'text-slate-500 hover:bg-slate-100' : 'text-green-600 hover:bg-green-50'}`}>
                        {task.is_active ? <><EyeOff size={13} />Hide</> : <><Eye size={13} />Show</>}
                      </button>
                      <button onClick={() => handleDelete(task)} disabled={deletingId !== null || saving}
                        className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-red-500 transition-colors hover:bg-red-50 disabled:opacity-40"
                        title="Permanently delete task type">
                        <Trash2 size={13} />{deletingId === task.id ? 'Deleting...' : 'Delete'}
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
