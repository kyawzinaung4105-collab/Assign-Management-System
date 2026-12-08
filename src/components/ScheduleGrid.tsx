import { useState } from 'react';
import { ArrowRight, CalendarClock, ChevronLeft, ChevronRight, CircleAlert, Pencil, PhoneCall, RefreshCw, Sparkles } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { autoAssignDate, InsufficientStaffError } from '@/utils/scheduler';
import { toDateStr, getDatesInRange, addDays, parseLocalDate, isLockedDate } from '@/utils/dateUtils';
import type { Employee, TaskType, LeaveEntry, PublicHoliday, WorkingWeekendDay, DailyAssignment, DailyCallPlan } from '@/types';
import AssignOverrideModal from './AssignOverrideModal';
import CallPlanModal from './CallPlanModal';
import { PLANNER_START_DATE } from '@/config/planner';
import { formatDateMy, formatLongDateMy, formatShortDateMy, formatWeekdayMy } from '@/utils/locale';
import { leaveCategoryLabel } from '@/utils/labels';

interface Props {
  employees: Employee[];
  taskTypes: TaskType[];
  leaveEntries: LeaveEntry[];
  holidays: PublicHoliday[];
  workingWeekendDays: WorkingWeekendDay[];
  assignments: DailyAssignment[];
  callPlans: DailyCallPlan[];
  loading: boolean;
  onRefetch: () => void;
}

interface OverrideTarget { date: string; employee: Employee; existing: DailyAssignment | null }

function getNextWorkingDate(from: Date, holidays: PublicHoliday[], workingWeekendDays: WorkingWeekendDay[]): Date {
  const plannerStart = parseLocalDate(PLANNER_START_DATE);
  const anchor = new Date(Math.max(from.getTime(), addDays(plannerStart, -1).getTime()));
  let date = addDays(anchor, 1);
  while (holidays.some(holiday => holiday.date === toDateStr(date)) || ([0, 6].includes(date.getDay()) && !workingWeekendDays.some(item => item.date === toDateStr(date)))) date = addDays(date, 1);
  return date;
}

function shortDate(date: Date): string {
  return formatShortDateMy(date);
}

function longDate(date: Date): string {
  return formatLongDateMy(date);
}

function capacityErrorMessage(error: InsufficientStaffError): string {
  return `${formatLongDateMy(parseLocalDate(error.date))} တွင် လိုအပ်နေသေးသော လူဦးရေ ${error.required} ဦးကို ခွဲဝေရန် အလုပ်လုပ်နိုင်သူ ${error.available} ဦးသာ ရှိပါသည်။ အလုပ်အမျိုးအစား၏ လူဦးရေ၊ ဝန်ထမ်းစာရင်း သို့မဟုတ် ခွင့်စာရင်းကို စစ်ဆေးပြီး ပြန်ကြိုးစားပါ။ ဤရက်အတွက် အလိုအလျောက်တာဝန် မခွဲဝေခဲ့ပါ။`;
}

