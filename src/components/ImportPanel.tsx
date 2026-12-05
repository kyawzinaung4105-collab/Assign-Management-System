import { useMemo, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '@/lib/supabase';
import type { Employee, TaskType } from '@/types';
import { PLANNER_START_DATE } from '@/config/planner';

const TASK_COLORS: Record<string, string> = {
  Inbound: '#3B82F6', Recall: '#F97316', Post: '#22C55E', 'Loan&Saving': '#A855F7',
  Collection: '#0EA5E9', Check: '#14B8A6', Overdue: '#EF4444', Miss: '#F59E0B', Month: '#6366F1', Weekend: '#64748B',
};

interface ImportPanelProps { employees: Employee[]; taskTypes: TaskType[]; onRefetch: () => void }
interface EmployeeRow { code: string; name: string; active: boolean }
interface HistoryCell { date: string; code: string; value: string }
interface WorkbookData { employees: EmployeeRow[]; cells: HistoryCell[]; dates: string[]; mappingIssues: string[] }

function sqlDate(value: unknown): string | null {
  if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (!parsed) return null;
    return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
  }
  const text = String(value ?? '').trim();
  if (!text) return null;
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return null;
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
}

function employeeInitials(name: string): string {
  return name.split(/\s+/).filter(Boolean).map(part => part[0]).join('').toUpperCase();
}

function normalizedName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

async function parseWorkbook(file: File): Promise<WorkbookData> {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
  const employeeSheet = workbook.Sheets['Employee Codes'];
  const historySheet = workbook.Sheets['Assignment History'];
  if (!employeeSheet || !historySheet) throw new Error('The workbook must contain Employee Codes and Assignment History sheets.');
  const employeeRows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(employeeSheet, { header: 1, raw: true });
  const employees = employeeRows.slice(1).filter(row => row[0] && row[1]).map(row => ({ code: String(row[0]).trim(), name: String(row[1]).trim(), active: String(row[2] ?? 'Yes').toLowerCase() === 'yes' }));
  const historyRows = XLSX.utils.sheet_to_json<(string | number | Date | null)[]>(historySheet, { header: 1, raw: true });
  const header = historyRows[0]?.map(value => String(value ?? '').trim()) ?? [];
  const cells: HistoryCell[] = [];
  const dates = new Set<string>();
  const preStartDates = new Set<string>();
  const mappingIssues: string[] = [];
  const headerCodes = header.slice(1).filter(Boolean);
  const headerEmployeeCodes = new Map<string, string>();
  for (const headerCode of headerCodes) {
    const matches = employees.filter(employee => employeeInitials(employee.name) === headerCode.toUpperCase() || employeeInitials(employee.name) === employeeInitials(headerCode) || normalizedName(employee.name) === normalizedName(headerCode));
    if (matches.length === 0) mappingIssues.push(`မတွေ့ပါ: “${headerCode}” — Employee Codes sheet ထဲက နာမည်နဲ့ ကိုက်အောင်ပြင်ပါ။`);
    else if (matches.length > 1) mappingIssues.push(`ထပ်နေပါသည်: “${headerCode}” — ${matches.map(employee => employee.name).join(', ')}`);
    else headerEmployeeCodes.set(headerCode, matches[0].code);
  }
  for (const row of historyRows.slice(1)) {
    const date = sqlDate(row[0]);
    if (!date) continue;
    if (date < PLANNER_START_DATE) preStartDates.add(date);
    dates.add(date);
    header.slice(1).forEach((headerCode, index) => {
      const value = row[index + 1];
      const employeeCode = headerEmployeeCodes.get(headerCode);
      if (employeeCode && value !== null && value !== undefined && String(value).trim()) cells.push({ date, code: employeeCode, value: String(value).trim() });
    });
  }
  if (preStartDates.size > 0) {
    throw new Error(`This planner starts on ${PLANNER_START_DATE}. Remove pre-start dates from the workbook: ${[...preStartDates].sort().join(', ')}`);
  }
  if (employees.length === 0 || cells.length === 0) throw new Error('No importable employee or assignment rows were found.');
  return { employees, cells, dates: [...dates].sort(), mappingIssues: [...new Set(mappingIssues)] };
}

