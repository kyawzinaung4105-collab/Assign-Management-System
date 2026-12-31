import { ChangeEvent, useRef, useState } from 'react';
import { Check, Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Employee } from '@/types';

interface Props { employees: Employee[]; onRefetch: () => void; canEdit: boolean }

const EXIT_REASONS = ['Resign', 'Absconded', 'Urgent Resign'] as const;
type ExitReason = typeof EXIT_REASONS[number];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDate(value: string | null): string {
  if (!value) return '';
  const [year, month, day] = value.split('-').map(Number);
  return `${String(day).padStart(2, '0')}-${MONTHS[month - 1]}-${String(year).slice(-2)}`;
}

function parseDate(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/^(\d{1,2})[-/ ]([A-Za-z]{3,})[-/ ](\d{2,4})$/);
  if (!match) return null;
  const month = MONTHS.findIndex(item => item.toLowerCase() === match[2].slice(0, 3).toLowerCase()) + 1;
  if (month === 0) return null;
  const yearNumber = Number(match[3]);
  const year = match[3].length === 2 ? (yearNumber >= 70 ? 1900 + yearNumber : 2000 + yearNumber) : yearNumber;
  const date = new Date(year, month - 1, Number(match[1]));
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== Number(match[1])) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(Number(match[1])).padStart(2, '0')}`;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"' && text[i + 1] === '"' && quoted) { cell += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { row.push(cell); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell);
  if (row.some(value => value.trim())) rows.push(row);
  return rows;
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export default function EmployeesPanel({ employees, onRefetch, canEdit }: Props) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [joinDate, setJoinDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editJoinDate, setEditJoinDate] = useState('');
  const [editLeaveDate, setEditLeaveDate] = useState('');
  const [editExitReason, setEditExitReason] = useState<ExitReason | ''>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const importRef = useRef<HTMLInputElement>(null);
  const activeCount = employees.filter(employee => employee.is_active).length;
  const inactiveCount = employees.length - activeCount;
  const filteredEmployees = employees.filter(employee =>
    statusFilter === 'all' || employee.is_active === (statusFilter === 'active'),
  );

  if (!canEdit) return (
    <div className="mx-auto max-w-5xl space-y-5 p-3 sm:p-6">
      <div><h2 className="mb-1 text-lg font-bold text-slate-800">Staff Members</h2></div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-3"><h3 className="mr-2 text-sm font-semibold text-slate-700">Staff roster</h3><button type="button" onClick={() => setStatusFilter('all')} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">All {employees.length}</button><button type="button" onClick={() => setStatusFilter('active')} className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700">Active {activeCount}</button><button type="button" onClick={() => setStatusFilter('inactive')} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">Inactive {inactiveCount}</button></div>
        {filteredEmployees.length === 0 ? <p className="py-8 text-center text-sm text-slate-400">No staff members.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-slate-100 bg-slate-50/70 text-xs uppercase tracking-wider text-slate-500"><th className="px-5 py-3">Staff Name</th><th className="px-3 py-3">Staff ID</th><th className="px-3 py-3">Join Date</th><th className="px-3 py-3">Leave Date</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Reason</th></tr></thead><tbody className="divide-y divide-slate-50">{filteredEmployees.map(employee => <tr key={employee.id}><td className="px-5 py-3 font-medium text-slate-800">{employee.name}</td><td className="px-3 py-3 text-slate-600">{employee.employee_code || '—'}</td><td className="px-3 py-3 text-slate-600">{formatDate(employee.join_date) || '—'}</td><td className="px-3 py-3 text-slate-600">{formatDate(employee.leave_date) || '—'}</td><td className="px-3 py-3">{employee.is_active ? 'Active' : 'Inactive'}</td><td className="px-3 py-3 text-slate-600">{employee.exit_reason || '—'}</td></tr>)}</tbody></table></div>}
      </div>
    </div>
  );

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
    setEditingId(employee.id); setEditCode(employee.employee_code ?? ''); setEditName(employee.name);
    setEditJoinDate(employee.join_date ?? ''); setEditLeaveDate(employee.leave_date ?? ''); setEditExitReason(employee.exit_reason ?? ''); setErr('');
  };

  const saveEdit = async (employee: Employee) => {
    if (!editName.trim()) return;
    if (editLeaveDate && !editExitReason) { setErr('Choose an exit reason when a leave date is entered.'); return; }
    setSaving(true); setErr('');
    const normalizedCode = editCode.replace(/\D/g, '') || null;
    if (normalizedCode && employees.some(item => item.id !== employee.id && item.employee_code === normalizedCode)) {
      setSaving(false); setErr(`Employee code ${normalizedCode} is already in use.`); return;
    }
    const { error } = await supabase.from('employees').update({ employee_code: normalizedCode, name: editName.trim(), join_date: editJoinDate || null, leave_date: editLeaveDate || null, exit_reason: editLeaveDate ? editExitReason || null : null, is_active: !editLeaveDate }).eq('id', employee.id);
    setSaving(false);
    if (error) { setErr(error.code === '23505' ? `Employee code ${normalizedCode} is already in use.` : error.message); return; }
    setEditingId(null); onRefetch();
  };

  const updateReason = async (employee: Employee, reason: ExitReason | '') => {
    if (!employee.leave_date) { setErr('Enter a Leave Date before choosing an exit reason.'); return; }
    setErr('');
    const { error } = await supabase.from('employees').update({ exit_reason: reason || null }).eq('id', employee.id);
    if (error) setErr(error.message); else onRefetch();
  };

  const updateLifecycleDate = async (employee: Employee, field: 'join_date' | 'leave_date', value: string) => {
    setErr('');
    const leaveDate = field === 'leave_date' ? value || null : employee.leave_date;
    const { error } = await supabase.from('employees').update({
      [field]: value || null,
      ...(field === 'leave_date' && !value ? { exit_reason: null } : {}),
      is_active: !leaveDate,
    }).eq('id', employee.id);
    if (error) setErr(error.message); else onRefetch();
  };

  const handleDelete = async (employee: Employee) => {
    const confirmed = window.confirm(
      `Permanently delete ${employee.name}? This also deletes their saved assignments, leave/training entries, and assignment history. This cannot be undone.`,
    );
    if (!confirmed) return;
    setDeletingId(employee.id);
    setErr('');
    const { error } = await supabase.from('employees').delete().eq('id', employee.id);
    setDeletingId(null);
    if (error) { setErr(error.message); return; }
    if (editingId === employee.id) setEditingId(null);
    onRefetch();
  };

  const handleExport = () => {
    if (!canEdit) return;
    const header = ['Staff Name', 'Staff ID', 'Join Date', 'Leave Date', 'Status', 'Reason'];
    const lines = [header, ...employees.map(employee => [employee.name, employee.employee_code ?? '', formatDate(employee.join_date), formatDate(employee.leave_date), employee.is_active ? 'Active' : 'Inactive', employee.exit_reason ?? ''])].map(row => row.map(csvCell).join(','));
    const blob = new Blob([`${lines.join('\n')}\n`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'staff-roster.csv'; anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = () => {
    if (!canEdit) return;
    const headers = ['Staff Name', 'Staff ID', 'Join Date', 'Leave Date', 'Status', 'Reason'];
    const blob = new Blob([`${headers.map(csvCell).join(',')}\n`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'staff-roster-template.csv'; anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!canEdit) { event.target.value = ''; return; }
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSaving(true); setErr('');
    try {
      const rows = parseCsv(await file.text());
      if (rows.length < 2) throw new Error('The CSV file has no staff rows.');
      const headers = rows[0].map(header => header.trim().toLowerCase());
      const indexOf = (...names: string[]) => names.map(name => headers.indexOf(name)).find(index => index >= 0) ?? -1;
      const nameIndex = indexOf('staff name', 'name');
      const idIndex = indexOf('staff id', 'employee id', 'code');
      const joinIndex = indexOf('join date', 'join_date');
      const leaveIndex = indexOf('leave date', 'leave_date');
      const reasonIndex = indexOf('reason', 'exit reason', 'exit_reason');
      if (nameIndex < 0) throw new Error('CSV must include a Staff Name column.');
      let imported = 0;
      for (const row of rows.slice(1)) {
        const staffName = (row[nameIndex] ?? '').trim();
        if (!staffName) continue;
        const staffCode = idIndex >= 0 ? (row[idIndex] ?? '').replace(/\D/g, '') || null : null;
        const parsedJoin = joinIndex >= 0 ? parseDate(row[joinIndex] ?? '') : null;
        const parsedLeave = leaveIndex >= 0 ? parseDate(row[leaveIndex] ?? '') : null;
        const rawReason = reasonIndex >= 0 ? (row[reasonIndex] ?? '').trim() : '';
        const reason = EXIT_REASONS.includes(rawReason as ExitReason) ? rawReason : '';
        const existing = employees.find(employee => (staffCode && employee.employee_code === staffCode) || employee.name.trim().toLowerCase() === staffName.toLowerCase());
        const payload = { employee_code: staffCode, name: staffName, join_date: parsedJoin, leave_date: parsedLeave, exit_reason: parsedLeave ? reason || null : null, is_active: !parsedLeave };
        const result = existing ? await supabase.from('employees').update(payload).eq('id', existing.id) : await supabase.from('employees').insert({ ...payload, sort_order: Math.max(0, ...employees.map(item => item.sort_order)) + imported + 1 });
        if (result.error) throw new Error(`${staffName}: ${result.error.message}`);
        imported += 1;
      }
      setErr(`Imported ${imported} staff record${imported === 1 ? '' : 's'}.`);
      onRefetch();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Could not import the CSV file.');
    } finally { setSaving(false); }
  };

  return (
    <div className="max-w-5xl mx-auto p-3 sm:p-6 space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div><h2 className="text-lg font-bold text-slate-800 mb-1">Staff Members</h2></div>
        <div className="flex flex-wrap items-center gap-2"><input ref={importRef} type="file" accept=".csv,text/csv" onChange={handleImport} className="hidden" /><button onClick={handleDownloadTemplate} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Download size={14} />Template</button><button onClick={() => importRef.current?.click()} disabled={saving} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Upload size={14} />Import</button><button onClick={handleExport} disabled={employees.length === 0} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download size={14} />Export</button></div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Add New Staff Member</h3>
        <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_155px_auto] gap-2"><input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="Staff ID e.g. 001" inputMode="numeric" maxLength={20} className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" /><input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAdd()} placeholder="Full name..." className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" /><input type="date" value={joinDate} onChange={e => setJoinDate(e.target.value)} aria-label="Join date" className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" /><button onClick={handleAdd} disabled={saving || !name.trim()} className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"><Plus size={15} />{saving ? 'Adding...' : 'Add'}</button></div>
        {err && <p className={`mt-2 text-sm ${err.startsWith('Imported') ? 'text-green-600' : 'text-red-500'}`}>{err}</p>}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-700">Staff roster</h3>
            <button type="button" onClick={() => setStatusFilter('all')} aria-pressed={statusFilter === 'all'} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusFilter === 'all' ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>All {employees.length}</button>
            <button type="button" onClick={() => setStatusFilter('active')} aria-pressed={statusFilter === 'active'} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusFilter === 'active' ? 'bg-green-700 text-white' : 'bg-green-50 text-green-700 hover:bg-green-100'}`}>Active {activeCount}</button>
            <button type="button" onClick={() => setStatusFilter('inactive')} aria-pressed={statusFilter === 'inactive'} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusFilter === 'inactive' ? 'bg-slate-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>Inactive {inactiveCount}</button>
          </div>
        </div>
        {filteredEmployees.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">{employees.length === 0 ? 'No staff members yet.' : `No ${statusFilter} staff members.`}</p> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] border-collapse"><thead><tr className="border-b border-slate-100 bg-slate-50/70 text-left"><th className="px-5 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">Staff Name</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">Staff ID</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">Join Date</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">Leave Date</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">Status</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">Reason</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">Actions</th></tr></thead><tbody className="divide-y divide-slate-50">{filteredEmployees.map(employee => editingId === employee.id ? <tr key={employee.id} className="bg-slate-50/70"><td className="px-5 py-3"><input value={editName} onChange={e => setEditName(e.target.value)} className="w-full border border-slate-200 rounded-lg px-2.5 py-2 text-sm" /></td><td className="px-3 py-3"><input value={editCode} onChange={e => setEditCode(e.target.value.replace(/\D/g, ''))} className="w-28 border border-slate-200 rounded-lg px-2.5 py-2 text-sm" /></td><td className="px-3 py-3"><input type="date" value={editJoinDate} onChange={e => setEditJoinDate(e.target.value)} className="border border-slate-200 rounded-lg px-2 py-2 text-sm" /></td><td className="px-3 py-3"><input type="date" value={editLeaveDate} onChange={e => setEditLeaveDate(e.target.value)} className="border border-slate-200 rounded-lg px-2 py-2 text-sm" /></td><td className="px-3 py-3 text-sm font-semibold text-slate-500">{editLeaveDate ? 'Inactive' : 'Active'}</td><td className="px-3 py-3"><select value={editExitReason} onChange={e => setEditExitReason(e.target.value as ExitReason | '')} disabled={!editLeaveDate} className="border border-slate-200 rounded-lg px-2 py-2 text-sm disabled:bg-slate-100"><option value="">Choose reason</option>{EXIT_REASONS.map(reason => <option key={reason} value={reason}>{reason}</option>)}</select></td><td className="px-3 py-3"><div className="flex gap-1"><button onClick={() => saveEdit(employee)} disabled={saving || !editName.trim()} className="p-2 rounded-lg text-green-600 hover:bg-green-100 disabled:opacity-50" title="Save"><Check size={16} /></button><button onClick={() => setEditingId(null)} className="p-2 rounded-lg text-slate-500 hover:bg-slate-200" title="Cancel"><X size={16} /></button></div></td></tr> : <tr key={employee.id} className="hover:bg-slate-50/60"><td className="px-5 py-3"><span className={`text-sm font-medium ${employee.is_active ? 'text-slate-800' : 'text-slate-400 line-through'}`}>{employee.name}</span></td><td className="px-3 py-3 text-sm font-semibold text-slate-600">{employee.employee_code || '—'}</td><td className="px-3 py-3"><input type="date" value={employee.join_date ?? ''} onChange={e => updateLifecycleDate(employee, 'join_date', e.target.value)} disabled={saving} className="w-[142px] border border-slate-200 rounded-lg bg-white px-2 py-1.5 text-sm text-slate-700 disabled:bg-slate-50" aria-label={`Join date for ${employee.name}`} /></td><td className="px-3 py-3"><input type="date" value={employee.leave_date ?? ''} onChange={e => updateLifecycleDate(employee, 'leave_date', e.target.value)} disabled={saving} className="w-[142px] border border-slate-200 rounded-lg bg-white px-2 py-1.5 text-sm text-slate-700 disabled:bg-slate-50" aria-label={`Leave date for ${employee.name}`} /></td><td className="px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${employee.is_active ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-500'}`}>{employee.is_active ? 'Active' : 'Inactive'}</span></td><td className="px-3 py-3"><select value={employee.exit_reason ?? ''} onChange={e => updateReason(employee, e.target.value as ExitReason | '')} disabled={!employee.leave_date || saving} className="border border-slate-200 rounded-lg bg-white px-2 py-1.5 text-sm text-slate-700 disabled:bg-slate-50 disabled:text-slate-400"><option value="">—</option>{EXIT_REASONS.map(reason => <option key={reason} value={reason}>{reason}</option>)}</select></td><td className="px-3 py-3"><div className="flex items-center gap-1"><button onClick={() => startEdit(employee)} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg" title="Edit staff row"><Pencil size={14} /></button><button onClick={() => handleDelete(employee)} disabled={deletingId !== null} className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg disabled:opacity-40" title="Permanently delete staff and related records" aria-label={`Delete ${employee.name}`}><Trash2 size={14} /></button></div></td></tr>)}</tbody></table></div>}
      </div>
    </div>
  );
}
