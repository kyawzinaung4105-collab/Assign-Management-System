import { ChangeEvent, useRef, useState } from 'react';
import { Check, Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Employee } from '@/types';
import { exitReasonLabel } from '@/utils/labels';

interface Props { employees: Employee[]; onRefetch: () => void }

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
  const importRef = useRef<HTMLInputElement>(null);

  const handleAdd = async () => {
    if (!name.trim()) return;
    setSaving(true); setErr('');
    const maxOrder = Math.max(0, ...employees.map(e => e.sort_order));
    const normalizedCode = code.replace(/\D/g, '') || null;
    if (normalizedCode && employees.some(employee => employee.employee_code === normalizedCode)) {
      setSaving(false); setErr(`ဝန်ထမ်းကုဒ် ${normalizedCode} ကို အသုံးပြုပြီးဖြစ်သည်။`); return;
    }
    const { error } = await supabase.from('employees').insert({ employee_code: normalizedCode, name: name.trim(), join_date: joinDate || null, sort_order: maxOrder + 1 });
    setSaving(false);
    if (error) { setErr(error.code === '23505' ? `ဝန်ထမ်းကုဒ် ${normalizedCode} ကို အသုံးပြုပြီးဖြစ်သည်။` : 'ဝန်ထမ်းအချက်အလက်ကို သိမ်းဆည်းမရပါ။ ပြန်ကြိုးစားပါ။'); return; }
    setName(''); setCode(''); setJoinDate(''); onRefetch();
  };

  const startEdit = (employee: Employee) => {
    setEditingId(employee.id); setEditCode(employee.employee_code ?? ''); setEditName(employee.name);
    setEditJoinDate(employee.join_date ?? ''); setEditLeaveDate(employee.leave_date ?? ''); setEditExitReason(employee.exit_reason ?? ''); setErr('');
  };

  const saveEdit = async (employee: Employee) => {
    if (!editName.trim()) return;
    if (editLeaveDate && !editExitReason) { setErr('အလုပ်ထွက်ရက် ထည့်ပါက ထွက်ခွာရသည့်အကြောင်းရင်းကို ရွေးပါ။'); return; }
    setSaving(true); setErr('');
    const normalizedCode = editCode.replace(/\D/g, '') || null;
    if (normalizedCode && employees.some(item => item.id !== employee.id && item.employee_code === normalizedCode)) {
      setSaving(false); setErr(`ဝန်ထမ်းကုဒ် ${normalizedCode} ကို အသုံးပြုပြီးဖြစ်သည်။`); return;
    }
    const { error } = await supabase.from('employees').update({ employee_code: normalizedCode, name: editName.trim(), join_date: editJoinDate || null, leave_date: editLeaveDate || null, exit_reason: editLeaveDate ? editExitReason || null : null, is_active: !editLeaveDate }).eq('id', employee.id);
    setSaving(false);
    if (error) { setErr(error.code === '23505' ? `ဝန်ထမ်းကုဒ် ${normalizedCode} ကို အသုံးပြုပြီးဖြစ်သည်။` : 'ဝန်ထမ်းအချက်အလက်ကို သိမ်းဆည်းမရပါ။ ပြန်ကြိုးစားပါ။'); return; }
    setEditingId(null); onRefetch();
  };

  const updateReason = async (employee: Employee, reason: ExitReason | '') => {
    if (!employee.leave_date) { setErr('အလုပ်ထွက်ရသည့်အကြောင်းရင်းကို ရွေးမီ အလုပ်ထွက်ရက်ကို ထည့်ပါ။'); return; }
    setErr('');
    const { error } = await supabase.from('employees').update({ exit_reason: reason || null }).eq('id', employee.id);
    if (error) setErr('ဝန်ထမ်းအချက်အလက်ကို ပြင်ဆင်မရပါ။ ပြန်ကြိုးစားပါ။'); else onRefetch();
  };

  const updateLifecycleDate = async (employee: Employee, field: 'join_date' | 'leave_date', value: string) => {
    setErr('');
    const leaveDate = field === 'leave_date' ? value || null : employee.leave_date;
    const { error } = await supabase.from('employees').update({
      [field]: value || null,
      ...(field === 'leave_date' && !value ? { exit_reason: null } : {}),
      is_active: !leaveDate,
    }).eq('id', employee.id);
    if (error) setErr('ဝန်ထမ်းအချက်အလက်ကို ပြင်ဆင်မရပါ။ ပြန်ကြိုးစားပါ။'); else onRefetch();
  };

  const toggleSelected = (id: string) => setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);

  const deleteEmployees = async (ids: string[]) => {
    if (ids.length === 0) return;
    const selectedEmployees = employees.filter(employee => ids.includes(employee.id));
    if (!window.confirm(`ရွေးထားသော ဝန်ထမ်း ${selectedEmployees.length} ဦးကို ဖျက်မလား။ တာဝန်၊ ခွင့်မှတ်တမ်းနှင့် တာဝန်မှတ်တမ်း လုံးဝမရှိမှသာ အပြီးဖျက်နိုင်ပါသည်။`)) return;
    setSaving(true); setErr('');
    const blockedNames: string[] = [];
    for (const employee of selectedEmployees) {
      const [assignments, leave, history] = await Promise.all([
        supabase.from('daily_assignments').select('id', { count: 'exact', head: true }).eq('employee_id', employee.id),
        supabase.from('leave_entries').select('id', { count: 'exact', head: true }).eq('employee_id', employee.id),
        supabase.from('assignment_history').select('id', { count: 'exact', head: true }).eq('employee_id', employee.id),
      ]);
      if (assignments.error || leave.error || history.error) { setSaving(false); setErr('ဝန်ထမ်း၏ မှတ်တမ်းများကို စစ်ဆေးမရပါ။ ပြန်ကြိုးစားပါ။'); return; }
      if ((assignments.count ?? 0) > 0 || (leave.count ?? 0) > 0 || (history.count ?? 0) > 0) blockedNames.push(employee.name);
    }
    if (blockedNames.length > 0) { setSaving(false); setErr(`အပြီးဖျက်၍မရပါ — ${blockedNames.join(', ')} တွင် မှတ်တမ်းများရှိနေသည်။ မှတ်တမ်းမပျက်စေရန် အလုပ်ထွက်ရက်ကို ပြင်ဆင်ပါ။`); return; }
    const { error } = await supabase.from('employees').delete().in('id', ids);
    setSaving(false);
    if (error) { setErr('ဝန်ထမ်းအချက်အလက်ကို သိမ်းဆည်းမရပါ။ ပြန်ကြိုးစားပါ။'); return; }
    setSelectedIds([]); onRefetch();
  };

  const handleExport = () => {
    const header = ['Staff Name', 'Staff ID', 'Join Date', 'Leave Date', 'Status', 'Reason'];
    const lines = [header, ...employees.map(employee => [employee.name, employee.employee_code ?? '', formatDate(employee.join_date), formatDate(employee.leave_date), employee.is_active ? 'Active' : 'Inactive', employee.exit_reason ?? ''])].map(row => row.map(csvCell).join(','));
    const blob = new Blob([`${lines.join('\n')}\n`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'staff-roster.csv'; anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = () => {
    const headers = ['Staff Name', 'Staff ID', 'Join Date', 'Leave Date', 'Status', 'Reason'];
    const blob = new Blob([`${headers.map(csvCell).join(',')}\n`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'staff-roster-template.csv'; anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSaving(true); setErr('');
    try {
      const rows = parseCsv(await file.text());
      if (rows.length < 2) throw new Error('CSV ဖိုင်တွင် ဝန်ထမ်းဒေတာ မပါပါ။');
      const headers = rows[0].map(header => header.trim().toLowerCase());
      const indexOf = (...names: string[]) => names.map(name => headers.indexOf(name)).find(index => index >= 0) ?? -1;
      const nameIndex = indexOf('staff name', 'name');
      const idIndex = indexOf('staff id', 'employee id', 'code');
      const joinIndex = indexOf('join date', 'join_date');
      const leaveIndex = indexOf('leave date', 'leave_date');
      const reasonIndex = indexOf('reason', 'exit reason', 'exit_reason');
      if (nameIndex < 0) throw new Error('CSV ဖိုင်တွင် Staff Name ကော်လံ ပါရပါမည်။');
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
        if (result.error) throw new Error(`${staffName} — ဒေတာတင်သွင်းမရပါ။ အချက်အလက်ကို စစ်ဆေးပြီး ပြန်ကြိုးစားပါ။`);
        imported += 1;
      }
      setErr(`ဝန်ထမ်းမှတ်တမ်း ${imported} ခု ထည့်သွင်းပြီးပါပြီ။`);
      onRefetch();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'CSV ဖိုင်ကို ထည့်သွင်းမရပါ။');
    } finally { setSaving(false); }
  };

  return (
    <div className="max-w-5xl mx-auto p-3 sm:p-6 space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div><h2 className="text-lg font-bold text-slate-800 mb-1">ဝန်ထမ်းများ</h2><p className="text-sm text-slate-500">ဝန်ထမ်းတစ်ဦးချင်းစီ၏ အလုပ်ဝင်ရက်၊ အလုပ်ထွက်ရက်၊ အခြေအနေနှင့် ထွက်ခွာရသည့်အကြောင်းရင်းကို စီမံပါ။</p></div>
        <div className="flex flex-wrap items-center gap-2"><input ref={importRef} type="file" accept=".csv,text/csv" onChange={handleImport} className="hidden" /><button onClick={handleDownloadTemplate} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Download size={14} />ပုံစံဖိုင်</button><button onClick={() => importRef.current?.click()} disabled={saving} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Upload size={14} />တင်သွင်းရန်</button><button onClick={handleExport} disabled={employees.length === 0} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download size={14} />ထုတ်ယူရန်</button></div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">ဝန်ထမ်းအသစ် ထည့်ရန်</h3><p className="mb-3 text-xs leading-5 text-slate-500">CSV ပုံစံဖိုင်၏ ကော်လံခေါင်းစဉ်များကို စနစ်နှင့် ကိုက်ညီစေရန် အင်္ဂလိပ်လိုထားပါသည်။</p>
        <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_155px_auto] gap-2"><input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="ဝန်ထမ်းကုဒ် ဥပမာ 001" inputMode="numeric" maxLength={20} className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" /><input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAdd()} placeholder="အမည်အပြည့်အစုံ…" className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" /><input type="date" value={joinDate} onChange={e => setJoinDate(e.target.value)} aria-label="အလုပ်ဝင်ရက်" className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300" /><button onClick={handleAdd} disabled={saving || !name.trim()} className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"><Plus size={15} />{saving ? 'ထည့်သွင်းနေသည်…' : 'ထည့်ရန်'}</button></div>
        {err && <p className={`mt-2 text-sm ${err.startsWith('ဝန်ထမ်းမှတ်တမ်း') ? 'text-green-600' : 'text-red-500'}`}>{err}</p>}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between gap-3"><div className="flex items-center gap-3"><h3 className="text-sm font-semibold text-slate-700">ဝန်ထမ်းစာရင်း</h3><span className="text-sm text-slate-400">{employees.filter(employee => employee.is_active).length} ဦး အလုပ်လုပ်နေ / {employees.length} ဦး စုစုပေါင်း</span></div>{selectedIds.length > 0 && <button onClick={() => deleteEmployees(selectedIds)} disabled={saving} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"><Trash2 size={13} />ရွေးထားသည်ကို ဖျက်ရန် ({selectedIds.length})</button>}</div>
        {employees.length === 0 ? <p className="text-sm text-slate-400 text-center py-8">ဝန်ထမ်းမရှိသေးပါ။</p> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] border-collapse"><thead><tr className="border-b border-slate-100 bg-slate-50/70 text-left"><th className="px-5 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">ဝန်ထမ်းအမည်</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">ဝန်ထမ်းကုဒ်</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">အလုပ်ဝင်ရက်</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">အလုပ်ထွက်ရက်</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">အခြေအနေ</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">အကြောင်းရင်း</th><th className="px-3 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">လုပ်ဆောင်ချက်</th></tr></thead><tbody className="divide-y divide-slate-50">{employees.map(employee => editingId === employee.id ? <tr key={employee.id} className="bg-slate-50/70"><td className="px-5 py-3"><input value={editName} onChange={e => setEditName(e.target.value)} className="w-full border border-slate-200 rounded-lg px-2.5 py-2 text-sm" /></td><td className="px-3 py-3"><input value={editCode} onChange={e => setEditCode(e.target.value.replace(/\D/g, ''))} className="w-28 border border-slate-200 rounded-lg px-2.5 py-2 text-sm" /></td><td className="px-3 py-3"><input type="date" value={editJoinDate} onChange={e => setEditJoinDate(e.target.value)} className="border border-slate-200 rounded-lg px-2 py-2 text-sm" /></td><td className="px-3 py-3"><input type="date" value={editLeaveDate} onChange={e => setEditLeaveDate(e.target.value)} className="border border-slate-200 rounded-lg px-2 py-2 text-sm" /></td><td className="px-3 py-3 text-sm font-semibold text-slate-500">{editLeaveDate ? 'အလုပ်မလုပ်တော့' : 'အလုပ်လုပ်နေ'}</td><td className="px-3 py-3"><select value={editExitReason} onChange={e => setEditExitReason(e.target.value as ExitReason | '')} disabled={!editLeaveDate} className="border border-slate-200 rounded-lg px-2 py-2 text-sm disabled:bg-slate-100"><option value="">အကြောင်းရင်း ရွေးပါ</option>{EXIT_REASONS.map(reason => <option key={reason} value={reason}>{exitReasonLabel(reason)}</option>)}</select></td><td className="px-3 py-3"><div className="flex gap-1"><button onClick={() => saveEdit(employee)} disabled={saving || !editName.trim()} className="p-2 rounded-lg text-green-600 hover:bg-green-100 disabled:opacity-50" title="သိမ်းရန်"><Check size={16} /></button><button onClick={() => setEditingId(null)} className="p-2 rounded-lg text-slate-500 hover:bg-slate-200" title="မလုပ်တော့ပါ"><X size={16} /></button></div></td></tr> : <tr key={employee.id} className="hover:bg-slate-50/60"><td className="px-5 py-3"><div className="flex items-center gap-2"><input type="checkbox" checked={selectedIds.includes(employee.id)} onChange={() => toggleSelected(employee.id)} aria-label={`${employee.name} ကို ရွေးရန်`} className="h-4 w-4 rounded border-slate-300" /><span className={`text-sm font-medium ${employee.is_active ? 'text-slate-800' : 'text-slate-400 line-through'}`}>{employee.name}</span></div></td><td className="px-3 py-3 text-sm font-semibold text-slate-600">{employee.employee_code || '—'}</td><td className="px-3 py-3"><input type="date" value={employee.join_date ?? ''} onChange={e => updateLifecycleDate(employee, 'join_date', e.target.value)} disabled={saving} className="w-[142px] border border-slate-200 rounded-lg bg-white px-2 py-1.5 text-sm text-slate-700 disabled:bg-slate-50" aria-label={`${employee.name} ၏ အလုပ်ဝင်ရက်`} /></td><td className="px-3 py-3"><input type="date" value={employee.leave_date ?? ''} onChange={e => updateLifecycleDate(employee, 'leave_date', e.target.value)} disabled={saving} className="w-[142px] border border-slate-200 rounded-lg bg-white px-2 py-1.5 text-sm text-slate-700 disabled:bg-slate-50" aria-label={`${employee.name} ၏ အလုပ်ထွက်ရက်`} /></td><td className="px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${employee.is_active ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-500'}`}>{employee.is_active ? 'အလုပ်လုပ်နေ' : 'အလုပ်မလုပ်တော့'}</span></td><td className="px-3 py-3"><select value={employee.exit_reason ?? ''} onChange={e => updateReason(employee, e.target.value as ExitReason | '')} disabled={!employee.leave_date || saving} className="border border-slate-200 rounded-lg bg-white px-2 py-1.5 text-sm text-slate-700 disabled:bg-slate-50 disabled:text-slate-400"><option value="">—</option>{EXIT_REASONS.map(reason => <option key={reason} value={reason}>{exitReasonLabel(reason)}</option>)}</select></td><td className="px-3 py-3"><div className="flex items-center gap-1"><button onClick={() => startEdit(employee)} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg" title="ဝန်ထမ်းအချက်အလက် ပြင်ရန်"><Pencil size={14} /></button><button onClick={() => deleteEmployees([employee.id])} disabled={saving} className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50" title="ဝန်ထမ်းဖျက်ရန်"><Trash2 size={14} /></button></div></td></tr>)}</tbody></table></div>}
      </div>
    </div>
  );
}
