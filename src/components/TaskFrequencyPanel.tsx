import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { addDays, getDatesInRange, parseLocalDate, toDateStr } from '@/utils/dateUtils';
import { calculateTaskFrequencyTotals, getEmployeeFrequencyDateKeys } from '@/utils/taskFrequency';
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
  const [scrollMetrics, setScrollMetrics] = useState({ max: 0, position: 0 });
  const tableScrollRef = useRef<HTMLDivElement>(null);

  const frequencyTasks = taskTypes;
  const plannerStart = parseLocalDate(PLANNER_START_DATE);
  const weekStart = addDays(plannerStart, weekOffset * 7);
  const monthStart = new Date(`${month}-01T00:00:00`);
  const start = period === 'week' ? weekStart : monthStart;
  const end = period === 'week' ? addDays(weekStart, 6) : new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
  const dateKeys = new Set(getDatesInRange(start, end).map(toDateStr));
  const frequencyCounts = employees.flatMap(employee => {
    const employeeDateKeys = getEmployeeFrequencyDateKeys(employee, dateKeys);
    if (!employee.is_active && employeeDateKeys.size === 0) return [];

    const totals = calculateTaskFrequencyTotals(
      employee.id,
      frequencyTasks.map(task => task.id),
      assignments,
      leaveEntries,
      employeeDateKeys,
    );

    return [{
      employee,
      counts: frequencyTasks.map(task => ({ task, count: totals.counts.get(task.id) ?? 0 })),
      leaveCount: totals.leaveCount,
      workingDays: totals.workingDays,
    }];
  });

  useEffect(() => {
    const viewport = tableScrollRef.current;
    if (!viewport) return undefined;
    const updateMetrics = () => {
      setScrollMetrics({
        max: Math.max(0, viewport.scrollWidth - viewport.clientWidth),
        position: viewport.scrollLeft,
      });
    };
    updateMetrics();
    const observer = new ResizeObserver(updateMetrics);
    observer.observe(viewport);
    if (viewport.firstElementChild instanceof HTMLElement) observer.observe(viewport.firstElementChild);
    return () => observer.disconnect();
  }, [frequencyTasks.length, frequencyCounts.length, period]);

  const handleTableScroll = () => {
    const viewport = tableScrollRef.current;
    if (!viewport) return;
    setScrollMetrics({
      max: Math.max(0, viewport.scrollWidth - viewport.clientWidth),
      position: viewport.scrollLeft,
    });
  };

  const handleSliderChange = (position: number) => {
    if (tableScrollRef.current) tableScrollRef.current.scrollLeft = position;
    setScrollMetrics(current => ({ ...current, position }));
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-[#e5ded4] bg-[#fffdfa] shadow-[0_12px_35px_rgba(62,47,33,0.06)]">
      <div className="flex flex-col gap-4 border-b border-[#eee8df] p-4 sm:gap-5 sm:p-7 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#e56f61]">Reporting</p>
          <h3 className="mt-1 text-2xl font-semibold leading-tight tracking-[-0.03em] text-[#20252b] sm:text-[30px]">Task frequency</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-[#e4ded5] bg-[#f8f5f0] p-0.5">
            <button onClick={() => setPeriod('week')} className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${period === 'week' ? 'bg-white text-[#343b40]' : 'text-[#596770]'}`}>Week</button>
            <button onClick={() => setPeriod('month')} className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${period === 'month' ? 'bg-white text-[#343b40]' : 'text-[#596770]'}`}>Month</button>
          </div>
          {period === 'week' ? (
            <div className="flex items-center gap-1 rounded-lg border border-[#ded7ce] bg-white px-1 py-0.5">
              <button onClick={() => setWeekOffset(offset => Math.max(0, offset - 1))} disabled={weekOffset === 0} className="rounded-md p-1.5 text-[#596770] hover:bg-[#f6f2ec] disabled:opacity-40" aria-label="Previous week"><ChevronLeft size={15} /></button>
              <span className="min-w-[120px] text-center text-sm font-semibold text-[#4f5d66]">{shortDate(start)} — {shortDate(end)}</span>
              <button onClick={() => setWeekOffset(offset => offset + 1)} className="rounded-md p-1.5 text-[#596770] hover:bg-[#f6f2ec]" aria-label="Next week"><ChevronRight size={15} /></button>
              <button onClick={() => setWeekOffset(0)} className="rounded-md p-1.5 text-[#596770] hover:bg-[#f6f2ec]" title="Planner start" aria-label="Reset week"><RefreshCw size={14} /></button>
            </div>
          ) : (
            <input type="month" value={month} min={PLANNER_START_DATE.slice(0, 7)} onChange={event => setMonth(event.target.value)} className="rounded-lg border border-[#ded7ce] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#4f5d66] outline-none" />
          )}
        </div>
      </div>
      <div className="px-3 py-4 sm:px-7 sm:py-6">
        {frequencyCounts.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#5f6b73]">No staff employed during this period.</p>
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
            <div ref={tableScrollRef} onScroll={handleTableScroll} className="hidden overflow-x-auto rounded-xl border border-[#d9d1c7] bg-white shadow-[0_4px_16px_rgba(62,47,33,0.04)] md:block">
              <table className="w-full min-w-[1050px] border-collapse">
                <thead>
                  <tr className="bg-[#355c66] text-left">
                    <th className="sticky left-0 z-10 border-r border-[#5f7e85] bg-[#355c66] px-4 py-3.5 text-sm font-bold uppercase tracking-[0.14em] text-white">Name</th>
                    {frequencyTasks.map(task => <th key={task.id} className="whitespace-nowrap border-r border-[#5f7e85] px-3 py-3.5 text-center text-sm font-bold text-white">{task.name}{task.is_active ? '' : ' (hidden)'}</th>)}
                    <th className="border-r border-[#5f7e85] bg-[#a56c19] px-3 py-3.5 text-center text-sm font-bold uppercase tracking-[0.14em] text-white">Leave Count</th>
                    <th className="bg-[#e56f61] px-3 py-3.5 text-center text-sm font-bold uppercase tracking-[0.14em] text-white">Working Day</th>
                  </tr>
                </thead>
                <tbody>
                  {frequencyCounts.map(({ employee, counts, leaveCount, workingDays }, rowIndex) => (
                    <tr key={employee.id} className={`${rowIndex % 2 === 0 ? 'bg-[#fffdfa]' : 'bg-[#f8f5f0]'} transition-colors hover:bg-[#fff0e9]`}>
                      <td className="sticky left-0 z-[1] border-b border-r border-[#d9d1c7] bg-inherit px-4 py-3.5 text-sm font-semibold text-[#30373d] whitespace-nowrap">{employee.name}</td>
                      {counts.map(({ task, count }) => <td key={task.id} className="border-b border-r border-[#d9d1c7] px-3 py-3.5 text-center text-sm font-semibold text-[#343b40]">{count > 0 ? formatCount(count) : <span className="text-[#b8afa5]">—</span>}</td>)}
                      <td className="border-b border-r border-[#d9d1c7] bg-[#fff8e9] px-3 py-3.5 text-center text-sm font-semibold text-[#8a5a15]">{leaveCount > 0 ? formatCount(leaveCount) : <span className="text-[#b8afa5]">—</span>}</td>
                      <td className="border-b border-[#d9d1c7] bg-[#fff1ed] px-3 py-3.5 text-center text-base font-bold text-[#c65348]">{formatCount(workingDays)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {scrollMetrics.max > 0 && (
              <div className="mt-3 hidden items-center gap-3 rounded-lg border border-[#e5ded4] bg-white px-3 py-2 md:flex">
                <span className="shrink-0 text-xs font-semibold text-[#596770]">Slide to see every task column</span>
                <input type="range" min={0} max={scrollMetrics.max} step={1} value={Math.min(scrollMetrics.position, scrollMetrics.max)}
                  onChange={event => handleSliderChange(Number(event.target.value))} aria-label="Slide horizontally to view all task frequency columns"
                  className="h-2 w-full cursor-pointer accent-[#355c66]" />
                <span className="shrink-0 text-xs tabular-nums text-[#8b969d]">{Math.round((scrollMetrics.position / scrollMetrics.max) * 100)}%</span>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