export default function ImportPanel({ employees, taskTypes, onRefetch }: ImportPanelProps) {
  const [data, setData] = useState<WorkbookData | null>(null);
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const summary = useMemo(() => {
    if (!data) return null;
    const leave = data.cells.filter(cell => cell.value.toLowerCase() === 'leave').length;
    return { employees: data.employees.length, cells: data.cells.length, leave, assignments: data.cells.length - leave, from: data.dates[0], to: data.dates[data.dates.length - 1] };
  }, [data]);
  const mappingIssues = data?.mappingIssues ?? [];

  const handleFile = async (file?: File) => {
    if (!file) return;
    setLoading(true); setError(''); setMessage(''); setDone(false);
    try { setData(await parseWorkbook(file)); setFileName(file.name); }
    catch (e) { setData(null); setFileName(''); setError(e instanceof Error ? e.message : 'Could not read this workbook.'); }
    finally { setLoading(false); }
  };

  const importWorkbook = async () => {
    if (!data) return;
    setLoading(true); setError(''); setMessage(''); setDone(false);
    try {
      const currentEmployees = [...employees];
      const employeeIds = new Map<string, string>();
      for (const row of data.employees) {
        let existing = currentEmployees.find(employee => employee.employee_code === row.code || employee.name === row.name);
        let isNewEmployee = false;
        if (existing) {
          const result = await supabase.from('employees').update({ employee_code: row.code, name: row.name, is_active: row.active }).eq('id', existing.id).select('*').single();
          if (result.error) throw result.error;
          existing = result.data;
        } else {
          const result = await supabase.from('employees').insert({ employee_code: row.code, name: row.name, is_active: row.active, sort_order: currentEmployees.length }).select('*').single();
          if (result.error) throw result.error;
          existing = result.data;
          isNewEmployee = true;
        }
        if (!existing) throw new Error(`Could not resolve employee ${row.name}.`);
        if (isNewEmployee) currentEmployees.push(existing);
        employeeIds.set(row.code, existing.id);
      }

      const currentTasks = [...taskTypes];
      const taskNames = [...new Set(data.cells.filter(cell => cell.value.toLowerCase() !== 'leave').map(cell => cell.value))];
      for (const name of taskNames) {
        if (currentTasks.some(task => task.name.toLowerCase() === name.toLowerCase())) continue;
        const result = await supabase.from('task_types').insert({ name, color: TASK_COLORS[name] ?? '#64748B', sort_order: currentTasks.length }).select('*').single();
        if (result.error) throw result.error;
        currentTasks.push(result.data);
      }
      const taskIds = new Map(currentTasks.map(task => [task.name.toLowerCase(), task.id]));
      const historyRows = data.cells.filter(cell => cell.value.toLowerCase() !== 'leave').flatMap(cell => {
        const employeeId = employeeIds.get(cell.code);
        const taskId = taskIds.get(cell.value.toLowerCase());
        return employeeId && taskId ? [{ date: cell.date, employee_id: employeeId, previous_task_type_id: null, new_task_type_id: taskId, source: 'import' as const, reason: `Imported from ${fileName}` }] : [];
      });
      const today = new Date().toISOString().slice(0, 10);
      const clearHistory = await supabase.from('assignment_history').delete().eq('source', 'import').gte('date', data.dates[0]).lte('date', data.dates[data.dates.length - 1]);
      if (clearHistory.error) throw clearHistory.error;
      const clearAutomaticAssignments = await supabase.from('daily_assignments').delete().eq('is_manual', false).gt('date', today).gte('date', data.dates[0]).lte('date', data.dates[data.dates.length - 1]);
      if (clearAutomaticAssignments.error) throw clearAutomaticAssignments.error;
      if (historyRows.length) { const result = await supabase.from('assignment_history').insert(historyRows); if (result.error) throw result.error; }

      const leaveRows = data.cells.filter(cell => cell.value.toLowerCase() === 'leave').flatMap(cell => {
        const employeeId = employeeIds.get(cell.code);
        return employeeId ? [{ employee_id: employeeId, date: cell.date, leave_type: 'Leave', leave_category: 'Casual Leave', duration: 'Full', half_day: null }] : [];
      });
      if (leaveRows.length) { const result = await supabase.from('leave_entries').upsert(leaveRows, { onConflict: 'employee_id,date' }); if (result.error) throw result.error; }

      const existingAssignments = await supabase.from('daily_assignments').select('date, employee_id, is_manual').gte('date', data.dates[0]).lte('date', data.dates[data.dates.length - 1]);
      if (existingAssignments.error) throw existingAssignments.error;
      const manualKeys = new Set((existingAssignments.data ?? []).filter(row => row.is_manual && row.date > today).map(row => `${row.date}|${row.employee_id}`));
      const importedAssignments = historyRows
        .filter(row => !manualKeys.has(`${row.date}|${row.employee_id}`))
        .map(row => ({ date: row.date, employee_id: row.employee_id, task_type_id: row.new_task_type_id, is_manual: row.date <= today }));
      if (importedAssignments.length) { const result = await supabase.from('daily_assignments').upsert(importedAssignments, { onConflict: 'date,employee_id' }); if (result.error) throw result.error; }
      setMessage(`Imported ${historyRows.length} history rows and ${leaveRows.length} leave rows. Previous imported records in this date range were replaced.`);
      setDone(true); onRefetch();
    } catch (e) { setError(e instanceof Error ? e.message : 'Import failed.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div><h2 className="text-lg font-bold text-slate-800 mb-1">Import 2027 plan data</h2><p className="text-sm text-slate-500">Upload the workbook to add 2027-and-later assignment data. Pre-2027 history is rejected so the fresh-start rule cannot be bypassed accidentally.</p></div>
      <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white p-8 text-center transition-colors hover:border-slate-500 hover:bg-slate-50"><input type="file" accept=".xlsx,.xls" className="hidden" onChange={event => handleFile(event.target.files?.[0])} /><FileSpreadsheet size={32} className="mb-3 text-slate-500" /><span className="text-sm font-semibold text-slate-700">Choose Excel file</span><span className="mt-1 text-xs text-slate-400">.xlsx or .xls · Employee Codes + Assignment History sheets</span>{fileName && <span className="mt-3 rounded bg-slate-100 px-3 py-1 text-xs text-slate-600">{fileName}</span>}</label>
      {loading && <div className="flex items-center gap-2 rounded-lg bg-slate-100 p-3 text-sm text-slate-600"><Loader2 size={16} className="animate-spin" />Working...</div>}
      {summary && <section className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="mb-4 text-sm font-semibold text-slate-700">Import preview</h3><div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{[['Employees', summary.employees], ['History rows', summary.cells], ['Assignments', summary.assignments], ['Leave rows', summary.leave], ['Date range', `${summary.from} → ${summary.to}`]].map(([label, value]) => <div key={String(label)} className="rounded-lg bg-slate-50 p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 text-sm font-semibold text-slate-700">{value}</p></div>)}</div>{mappingIssues.length > 0 && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3"><p className="text-sm font-semibold text-red-700">Employee name mapping မမှန်ပါ။ Excel ကိုပြင်ပြီး ပြန်ရွေးပါ။</p><ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-600">{mappingIssues.map(issue => <li key={issue}>{issue}</li>)}</ul></div>}<p className="mt-4 text-xs leading-5 text-slate-500">Leave values become Leave records. Other values become assignment history. Completed dates are imported as history; future dates can also appear on the schedule.</p><button onClick={importWorkbook} disabled={loading || done || mappingIssues.length > 0} className="mt-5 flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:opacity-50"><Upload size={15} />{done ? 'Imported' : mappingIssues.length > 0 ? 'Fix name mapping first' : 'Import to database'}</button></section>}
      {message && <p className="flex items-center gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-700"><CheckCircle2 size={16} />{message}</p>}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>}
    </div>
  );
}