export default function ScheduleGrid({ employees, taskTypes, leaveEntries, holidays, workingWeekendDays, assignments, callPlans, loading, onRefetch }: Props) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [assignmentError, setAssignmentError] = useState('');
  const [override, setOverride] = useState<OverrideTarget | null>(null);
  const [callPlanDate, setCallPlanDate] = useState<string | null>(null);
  const [planningDate, setPlanningDate] = useState(toDateStr(new Date(Math.max(new Date().getTime(), parseLocalDate(PLANNER_START_DATE).getTime()))));

  const plannerStart = parseLocalDate(PLANNER_START_DATE);
  const weekStart = addDays(plannerStart, Math.max(0, weekOffset) * 7);
  const dates = getDatesInRange(weekStart, addDays(weekStart, 6));
  const activeEmployees = employees.filter(employee => employee.is_active);
  const activeTasks = taskTypes.filter(task => task.is_active);
  const holidayMap = new Map(holidays.map(holiday => [holiday.date, holiday.name]));
  const workingWeekendDayMap = new Map(workingWeekendDays.map(item => [item.date, item.name]));
  const leaveMap = new Map<string, LeaveEntry>();
  const assignmentMap = new Map<string, DailyAssignment>();
  const taskMap = new Map(taskTypes.map(task => [task.id, task]));
  const callPlanMap = new Map<string, DailyCallPlan[]>();
  const isDateClosed = (date: string) => holidayMap.has(date) || ([0, 6].includes(parseLocalDate(date).getDay()) && !workingWeekendDayMap.has(date));

  for (const leave of leaveEntries) leaveMap.set(`${leave.date}__${leave.employee_id}`, leave);
  for (const assignment of assignments) assignmentMap.set(`${assignment.date}__${assignment.employee_id}`, assignment);
  for (const plan of callPlans) callPlanMap.set(plan.date, [...(callPlanMap.get(plan.date) ?? []), plan]);
  const availableCount = (date: string) => activeEmployees.filter(employee => leaveMap.get(`${date}__${employee.id}`)?.duration !== 'Full').length;
  const assignedCount = (date: string) => activeEmployees.filter(employee => {
    const leave = leaveMap.get(`${date}__${employee.id}`);
    return leave?.duration !== 'Full' && assignmentMap.has(`${date}__${employee.id}`);
  }).length;

  const handleAutoAssignDate = async (date: string) => {
    setAssigning(date);
    setAssignmentError('');
    if (date < PLANNER_START_DATE || isDateClosed(date)) {
      setAssigning(null);
      return;
    }
    const previousAutomatic = assignments.filter(assignment => assignment.date === date && !assignment.is_manual);
    const assignmentsForGeneration = assignments.filter(assignment => assignment.date !== date || assignment.is_manual);
    let results: ReturnType<typeof autoAssignDate>;
    try {
      results = autoAssignDate(date, activeEmployees, activeTasks, leaveEntries, assignmentsForGeneration, callPlans, holidays, workingWeekendDays, PLANNER_START_DATE);
    } catch (error) {
      setAssignmentError(error instanceof InsufficientStaffError ? capacityErrorMessage(error) : 'တာဝန်ခွဲဝေမှု မအောင်မြင်ပါ။ အချက်အလက်များကို စစ်ဆေးပြီး ပြန်ကြိုးစားပါ။');
      setAssigning(null);
      return;
    }
    const { error: clearError } = await supabase.from('daily_assignments').delete().eq('date', date).eq('is_manual', false);
    if (clearError) {
      console.error(clearError);
      setAssignmentError('ယခင်အလိုအလျောက်တာဝန်များကို ပြန်စီရန် ဖျက်မရပါ။ ပြန်ကြိုးစားပါ။');
      setAssigning(null);
      onRefetch();
      return;
    }
    if (results.length > 0) {
      const { error } = await supabase.from('daily_assignments').upsert(
        results.map(result => ({ date, employee_id: result.employeeId, task_type_id: result.taskTypeId, is_manual: false })),
        { onConflict: 'date,employee_id' }
      );
      if (error) {
        console.error(error);
        setAssignmentError('တာဝန်များကို သိမ်းဆည်းမရပါ။ ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ပြန်ကြိုးစားပါ။');
      }
      else {
        const previousByEmployee = new Map(previousAutomatic.map(assignment => [assignment.employee_id, assignment.task_type_id]));
        const changedResults = results.filter(result => previousByEmployee.get(result.employeeId) !== result.taskTypeId);
        if (changedResults.length > 0) {
          await supabase.from('assignment_history').insert(changedResults.map(result => ({
            date,
            employee_id: result.employeeId,
            previous_task_type_id: previousByEmployee.get(result.employeeId) ?? null,
            new_task_type_id: result.taskTypeId,
            source: 'automatic' as const,
            reason: null,
          })));
        }
      }
    }
    setAssigning(null);
    onRefetch();
  };

  const handleAutoAssignAll = async () => {
    setAssigning('all');
    setAssignmentError('');
    const capacityIssues: string[] = [];
    let workingAssignments = [...assignments];
    for (const date of dates) {
      const dateString = toDateStr(date);
      if (isLockedDate(dateString) || isDateClosed(dateString) || (callPlanMap.get(dateString)?.length ?? 0) === 0) continue;

      const previousAutomatic = workingAssignments.filter(
        assignment => assignment.date === dateString && !assignment.is_manual,
      );
      const assignmentsForGeneration = workingAssignments.filter(
        assignment => assignment.date !== dateString || assignment.is_manual,
      );
      let results: ReturnType<typeof autoAssignDate>;
      try {
        results = autoAssignDate(dateString, activeEmployees, activeTasks, leaveEntries, assignmentsForGeneration, callPlans, holidays, workingWeekendDays, PLANNER_START_DATE);
      } catch (error) {
        if (error instanceof InsufficientStaffError) capacityIssues.push(capacityErrorMessage(error));
        else capacityIssues.push('မမျှော်လင့်ထားသော အမှားဖြစ်သဖြင့် ထိုရက်အတွက် တာဝန်မခွဲဝေခဲ့ပါ။');
        continue;
      }

      const { error: clearError } = await supabase.from('daily_assignments')
        .delete().eq('date', dateString).eq('is_manual', false);
      if (clearError) {
        console.error(clearError);
        capacityIssues.push(`${formatLongDateMy(parseLocalDate(dateString))} တွင် ယခင်အလိုအလျောက်တာဝန်များကို ဖယ်ရှားမရပါ။`);
        continue;
      }
      workingAssignments = assignmentsForGeneration;
      if (results.length === 0) continue;

      const { error } = await supabase.from('daily_assignments').upsert(
        results.map(result => ({ date: dateString, employee_id: result.employeeId, task_type_id: result.taskTypeId, is_manual: false })),
        { onConflict: 'date,employee_id' },
      );
      if (error) {
        console.error(error);
        continue;
      }

      const previousByEmployee = new Map(previousAutomatic.map(assignment => [assignment.employee_id, assignment.task_type_id]));
      const changedResults = results.filter(result => previousByEmployee.get(result.employeeId) !== result.taskTypeId);
      if (changedResults.length > 0) {
        await supabase.from('assignment_history').insert(changedResults.map(result => ({
          date: dateString,
          employee_id: result.employeeId,
          previous_task_type_id: previousByEmployee.get(result.employeeId) ?? null,
          new_task_type_id: result.taskTypeId,
          source: 'automatic' as const,
          reason: null,
        })));
      }
      workingAssignments.push(...results.map(result => ({
        id: `generated-${dateString}-${result.employeeId}`,
        date: dateString,
        employee_id: result.employeeId,
        task_type_id: result.taskTypeId,
        is_manual: false,
      })));
    }
    if (capacityIssues.length > 0) setAssignmentError(`တစ်ပတ်အတွင်း အောက်ပါရက်များတွင် လိုအပ်သော ဝန်ထမ်းအရေအတွက် မလုံလောက်သဖြင့် အလိုအလျောက်တာဝန် မခွဲဝေခဲ့ပါ။\n${capacityIssues.join('\n')}`);
    setAssigning(null);
    onRefetch();
  };

  const nextRun = getNextWorkingDate(new Date(), holidays, workingWeekendDays);
  const nextRunString = toDateStr(nextRun);
  const nextRunPlans = callPlanMap.get(nextRunString) ?? [];
  const nextRunAssignments = assignedCount(nextRunString);
  const nextRunAvailable = availableCount(nextRunString);
  const todayString = nextRunString;
  const tomorrowString = toDateStr(addDays(nextRun, 1));
  const todayLeaves = leaveEntries.filter(leave => leave.date === todayString);
  const tomorrowLeaves = leaveEntries.filter(leave => leave.date === tomorrowString);
  const nextRunTaskSummary = nextRunPlans.map(plan => ({
    task: taskMap.get(plan.task_type_id),
    assigned: assignments.filter(assignment => assignment.date === nextRunString && assignment.task_type_id === plan.task_type_id).length,
  }));
  const hasNextPlan = nextRunPlans.length > 0;

  const handleTomorrowAction = () => {
    if (hasNextPlan) handleAutoAssignDate(nextRunString);
    else setCallPlanDate(nextRunString);
  };

  return (
    <div className="space-y-5">
      <section className="bg-[#fffdfa] border border-[#e5ded4] rounded-2xl overflow-hidden shadow-[0_12px_35px_rgba(62,47,33,0.06)]">
        <div className="p-4 sm:p-7 flex flex-col xl:flex-row xl:items-end xl:justify-between gap-5 sm:gap-6">
          <div>
            <p className="text-sm uppercase tracking-[0.18em] font-bold text-[#e56f61]">နောက်အလုပ်လုပ်ရက်</p>
            <h3 className="mt-1 text-3xl sm:text-[38px] leading-none tracking-[-0.05em] font-semibold text-[#1f252c]">{formatDateMy(nextRun)}</h3>
            <p className="mt-2 text-sm text-[#596770]">အရင်ဆုံး လုပ်ငန်းအမျိုးအစားနှင့် လူဦးရေကို သတ်မှတ်ပြီးမှ ယခင်တာဝန်မှတ်တမ်းများအပေါ် အခြေခံကာ မျှတစွာ ခွဲဝေပါ။</p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <label className="w-full sm:w-auto text-sm font-semibold text-[#596770] uppercase tracking-wider">တာဝန်အစီအစဉ် ရက်စွဲ<div className="mt-1 flex items-center gap-2 bg-[#f6f3ee] border border-[#e4ded5] rounded-lg px-3 py-2 text-sm text-[#444b51] normal-case tracking-normal"><CalendarClock size={14} className="text-[#8d969d] shrink-0" /><input type="date" min={toDateStr(new Date(Math.max(addDays(new Date(), 1).getTime(), plannerStart.getTime())))} value={planningDate} onChange={event => setPlanningDate(event.target.value)} className="min-w-0 w-full bg-transparent outline-none text-sm" /></div></label>
            <button onClick={() => setCallPlanDate(planningDate)} disabled={isLockedDate(planningDate) || isDateClosed(planningDate)} className="h-10 w-full sm:w-auto px-3.5 rounded-lg border border-[#ded7ce] bg-white text-sm font-semibold text-[#535a60] hover:border-[#aaa198] transition-colors disabled:cursor-not-allowed disabled:opacity-40"><PhoneCall size={13} className="inline mr-1.5" />ခေါ်ဆိုမှုအစီအစဉ်</button>
            <button onClick={handleTomorrowAction} disabled={assigning !== null} className="h-10 w-full sm:w-auto px-4 rounded-lg bg-[#eb6e60] text-white text-sm font-bold hover:bg-[#d95e51] shadow-[0_5px_12px_rgba(220,96,82,0.2)] transition-colors disabled:opacity-60"><Sparkles size={13} className="inline mr-1.5" />{hasNextPlan ? (assigning === nextRunString ? 'ခွဲဝေနေသည်…' : 'နောက်အလုပ်လုပ်ရက်ကို ခွဲဝေပါ') : 'နောက်အလုပ်လုပ်ရက်အတွက် စီစဉ်ပါ'}</button>
          </div>
        </div>
      </section>

      {assignmentError && <div role="alert" className="flex gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800 whitespace-pre-line"><CircleAlert size={18} className="mt-1 shrink-0" /><p>{assignmentError}</p></div>}

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_275px] gap-5 items-start">
        <section className="bg-[#fffdfa] border border-[#e5ded4] rounded-2xl overflow-hidden shadow-[0_12px_35px_rgba(62,47,33,0.05)] min-w-0">
          <div className="px-4 sm:px-6 pt-5 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#eee8df]">
            <div><p className="text-sm uppercase tracking-[0.18em] font-bold text-[#5a6670]">၇ ရက်မြင်ကွင်း</p><h3 className="mt-1 text-lg font-semibold tracking-[-0.02em] text-[#252b30]">ဝန်ထမ်းတာဝန် အကျဉ်းချုပ်</h3><p className="text-sm text-[#5f6b73] mt-1">တာဝန်များကို အလိုအလျောက် ခွဲဝေပြီး မျှတမှုကို ထိန်းသိမ်းပါ</p></div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto"><button onClick={() => setWeekOffset(offset => Math.max(0, offset - 1))} disabled={weekOffset <= 0} className="p-2 rounded-md border border-[#e6dfd6] text-[#596770] hover:bg-[#f6f2ec] transition-colors disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={15} /></button><span className="text-sm text-[#4f5d66] min-w-[115px] text-center">{shortDate(dates[0])} — {shortDate(dates[6])}</span><button onClick={() => setWeekOffset(offset => offset + 1)} className="p-2 rounded-md border border-[#e6dfd6] text-[#596770] hover:bg-[#f6f2ec] transition-colors"><ChevronRight size={15} /></button><button onClick={() => setWeekOffset(0)} className="p-2 rounded-md text-[#596770] hover:bg-[#f6f2ec] transition-colors" title="အစီအစဉ်စတင်သည့်ရက်သို့ ပြန်သွားရန်"><RefreshCw size={14} /></button><button onClick={handleAutoAssignAll} disabled={assigning !== null} className="flex items-center gap-1.5 rounded-md bg-[#252f3c] px-3 py-2 text-sm font-bold text-white hover:bg-[#1b2531] disabled:opacity-50"><Sparkles size={12} />{assigning === 'all' ? 'ခွဲဝေနေသည်…' : 'တစ်ပတ်စာ ခွဲဝေပါ'}</button></div>
          </div>

          <div className="overflow-x-auto">
            {loading ? <div className="h-64 flex items-center justify-center"><div className="w-7 h-7 border-[3px] border-[#e5ded4] border-t-[#eb6e60] rounded-full animate-spin" /></div> : activeEmployees.length === 0 ? <div className="h-64 flex flex-col items-center justify-center text-[#5f6b73]"><CircleAlert size={30} className="mb-2" /><p className="text-sm">အစီအစဉ်စတင်ရန် ဝန်ထမ်းများကို အရင်ထည့်ပါ။</p></div> : <table className="w-full min-w-[760px] border-collapse">
              <thead><tr className="text-left border-b border-[#eee8df]"><th className="w-[170px] px-5 py-3 text-sm uppercase tracking-[0.16em] text-[#5a6670] font-bold">ဝန်ထမ်း</th>{dates.map(date => { const dateString = toDateStr(date); const special = isDateClosed(dateString); const today = dateString === toDateStr(new Date()); return <th key={dateString} className={`px-2 py-3 min-w-[100px] text-center border-l border-[#f0ebe4] ${special ? 'bg-[#faf7f3]' : today ? 'bg-[#fff3f0]' : ''}`}><p className={`text-sm uppercase font-bold tracking-wider ${today ? 'text-[#e36b5e]' : 'text-[#5a6670]'}`}>{formatWeekdayMy(date)}</p><p className="mt-1 text-sm font-semibold text-[#444b51]">{formatShortDateMy(date)}</p></th>; })}</tr></thead>
              <tbody>{activeEmployees.map((employee, index) => <tr key={employee.id} className="border-b border-[#f0ebe4] last:border-b-0 hover:bg-[#fff9f5] transition-colors"><td className="px-5 py-3"><div className="flex items-center gap-2.5"><div className="w-7 h-7 rounded-full bg-[#e9eef6] text-[#54709a] flex items-center justify-center text-sm font-bold">{employee.name.split(' ').map(part => part[0]).slice(0, 2).join('')}</div><div className="min-w-0"><p className="text-sm font-semibold text-[#30373d] truncate">{employee.name}</p><p className="text-sm text-[#5f6b73]">{index % 2 === 0 ? 'အလုပ်လုပ်နေ' : 'တာဝန်အလှည့်ကျ'}</p></div></div></td>{dates.map(date => { const dateString = toDateStr(date); const special = isDateClosed(dateString); const closedLabel = holidayMap.get(dateString) ?? 'ပိတ်ရက်'; const leave = leaveMap.get(`${dateString}__${employee.id}`); const assignment = assignmentMap.get(`${dateString}__${employee.id}`); const task = assignment ? taskMap.get(assignment.task_type_id) : null; return <td key={dateString} className={`px-2 py-2 text-center border-l border-[#f0ebe4] ${special ? 'bg-[#faf7f3]' : ''}`}>{special ? <span className="text-sm text-[#64707a]">{closedLabel}</span> : leave?.duration === 'Full' ? <span className={`inline-flex px-3 py-1.5 rounded-md text-base font-bold ${leave.leave_type === 'Training' ? 'bg-[#fff1d7] text-[#a56c19]' : 'bg-[#ffe4df] text-[#b64f43]'}`}>{leave.leave_type === 'Leave' ? leaveCategoryLabel(leave.leave_category ?? 'Leave') : 'သင်တန်း'}</span> : task ? <button onClick={() => setOverride({ date: dateString, employee, existing: assignment! })} className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-base font-bold hover:brightness-95 transition-all" style={{ background: task.color + '20', color: task.color }}><span>{task.name}</span>{leave?.duration === 'Half' && <span className="text-sm font-semibold opacity-80">{leave.half_day === 'Morning' ? 'မနက်ပိုင်း' : 'ညနေပိုင်း'}</span>}{assignment?.is_manual && <span className="text-sm font-semibold opacity-80">ကိုယ်တိုင်</span>}<Pencil size={9} className="opacity-0 group-hover:opacity-60" /></button> : <button onClick={() => setOverride({ date: dateString, employee, existing: null })} className="text-sm text-[#64707a] hover:text-[#4f5d66] transition-colors">တာဝန်မခွဲရသေး</button>}</td>; })}</tr>)}</tbody>
            </table>}
          </div>
          <div className="px-4 sm:px-5 py-3 border-t border-[#eee8df] flex flex-wrap items-center gap-3 text-sm text-[#596770]">{activeTasks.slice(0, 5).map(task => <span key={task.id} className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: task.color }} />{task.name}</span>)}<span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#f27d70]" />ခွင့်</span><span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#eab65f]" />သင်တန်း</span><span className="sm:ml-auto">M = ကိုယ်တိုင်ခွဲထားခြင်း</span></div>

        </section>

        <aside className="space-y-4">
          <section className="bg-[#fffdfa] border border-[#e5ded4] border-t-2 border-t-[#eb6e60] rounded-2xl p-5 shadow-[0_12px_35px_rgba(62,47,33,0.05)]"><div className="flex items-start justify-between"><div><p className="text-sm uppercase tracking-[0.16em] font-bold text-[#5a6670]">နောက်တစ်ဆင့်</p><h3 className="mt-1 text-sm font-semibold text-[#343b40]">{longDate(nextRun)}</h3></div><span className="w-2 h-2 bg-[#5ab58b] rounded-full mt-1" /></div><div className="mt-5 flex items-end justify-between"><div><p className="text-3xl font-semibold tracking-[-0.06em] text-[#eb6e60]">{nextRunAssignments}</p><p className="text-sm text-[#5f6b73] mt-1">ဦးအနက် {nextRunAvailable} ဦး တာဝန်ယူနိုင်သည်</p></div><ArrowRight size={17} className="text-[#64707a] mb-1" /></div><div className="mt-4 pt-4 border-t border-[#eee8df]"><p className="text-sm font-semibold text-[#596770]">{hasNextPlan ? 'အလုပ်အမျိုးအစားအလိုက် တာဝန်ခွဲထားမှု' : 'ခေါ်ဆိုမှု မသတ်မှတ်ရသေးပါ'}</p>{hasNextPlan && <table className="mt-2 w-full text-sm"><thead><tr className="border-b border-[#eee8df] text-left text-[#5a6670]"><th className="py-1.5 font-semibold">အလုပ်အမျိုးအစား</th><th className="py-1.5 text-right font-semibold">ခွဲထားသူ</th></tr></thead><tbody>{nextRunTaskSummary.map(({ task, assigned }, index) => <tr key={`${task?.id ?? 'task'}-${index}`} className="border-b border-[#f2eee8] last:border-0"><td className="py-2 font-medium text-[#343b40]">{task?.name ?? 'အမည်မသိ'}</td><td className="py-2 text-right font-bold text-[#343b40]">{assigned}</td></tr>)}</tbody></table>}<button onClick={handleTomorrowAction} className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-[#ddd5cb] text-sm font-semibold text-[#555d62] hover:bg-[#f7f3ee] transition-colors"><PhoneCall size={12} />{hasNextPlan ? 'မျှတစွာ တာဝန်ခွဲပါ' : 'ဤရက်အတွက် ခေါ်ဆိုမှုသတ်မှတ်ပါ'}</button></div></section>

          <section className="bg-[#fffdfa] border border-[#e5ded4] rounded-2xl p-5 shadow-[0_12px_35px_rgba(62,47,33,0.04)]"><p className="text-sm uppercase tracking-[0.16em] font-bold text-[#5a6670]">အားလပ်မှုအခြေအနေ</p><h3 className="mt-1 text-sm font-semibold text-[#343b40]">ခွင့်နှင့် သင်တန်း</h3>{todayLeaves.length === 0 && tomorrowLeaves.length === 0 ? <p className="mt-4 text-sm text-[#5f6b73]">နောက်အလုပ်လုပ်ရက်နှင့် နောက်တစ်ရက်တွင် ခွင့်/သင်တန်း မှတ်တမ်းမရှိပါ။</p> : <div className="mt-4 space-y-4">{[{ label: 'နောက်အလုပ်လုပ်ရက်', date: todayString, entries: todayLeaves }, { label: 'နောက်တစ်ရက်', date: tomorrowString, entries: tomorrowLeaves }].map(({ label, date, entries }) => <div key={date}><p className="mb-2 text-sm font-bold uppercase tracking-[0.12em] text-[#8b7568]">{label} <span className="font-medium normal-case tracking-normal text-[#8b969d]">· {shortDate(parseLocalDate(date))}</span></p>{entries.length === 0 ? <p className="text-sm text-[#8b969d]">အားလုံး အလုပ်လုပ်နိုင်ပါသည်။</p> : <div className="space-y-2">{entries.map(leave => <div key={leave.id} className="flex items-center justify-between gap-2 text-sm"><span className="truncate text-[#555d62]">{employees.find(employee => employee.id === leave.employee_id)?.name ?? 'အမည်မသိဝန်ထမ်း'}</span><span className={`shrink-0 rounded-md px-2 py-1 text-sm font-bold ${leave.leave_type === 'Training' ? 'bg-[#fff1d7] text-[#a56c19]' : 'bg-[#ffe4df] text-[#b64f43]'}`}>{leave.leave_type === 'Training' ? 'သင်တန်း' : 'ခွင့်'}</span></div>)}</div>}</div>)}</div>}<button className="mt-4 text-sm font-semibold text-[#4f5d66] hover:text-[#eb6e60] transition-colors">ခွင့်နှင့်အားလပ်မှု ကြည့်ရန် <ArrowRight size={11} className="inline ml-1" /></button></section>
        </aside>
      </div>

      {callPlanDate && <CallPlanModal date={callPlanDate} taskTypes={activeTasks} plans={callPlans} availableEmployeeCount={availableCount(callPlanDate)} onClose={() => setCallPlanDate(null)} onSaved={onRefetch} />}
      {override && <AssignOverrideModal date={override.date} employee={override.employee} taskTypes={activeTasks} existing={override.existing} onClose={() => setOverride(null)} onSaved={onRefetch} />}
    </div>
  );
}
