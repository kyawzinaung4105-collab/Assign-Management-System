import { useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { addDays, getDatesInRange, parseLocalDate, toDateStr } from '@/utils/dateUtils';
import { calculateTaskFrequencyTotals } from '@/utils/taskFrequency';
import { PLANNER_START_DATE } from '@/config/planner';
import type { DailyAssignment, Employee, LeaveEntry, TaskType } from '@/types';

interface Props {
  employees: Employee[];
  taskTypes: TaskType[];
  assignments: DailyAssignment[];
  leaveEntries: LeaveEntry[];
}

function shortDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

function formatCount(count: number): string {
  return Number.isInteger(count) ? String(count) : count.toFixed(1);
}

export default function TaskFrequencyPanel({ employees, taskTypes, assignments, leaveEntries }: Props) {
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
  const frequencyCounts = activeEmployees.map(employee => {
    const totals = calculateTaskFrequencyTotals(
      employee.id,
      activeTasks.map(task => task.id),
      assignments,
      leaveEntries,
      dateKeys,
    );

    return {
      employee,
      counts: activeTasks.map(task => ({ task, count: totals.counts.get(task.id) ?? 0 })),
      leaveCount: totals.leaveCount,
      workingDays: totals.workingDays,
    };
  });

  return (
    <section className="bg-[#fffdfa] border border-[#e5ded4] rounded-2xl overflow-hidden shadow-[0_12px_35px_rgba(62,47,33,0.06)]">
      <div className="p-4 sm:p-7 border-b border-[#eee8df] flex flex-col gap-4 sm:gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.18em] font-bold text-[#e56f61]">Reporting</p>
          <h3 className="mt-1 text-2xl sm:text-[30px] leading-tight tracking-[-0.03em] font-semibold text-[#20252b]">Task frequency</h3>
          <p className="mt-2 text-sm text-[#596770]">Half-day leave counts as 0.5 in Leave Count and task frequency. Working Day counts each day worked as 1, even when only half the day was worked.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-[#e4ded5] bg-[#f8f5f0] p-0.5">
            <button onClick={() => setPeriod('week')} className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${period === 'week' ? 'bg-white text-[#343b40]' : 'text-[#596770]'}`}>Week</button>
            <button onClick={() => setPeriod('month')} className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${period === 'month' ? 'bg-white text-[#343b40]' : 'text-[#596770]'}`}>Month</button>
          </div>
          {period === 'week' ? (
            <div className="flex items-center gap-1 rounded-lg border border-[#ded7ce] bg-white px-1 py-0.5">
              <button onClick={() => setWeekOffset(offset => Math.max(0, offset - 1))} disabled={weekOffset === 0} className="p-1.5 rounded-md text-[#596770] hover:bg-[#f6f2ec] disabled:opacity-40" aria-label="Previous week"><ChevronLeft size={15} /></button>
              <span className="min-w-[120px] text-center text-sm font-semibold text-[#4f5d66]">{shortDate(start)} — {shortDate(end)}</span>
              <button onClick={() => setWeekOffset(offset => offset + 1)} className="p-1.5 rounded-md text-[#596770] hover:bg-[#f6f2ec]" aria-label="Next week"><ChevronRight size={15} /></button>
              <button onClick={() => setWeekOffset(0)} className="p-1.5 rounded-md text-[#596770] hover:bg-[#f6f2ec]" title="Planner start" aria-label="Reset week"><RefreshCw size={14} /></button>
            </div>
          ) : (
            <input type="month" value={month} min={PLANNER_START_DATE.slice(0, 7)} onChange={event => setMonth(event.target.value)} className="rounded-lg border border-[#ded7ce] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#4f5d66] outline-none" />
          )}
        </div>
      </div>
      <div className="overflow-x-auto px-3 py-4 sm:px-7 sm:py-6">
        {activeEmployees.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#5f6b73]">Add staff members to view task frequency.</p>
        ) : (
          <>
          <div className="space-y-3 md:hidden">
            {frequencyCounts.map(({ employee, counts, leaveCount, workingDays }) => (
              <article key={employee.id} className="overflow-hidden rounded-xl border border-[#d9d1c7] bg-white shadow-[0_4px_16px_rgba(62,47,33,0.04)]">
                <h4 className="border-b border-[#d9d1c7] bg-[#355c66] px-4 py-3 text-sm font-bold text-white">{employee.name}</h4>
                <dl className="grid grid-cols-2 gap-px bg-[#e7e0d7]">
                  {counts.map(({ task, count }) => (
                    <div key={task.id} className="flex min-h-12 items-center justify-between gap-2 bg-[#fffdfa] px-3 py-2">
                      <dt className="min-w-0 break-words text-xs font-medium leading-4 text-[#596770]">{task.name}</dt>
                      <dd className="shrink-0 text-sm font-bold text-[#343b40]">{count > 0 ? formatCount(count) : <span className="font-normal text-[#b8afa5]">—</span>}</dd>
                    </div>
                  ))}
                  <div className="flex min-h-12 items-center justify-between gap-2 bg-[#fff8e9] px-3 py-2">
                    <dt className="text-xs font-bold leading-4 text-[#8a5a15]">Leave Count</dt>
                    <dd className="shrink-0 text-sm font-bold text-[#8a5a15]">{leaveCount > 0 ? formatCount(leaveCount) : <span className="font-normal text-[#b8afa5]">—</span>}</dd>
                  </div>
                  <div className="flex min-h-12 items-center justify-between gap-2 bg-[#fff1ed] px-3 py-2">
                    <dt className="text-xs font-bold leading-4 text-[#c65348]">Working Day</dt>
                    <dd className="shrink-0 text-sm font-bold text-[#c65348]">{formatCount(workingDays)}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
          <div className="hidden overflow-hidden rounded-xl border border-[#d9d1c7] bg-white shadow-[0_4px_16px_rgba(62,47,33,0.04)] md:block">
            <table className="w-full min-w-[1050px] border-collapse">
              <thead>
                <tr className="bg-[#355c66] text-left">
                  <th className="sticky left-0 z-10 border-r border-[#5f7e85] bg-[#355c66] px-4 py-3.5 text-sm font-bold uppercase tracking-[0.14em] text-white">Name</th>
                  {activeTasks.map(task => <th key={task.id} className="border-r border-[#5f7e85] px-3 py-3.5 text-center text-sm font-bold text-white whitespace-nowrap">{task.name}</th>)}
                  <th className="border-r border-[#5f7e85] bg-[#a56c19] px-3 py-3.5 text-center text-sm font-bold uppercase tracking-[0.14em] text-white">Leave Count</th>
                  <th className="bg-[#e56f61] px-3 py-3.5 text-center text-sm font-bold uppercase tracking-[0.14em] text-white">Working Day</th>
                </tr>
              </thead>
              <tbody>
                {frequencyCounts.map(({ employee, counts, leaveCount, workingDays }, rowIndex) => (
                  <tr key={employee.id} className={`${rowIndex % 2 === 0 ? 'bg-[#fffdfa]' : 'bg-[#f8f5f0]'} transition-colors hover:bg-[#fff0e9]`}>
                    <td className="sticky left-0 z-[1] border-r border-b border-[#d9d1c7] bg-inherit px-4 py-3.5 text-sm font-semibold text-[#30373d] whitespace-nowrap">{employee.name}</td>
                    {counts.map(({ task, count }) => <td key={task.id} className="border-r border-b border-[#d9d1c7] px-3 py-3.5 text-center text-sm font-semibold text-[#343b40]">{count > 0 ? formatCount(count) : <span className="text-[#b8afa5]">—</span>}</td>)}
                    <td className="border-r border-b border-[#d9d1c7] bg-[#fff8e9] px-3 py-3.5 text-center text-sm font-semibold text-[#8a5a15]">{leaveCount > 0 ? formatCount(leaveCount) : <span className="text-[#b8afa5]">—</span>}</td>
                    <td className="border-b border-[#d9d1c7] bg-[#fff1ed] px-3 py-3.5 text-center text-base font-bold text-[#c65348]">{formatCount(workingDays)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
    </section>
  );
}
