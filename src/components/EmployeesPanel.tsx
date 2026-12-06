import { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Employee } from '@/types';

interface Props { employees: Employee[]; onRefetch: () => void }

const EXIT_REASONS = ['Resign', 'Absconded', 'Urgent Resign'] as const;
type ExitReason = typeof EXIT_REASONS[number];

export default function EmployeesPanel({ employees, onRefetch }: Props) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [joinDate, setJoinDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editJoinDate, setEditJoinDate] = useState('');
  const [editLeaveDate, setEditLeaveDate] = useState('');
  const [editExitReason, setEditExitReason] = useState<ExitReason | ''>('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleAdd = async () => {
    if (!name.trim()) return;
    setSaving(true); setErr('');
    const maxOrder = Math.max(0, ...employees.map(e => e.sort_order));
    const normalizedCode = code.replace(/\D/g, '') || null;
    if (normalizedCode && employees.some(employee => employee.employee_code === normalizedCode)) {
      setSaving(false); setErr(`Employee code ${normalizedCode} is already in use.`); return;
    }
    const { error } = await supabase.from('employees').insert({ employee_code: normalizedCode, name: name.trim(), join_date: joinDate || null, sort_order: maxOrder + 1 });
    setSaving(false);
    if (error) { setErr(error.code === '23505' ? `Employee code ${normalizedCode} is already in use.` : error.message); return; }
    setName(''); setCode(''); setJoinDate(''); onRefetch();
  };

  const startEdit = (employee: Employee) => {
    setEditingId(employee.id);
    setEditCode(employee.employee_code ?? '');
    setEditName(employee.name);
    setEditJoinDate(employee.join_date ?? '');
    setEditLeaveDate(employee.leave_date ?? '');
    setEditExitReason(employee.exit_reason ?? '');
    setErr('');
  };

  const saveEdit = async (employee: Employee) => {
    if (!editName.trim()) return;
    if (editLeaveDate && !editExitReason) { setErr('Choose an exit reason when a leave date is entered.'); return; }
    setSaving(true); setErr('');
    const normalizedCode = editCode.replace(/\D/g, '') || null;
    if (normalizedCode && employees.some(item => item.id !== employee.id && item.employee_code === normalizedCode)) {
      setSaving(false); setErr(`Employee code ${normalizedCode} is already in use.`); return;
    }
    const { error } = await supabase.from('employees').update({
      employee_code: normalizedCode,
      name: editName.trim(),
      join_date: editJoinDate || null,
      leave_date: editLeaveDate || null,
      exit_reason: editLeaveDate ? editExitReason || null : null,
      is_active: !editLeaveDate,
    }).eq('id', employee.id);
    setSaving(false);
    if (error) { setErr(error.code === '23505' ? `Employee code ${normalizedCode} is already in use.` : error.message); return; }
    setEditingId(null); onRefetch();
  };

  const toggleSelected = (id: string) => {
    setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  };

  const deleteEmployees = async (ids: string[]) => {
    if (ids.length === 0) return;
    const selectedEmployees = employees.filter(employee => ids.includes(employee.id));
    const confirmed = window.confirm(`Delete ${selectedEmployees.length} selected staff member${selectedEmployees.length === 1 ? '' : 's'}? This is allowed only when they have no assignments, leave records, or assignment history.`);
    if (!confirmed) return;

    setSaving(true); setErr('');
    const blockedNames: string[] = [];
    for (const employee of selectedEmployees) {
      const [assignments, leave, history] = await Promise.all([
        supabase.from('daily_assignments').select('id', { count: 'exact', head: true }).eq('employee_id', employee.id),
        supabase.from('leave_entries').select('id', { count: 'exact', head: true }).eq('employee_id', employee.id),
        supabase.from('assignment_history').select('id', { count: 'exact', head: true }).eq('employee_id', employee.id),
      ]);
      if (assignments.error || leave.error || history.error) {
        setSaving(false);
        setErr('Could not verify employee history. Please try again.');
        return;
      }
      if ((assignments.count ?? 0) > 0 || (leave.count ?? 0) > 0 || (history.count ?? 0) > 0) blockedNames.push(employee.name);
    }

    if (blockedNames.length > 0) {
      setSaving(false);
      setErr(`Cannot permanently delete: ${blockedNames.join(', ')}. Deactivate them instead so their history remains intact.`);
      return;
    }

    const { error } = await supabase.from('employees').delete().in('id', ids);
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setSelectedIds([]);
    onRefetch();
  };

  const deleteSelected = async () => deleteEmployees(selectedIds);

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-1">Staff Members</h2>
        <p className="text-sm text-slate-500">Use a stable code for imports. Select staff below to delete only records with no history; deactivate staff with existing history.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Add New Staff Member</h3>
        <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_155px_auto] gap-2">
          <input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="Code e.g. 001" inputMode="numeric" pattern="[0-9]*" maxLength={20} className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
          <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAdd()} placeholder="Full name..." className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
          <input type="date" value={joinDate} onChange={e => setJoinDate(e.target.value)} aria-label="Join date" className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
          <button onClick={handleAdd} disabled={saving || !name.trim()} className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"><Plus size={15} />{saving ? 'Adding...' : 'Add'}</button>
        </div>
        <p className="mt-2 text-xs text-slate-400">The date field is the staff member&apos;s Join Date.</p>
        {err && <p className="mt-2 text-sm text-red-500">{err}</p>}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-3"><div className="flex items-center gap-3"><h3 className="text-sm font-semibold text-slate-700">All Staff</h3><span className="text-sm text-slate-400">{employees.filter(e => e.is_active).length} active</span></div>{selectedIds.length > 0 && <button onClick={deleteSelected} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"><Trash2 size={13} />{saving ? 'Checking...' : `Delete selected (${selectedIds.length})`}</button>}</div>
        {employees.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">No staff members yet.</p> : <ul className="divide-y divide-slate-50">
          {employees.map(emp => editingId === emp.id ? (
            <li key={emp.id} className="px-5 py-4 bg-slate-50/70"><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 items-center">
              <input value={editCode} onChange={e => setEditCode(e.target.value.replace(/\D/g, ''))} placeholder="Code" inputMode="numeric" pattern="[0-9]*" maxLength={20} className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
              <input value={editName} onChange={e => setEditName(e.target.value)} placeholder="Full name" className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
              <label className="text-xs font-semibold text-slate-500">Join Date<input type="date" value={editJoinDate} onChange={e => setEditJoinDate(e.target.value)} className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-normal text-slate-700" /></label>
              <label className="text-xs font-semibold text-slate-500">Leave Date<input type="date" value={editLeaveDate} onChange={e => setEditLeaveDate(e.target.value)} className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-normal text-slate-700" /></label>
              <label className="text-xs font-semibold text-slate-500">Exit reason<select value={editExitReason} onChange={e => setEditExitReason(e.target.value as ExitReason | '')} disabled={!editLeaveDate} className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-normal text-slate-700 disabled:bg-slate-100"><option value="">Choose reason</option>{EXIT_REASONS.map(reason => <option key={reason} value={reason}>{reason}</option>)}</select></label>
              <div className="flex items-center justify-end gap-2"><button onClick={() => saveEdit(emp)} disabled={saving || !editName.trim()} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-green-700 hover:bg-green-100 disabled:opacity-50" title="Save"><Check size={16} />Save</button><button onClick={() => setEditingId(null)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-200" title="Cancel"><X size={16} />Cancel</button></div>
            </div></li>
          ) : (
            <li key={emp.id} className="flex flex-col gap-3 px-5 py-4 hover:bg-slate-50/60 transition-colors sm:flex-row sm:items-center sm:justify-between"><div className="flex items-start gap-3 min-w-0"><input type="checkbox" checked={selectedIds.includes(emp.id)} onChange={() => toggleSelected(emp.id)} aria-label={`Select ${emp.name}`} className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-700 focus:ring-slate-400" /><div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${emp.is_active ? 'bg-slate-100 text-slate-700' : 'bg-slate-50 text-slate-300'}`}>{emp.name.charAt(0)}</div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className={`text-sm font-medium truncate ${emp.is_active ? 'text-slate-800' : 'text-slate-400 line-through'}`}>{emp.name}</span>{emp.employee_code && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-sm font-bold text-slate-500">{emp.employee_code}</span>}<span className={`rounded-full px-2 py-0.5 text-xs font-bold ${emp.is_active ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-500'}`}>{emp.is_active ? 'Active' : 'Inactive'}</span></div><div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><span>Join: {emp.join_date || '—'}</span><span>Leave: {emp.leave_date || '—'}</span>{emp.exit_reason && <span className="font-semibold text-red-600">{emp.exit_reason}</span>}</div></div></div>
              <div className="flex items-center gap-1 self-end sm:self-center"><button onClick={() => startEdit(emp)} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg" title="Edit staff details"><Pencil size={14} /></button><button onClick={() => deleteEmployees([emp.id])} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg disabled:opacity-50" title="Permanently delete employee"><Trash2 size={13} />Delete</button></div>
            </li>
          ))}
        </ul>}
      </div>
    </div>
  );
}
