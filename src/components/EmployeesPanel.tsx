import { useState } from 'react';
import { Check, Pencil, Plus, UserCheck, UserX, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Employee } from '@/types';

interface Props { employees: Employee[]; onRefetch: () => void }

export default function EmployeesPanel({ employees, onRefetch }: Props) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');

  const handleAdd = async () => {
    if (!name.trim()) return;
    setSaving(true); setErr('');
    const maxOrder = Math.max(0, ...employees.map(e => e.sort_order));
    const normalizedCode = code.replace(/\D/g, '') || null;
    const { error } = await supabase.from('employees').insert({ employee_code: normalizedCode, name: name.trim(), sort_order: maxOrder + 1 });
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setName(''); setCode(''); onRefetch();
  };

  const startEdit = (employee: Employee) => {
    setEditingId(employee.id); setEditCode(employee.employee_code ?? ''); setEditName(employee.name); setErr('');
  };

  const saveEdit = async (employee: Employee) => {
    if (!editName.trim()) return;
    setSaving(true); setErr('');
    const { error } = await supabase.from('employees').update({ employee_code: editCode.replace(/\D/g, '') || null, name: editName.trim() }).eq('id', employee.id);
    setSaving(false);
    if (error) { setErr(error.message); return; }
    setEditingId(null); onRefetch();
  };

  const toggleActive = async (emp: Employee) => {
    await supabase.from('employees').update({ is_active: !emp.is_active }).eq('id', emp.id);
    onRefetch();
  };

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-1">Staff Members</h2>
        <p className="text-sm text-slate-500">Use a stable code for imports. Deactivate staff instead of deleting them so old assignments remain intact.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Add New Staff Member</h3>
        <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr_auto] gap-2">
          <input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="Code e.g. 001" inputMode="numeric" pattern="[0-9]*" maxLength={20} className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
          <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAdd()} placeholder="Full name..." className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" />
          <button onClick={handleAdd} disabled={saving || !name.trim()} className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"><Plus size={15} />{saving ? 'Adding...' : 'Add'}</button>
        </div>
        {err && <p className="mt-2 text-xs text-red-500">{err}</p>}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between"><h3 className="text-sm font-semibold text-slate-700">All Staff</h3><span className="text-xs text-slate-400">{employees.filter(e => e.is_active).length} active</span></div>
        {employees.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">No staff members yet.</p> : <ul className="divide-y divide-slate-50">
          {employees.map(emp => editingId === emp.id ? (
            <li key={emp.id} className="px-5 py-3 bg-slate-50/70"><div className="grid grid-cols-1 sm:grid-cols-[150px_1fr_auto_auto] gap-2 items-center">
              <input value={editCode} onChange={e => setEditCode(e.target.value.replace(/\D/g, ''))} placeholder="Code" inputMode="numeric" pattern="[0-9]*" maxLength={20} className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
              <input value={editName} onChange={e => setEditName(e.target.value)} placeholder="Full name" className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
              <button onClick={() => saveEdit(emp)} disabled={saving || !editName.trim()} className="p-2 rounded-lg text-green-600 hover:bg-green-100 disabled:opacity-50" title="Save"><Check size={16} /></button>
              <button onClick={() => setEditingId(null)} className="p-2 rounded-lg text-slate-500 hover:bg-slate-200" title="Cancel"><X size={16} /></button>
            </div></li>
          ) : (
            <li key={emp.id} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50/60 transition-colors">
              <div className="flex items-center gap-3 min-w-0"><div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${emp.is_active ? 'bg-slate-100 text-slate-700' : 'bg-slate-50 text-slate-300'}`}>{emp.name.charAt(0)}</div><div className="min-w-0"><div className="flex items-center gap-2"><span className={`text-sm font-medium truncate ${emp.is_active ? 'text-slate-800' : 'text-slate-400 line-through'}`}>{emp.name}</span>{emp.employee_code && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">{emp.employee_code}</span>}</div><p className="text-[10px] text-slate-400">{emp.is_active ? 'Active' : 'Inactive'}</p></div></div>
              <div className="flex items-center gap-1"><button onClick={() => startEdit(emp)} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg" title="Edit code or name"><Pencil size={14} /></button><button onClick={() => toggleActive(emp)} className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${emp.is_active ? 'text-red-600 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'}`}>{emp.is_active ? <><UserX size={13} />Deactivate</> : <><UserCheck size={13} />Activate</>}</button></div>
            </li>
          ))}
        </ul>}
      </div>
    </div>
  );
}
