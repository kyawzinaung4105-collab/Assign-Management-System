import { useMemo, useState } from 'react';
import { Download, FileText, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { DailyAssignment, Employee, TaskType } from '@/types';
import { addDays, getWeekStart, toDateStr } from '@/utils/dateUtils';
import { formatDateMy, formatWeekdayMy } from '@/utils/locale';

interface Props { employees: Employee[]; taskTypes: TaskType[] }

export default function ReportPanel({ employees, taskTypes }: Props) {
  const [from, setFrom] = useState(toDateStr(getWeekStart(new Date())));
  const [to, setTo] = useState(toDateStr(addDays(getWeekStart(new Date()), 6)));
  const [rows, setRows] = useState<DailyAssignment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const employeeMap = useMemo(() => new Map(employees.map(employee => [employee.id, employee])), [employees]);
  const taskMap = useMemo(() => new Map(taskTypes.map(task => [task.id, task])), [taskTypes]);

  const loadReport = async () => {
    if (!from || !to || from > to) { setError('မှန်ကန်သော ရက်အပိုင်းအခြားကို ရွေးပါ။'); return; }
    setLoading(true);
    setError('');
    const { data, error: queryError } = await supabase.from('daily_assignments').select('*').gte('date', from).lte('date', to).order('date').order('created_at');
    setLoading(false);
    if (queryError) { setError('အစီရင်ခံစာကို ဖတ်မရပါ။ ဒေတာဘေ့စ်ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ပြန်ကြိုးစားပါ။'); return; }
    setRows(data ?? []);
  };

  const exportCsv = () => {
    const header = ['Date', 'Day', 'Staff', 'Call type', 'Assignment'];
    const csvRows = rows.map(row => {
      const date = new Date(row.date + 'T00:00:00');
      return [row.date, formatWeekdayMy(date, 'long'), employeeMap.get(row.employee_id)?.name ?? 'အမည်မသိ', taskMap.get(row.task_type_id)?.name ?? 'အမည်မသိ', row.is_manual ? 'Manual' : 'Auto'];
    });
    const escape = (value: string) => '"' + value.replace(/"/g, '""') + '"';
    const csv = [header, ...csvRows].map(row => row.map(escape).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'assignment-report-' + from + '-' + to + '.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <section className="bg-[#fffdfa] border border-[#e5ded4] rounded-2xl p-5 sm:p-6 shadow-[0_12px_35px_rgba(62,47,33,0.05)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div><p className="text-sm uppercase tracking-[0.18em] font-bold text-[#5a6670]">ဒေတာဘေ့စ် အစီရင်ခံစာ</p><h3 className="mt-1 text-xl font-semibold text-[#252b30]">တာဝန်ခွဲဝေမှုမှတ်တမ်း</h3><p className="mt-1 text-sm text-[#5f6b73]">ဒေတာဘေ့စ်တွင် သိမ်းထားသော တာဝန်မှတ်တမ်းများကို ကြည့်ရှုပြီး ဒေါင်းလုဒ်လုပ်ပါ။</p></div>
          <div className="flex flex-wrap items-end gap-2"><label className="text-sm font-bold uppercase tracking-wider text-[#596770]">မှ<input type="date" value={from} onChange={event => setFrom(event.target.value)} className="mt-1 block h-9 rounded-lg border border-[#ded7ce] bg-white px-2.5 text-sm font-normal tracking-normal text-[#4c555b] outline-none" /></label><label className="text-sm font-bold uppercase tracking-wider text-[#596770]">အထိ<input type="date" value={to} onChange={event => setTo(event.target.value)} className="mt-1 block h-9 rounded-lg border border-[#ded7ce] bg-white px-2.5 text-sm font-normal tracking-normal text-[#4c555b] outline-none" /></label><button onClick={loadReport} disabled={loading} className="h-9 flex items-center gap-2 rounded-lg bg-[#252f3c] px-3.5 text-sm font-semibold text-white hover:bg-[#1b2531] disabled:opacity-50"><RefreshCw size={13} />{loading ? 'ဖတ်နေသည်…' : 'အစမ်းကြည့်ရန်'}</button></div>
        </div>
        {error && <p className="mt-4 rounded-lg border border-[#f6c7bd] bg-[#fff0ed] p-3 text-sm text-[#a7463b]">{error}</p>}
      </section>

      <section className="bg-[#fffdfa] border border-[#e5ded4] rounded-2xl overflow-hidden shadow-[0_12px_35px_rgba(62,47,33,0.05)]">
        <div className="flex items-center justify-between border-b border-[#eee8df] px-5 py-4"><div className="flex items-center gap-2"><FileText size={16} className="text-[#e56f61]" /><div><h3 className="text-sm font-semibold text-[#343b40]">အစီရင်ခံစာ အစမ်းကြည့်ရန်</h3><p className="text-sm text-[#5f6b73]">{rows.length} ခု တာဝန် (ရွေးထားသော ရက်အပိုင်းအခြား)</p></div></div><button onClick={exportCsv} disabled={rows.length === 0} className="flex items-center gap-2 rounded-lg border border-[#ded7ce] px-3 py-2 text-sm font-semibold text-[#555d62] hover:bg-[#f7f3ee] disabled:cursor-not-allowed disabled:opacity-40"><Download size={13} />CSV ဒေါင်းလုဒ်လုပ်ရန်</button></div>
        {rows.length === 0 ? <div className="py-16 text-center text-[#5f6b73]"><FileText size={30} className="mx-auto mb-2 text-[#c9c0b5]" /><p className="text-sm">ရက်အပိုင်းအခြားကို ရွေးပြီး သိမ်းဆည်းထားသော တာဝန်များကို အစမ်းကြည့်ပါ။</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[620px] border-collapse"><thead><tr className="border-b border-[#eee8df] text-left">{['ရက်စွဲ', 'ဝန်ထမ်း', 'အလုပ်အမျိုးအစား', 'ခွဲဝေမှုပုံစံ'].map(label => <th key={label} className="px-5 py-3 text-sm font-bold uppercase tracking-[0.16em] text-[#5a6670]">{label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row.id} className="border-b border-[#f0ebe4] last:border-0 hover:bg-[#fff9f5]"><td className="px-5 py-3 text-sm text-[#6e7474]">{formatDateMy(row.date)}</td><td className="px-5 py-3 text-sm font-semibold text-[#30373d]">{employeeMap.get(row.employee_id)?.name ?? 'အမည်မသိ'}</td><td className="px-5 py-3 text-sm text-[#555d62]">{taskMap.get(row.task_type_id)?.name ?? 'အမည်မသိ'}</td><td className="px-5 py-3"><span className={`rounded-md px-2 py-1 text-sm font-bold ${row.is_manual ? 'bg-[#fff1d7] text-[#a56c19]' : 'bg-[#e9f5ef] text-[#3f8562]'}`}>{row.is_manual ? 'ကိုယ်တိုင်ခွဲ' : 'အလိုအလျောက်'}</span></td></tr>)}</tbody></table></div>}
      </section>
    </div>
  );
}
