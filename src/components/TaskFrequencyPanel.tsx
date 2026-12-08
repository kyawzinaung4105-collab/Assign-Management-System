import { useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { addDays, getDatesInRange, parseLocalDate, toDateStr } from '@/utils/dateUtils';
import { PLANNER_START_DATE } from '@/config/planner';
import { formatShortDateMy } from '@/utils/locale';
import type { DailyAssignment, Employee, TaskType } from '@/types';

interface Props {
  employees: Employee[];
  taskTypes: TaskType[];
  assignments: DailyAssignment[];
}

function shortDate(date: Date): string {
  return formatShortDateMy(date);
}

export default function TaskFrequencyPanel({ employees, taskTypes, assignments }: Props) {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [weekOffset, setWeekOffset] = useState(0);
  const [month, setMonth] = useState(PLANNER_START_DATE.slice(0, 7));

  const activeEmployees = employees.filter(employee => employee.is_active);
  const activeTasks = taskTypes.filter(task => task.is_active);
  const plannerStart = parseLocalDate(PLANNER_START_DATE);
  const weekStart = addDays(plannerStart, weekOffset * 7);
  const monthStart = new Date(`${month}-01T00:00:00`);
  const start = period === 'week' ? weekStart : monthStart;
  const end = period === 'week' ? addDays(weekStart, 6) : new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
  const dateKeys = new Set(getDatesInRange(start, end).map(toDateStr));
  const frequencyCounts = activeEmployees.map(employee => ({
    employee,
    counts: activeTasks.map(task => ({
      task,
      count: assignments
        .filter(assignment => assignment.employee_id === employee.id && assignment.task_type_id === task.id && dateKeys.has(assignment.date))
        .length,
    })),
  }));

  return (
    <section className="bg-[#fffdfa] border border-[#e5ded4] rounded-2xl overflow-hidden shadow-[0_12px_35px_rgba(62,47,33,0.06)]">
      <div className="p-4 sm:p-7 border-b border-[#eee8df] flex flex-col gap-4 sm:gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.18em] font-bold text-[#e56f61]">အစီရင်ခံစာ</p>
          <h3 className="mt-1 text-2xl sm:text-[30px] leading-tight tracking-[-0.03em] font-semibold text-[#20252b]">တာဝန်အကြိမ်ရေ</h3>
          <p className="mt-2 text-sm text-[#596770]">ဝန်ထမ်းတစ်ဦးချင်းစီက လုပ်ငန်းတစ်မျိုးစီကို ဘယ်နှကြိမ် လုပ်ဆောင်ခဲ့သည်ကို ကြည့်ပါ။</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-[#e4ded5] bg-[#f8f5f0] p-0.5">
            <button onClick={() => setPeriod('week')} className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${period === 'week' ? 'bg-white text-[#343b40]' : 'text-[#596770]'}`}>အပတ်</button>
            <button onClick={() => setPeriod('month')} className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${period === 'month' ? 'bg-white text-[#343b40]' : 'text-[#596770]'}`}>လ</button>
          </div>
          {period === 'week' ? <div className="flex items-center gap-1 rounded-lg border border-[#ded7ce] bg-white px-1 py-0.5"><button onClick={() => setWeekOffset(offset => Math.max(0, offset - 1))} disabled={weekOffset === 0} className="p-1.5 rounded-md text-[#596770] hover:bg-[#f6f2ec] disabled:opacity-40" aria-label="ယခင်အပတ်"><ChevronLeft size={15} /></button><span className="min-w-[120px] text-center text-sm font-semibold text-[#4f5d66]">{shortDate(start)} — {shortDate(end)}</span><button onClick={() => setWeekOffset(offset => offset + 1)} className="p-1.5 rounded-md text-[#596770] hover:bg-[#f6f2ec]" aria-label="နောက်အပတ်"><ChevronRight size={15} /></button><button onClick={() => setWeekOffset(0)} className="p-1.5 rounded-md text-[#596770] hover:bg-[#f6f2ec]" title="အစီအစဉ်စတင်သည့်ရက်သို့ ပြန်သွားရန်" aria-label="အပတ်ကို မူလသို့ပြန်ထားရန်"><RefreshCw size={14} /></button></div> : <input type="month" value={month} min={PLANNER_START_DATE.slice(0, 7)} onChange={event => setMonth(event.target.value)} className="rounded-lg border border-[#ded7ce] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#4f5d66] outline-none" />}
        </div>
      </div>
      <div className="overflow-x-auto px-3 py-4 sm:px-7 sm:py-6">
        {activeEmployees.length === 0 ? <p className="py-12 text-center text-sm text-[#5f6b73]">တာဝန်အကြိမ်ရေကို ကြည့်ရန် ဝန်ထမ်းများကို ထည့်ပါ။</p> : <div className="overflow-hidden rounded-xl border border-[#d9d1c7] bg-white shadow-[0_4px_16px_rgba(62,47,33,0.04)]"><table className="w-full min-w-[900px] border-collapse"><thead><tr className="bg-[#355c66] text-left"><th className="sticky left-0 z-10 border-r border-[#5f7e85] bg-[#355c66] px-4 py-3.5 text-sm font-bold uppercase tracking-[0.14em] text-white">ဝန်ထမ်းအမည်</th>{activeTasks.map(task => <th key={task.id} className="border-r border-[#5f7e85] px-3 py-3.5 text-center text-sm font-bold text-white whitespace-nowrap">{task.name}</th>)}<th className="bg-[#e56f61] px-3 py-3.5 text-center text-sm font-bold uppercase tracking-[0.14em] text-white">စုစုပေါင်း</th></tr></thead><tbody>{frequencyCounts.map(({ employee, counts }, rowIndex) => <tr key={employee.id} className={`${rowIndex % 2 === 0 ? 'bg-[#fffdfa]' : 'bg-[#f8f5f0]'} transition-colors hover:bg-[#fff0e9]`}><td className="sticky left-0 z-[1] border-r border-b border-[#d9d1c7] bg-inherit px-4 py-3.5 text-sm font-semibold text-[#30373d] whitespace-nowrap">{employee.name}</td>{counts.map(({ task, count }) => <td key={task.id} className="border-r border-b border-[#d9d1c7] px-3 py-3.5 text-center text-sm font-semibold text-[#343b40]">{count || <span className="text-[#b8afa5]">—</span>}</td>)}<td className="border-b border-[#d9d1c7] bg-[#fff1ed] px-3 py-3.5 text-center text-base font-bold text-[#c65348]">{counts.reduce((total, item) => total + item.count, 0)}</td></tr>)}</tbody></table></div>}
      </div>
    </section>
  );
}
