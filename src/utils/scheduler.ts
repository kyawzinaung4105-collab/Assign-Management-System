import type { Employee, TaskType, LeaveEntry, DailyAssignment, DailyCallPlan, PublicHoliday, WorkingWeekendDay } from '../types';
import { PLANNER_START_DATE } from '../config/planner';

export interface AssignResult {
  employeeId: string;
  taskTypeId: string;
}

export class InsufficientStaffError extends Error {
  constructor(public date: string, public required: number, public available: number) {
    super(`Insufficient staff for ${date}: ${required} remaining slot(s), ${available} available employee(s).`);
    this.name = 'InsufficientStaffError';
  }
}

interface Candidate {
  employeeId: string;
  taskTypeId: string;
  totalLoad: number;
  monthlyTaskLoad: number;
  sameTaskLoad: number;
  weeklyTaskLoad: number;
  daysSinceLastAssignment: number;
  sortOrder: number;
}

function localDate(date: string): Date {
  return new Date(`${date}T00:00:00`);
}

function dateDistance(from: string, to: string): number {
  return Math.max(0, Math.round((localDate(to).getTime() - localDate(from).getTime()) / 86_400_000));
}

function compareCandidates(a: Candidate, b: Candidate): number {
  // ဦးစားပေးအစီအစဉ်မှာ သတ်မှတ်အလုပ်အတွက် လစဉ်တာဝန်နည်းသူ၊ စုစုပေါင်းတာဝန်နည်းသူ၊
  // ထိုအလုပ်ကို အရင်ကနည်းသူ၊ အပတ်စဉ်တာဝန်နည်းသူ၊ နောက်ဆုံးတာဝန်ယူခဲ့သည်မှာ ကြာသူ ဖြစ်သည်။
  // ကိုယ်တိုင်ပြောင်းထားသောတာဝန်ကိုလည်း မျှတမှုတွက်ရာတွင် ထည့်တွက်ပြီး အညီအမျှဖြစ်လျှင်
  // ဝန်ထမ်းစာရင်းအစဉ်ဖြင့် တိတိကျကျ ဆုံးဖြတ်သည်။
  return a.monthlyTaskLoad - b.monthlyTaskLoad
    || a.totalLoad - b.totalLoad
    || a.sameTaskLoad - b.sameTaskLoad
    || a.weeklyTaskLoad - b.weeklyTaskLoad
    || b.daysSinceLastAssignment - a.daysSinceLastAssignment
    || a.sortOrder - b.sortOrder
    || a.employeeId.localeCompare(b.employeeId)
    || a.taskTypeId.localeCompare(b.taskTypeId);
}

export function autoAssignDate(
  date: string,
  employees: Employee[],
  taskTypes: TaskType[],
  leaveEntries: LeaveEntry[],
  existingAssignments: DailyAssignment[],
  callPlans: DailyCallPlan[],
  holidays: PublicHoliday[],
  workingWeekendDays: WorkingWeekendDay[] = [],
  startDate = PLANNER_START_DATE,
): AssignResult[] {
  const isWeekendDay = [0, 6].includes(localDate(date).getDay());
  const isWorkingWeekendDay = workingWeekendDays.some(item => item.date === date);
  if (date < startDate || holidays.some(holiday => holiday.date === date) || (isWeekendDay && !isWorkingWeekendDay)) return [];

  const fullDayLeaveIds = new Set(
    leaveEntries
      .filter(entry => entry.date === date && entry.duration === 'Full')
      .map(entry => entry.employee_id),
  );
  const plannedForDate = callPlans.filter(plan => plan.date === date);
  const plannedTaskIds = new Set(plannedForDate.map(plan => plan.task_type_id));
  const activeTasks = taskTypes
    .filter(task => task.is_active && plannedTaskIds.has(task.id))
    .sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));
  if (activeTasks.length === 0) return [];

  const alreadyAssignedIds = new Set(
    existingAssignments
      .filter(assignment => assignment.date === date)
      .map(assignment => assignment.employee_id),
  );
  const available = employees
    .filter(employee => employee.is_active && !fullDayLeaveIds.has(employee.id) && !alreadyAssignedIds.has(employee.id))
    .sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));

  const eligibleEmployeeIds = new Set(employees
    .filter(employee => employee.is_active && !fullDayLeaveIds.has(employee.id))
    .map(employee => employee.id));
  const manualAssignmentsByTask = new Map<string, number>();
  for (const assignment of existingAssignments) {
    if (assignment.date !== date || !assignment.is_manual || !eligibleEmployeeIds.has(assignment.employee_id)) continue;
    manualAssignmentsByTask.set(assignment.task_type_id, (manualAssignmentsByTask.get(assignment.task_type_id) ?? 0) + 1);
  }
  const requestedSlots = activeTasks.reduce((total, task) => {
    const planned = Math.max(0, plannedForDate.find(plan => plan.task_type_id === task.id)?.headcount ?? 1);
    return total + Math.max(0, planned - (manualAssignmentsByTask.get(task.id) ?? 0));
  }, 0);
  if (requestedSlots > available.length) throw new InsufficientStaffError(date, requestedSlots, available.length);
  if (available.length === 0) return [];

  const countByEmployee = new Map<string, { total: number; byTask: Map<string, number>; byMonthTask: Map<string, number>; byWeekTask: Map<string, number>; lastDate: string | null }>();
  for (const employee of available) {
    countByEmployee.set(employee.id, { total: 0, byTask: new Map(), byMonthTask: new Map(), byWeekTask: new Map(), lastDate: null });
  }

  const targetWeekStart = localDate(date);
  const dayOfWeek = targetWeekStart.getDay();
  targetWeekStart.setDate(targetWeekStart.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
  const weekStart = `${targetWeekStart.getFullYear()}-${String(targetWeekStart.getMonth() + 1).padStart(2, '0')}-${String(targetWeekStart.getDate()).padStart(2, '0')}`;
  const targetMonthStart = `${localDate(date).getFullYear()}-${String(localDate(date).getMonth() + 1).padStart(2, '0')}-01`;

  for (const assignment of existingAssignments) {
    if (assignment.date < startDate || assignment.date >= date) continue;
    const counts = countByEmployee.get(assignment.employee_id);
    if (!counts) continue;
    const assignmentLeave = leaveEntries.find(entry => entry.date === assignment.date && entry.employee_id === assignment.employee_id);
    if (assignmentLeave?.duration === 'Full') continue;
    const workload = assignmentLeave?.duration === 'Half' ? 0.5 : 1;
    counts.total += workload;
    counts.byTask.set(assignment.task_type_id, (counts.byTask.get(assignment.task_type_id) ?? 0) + workload);
    if (assignment.date >= targetMonthStart) {
      counts.byMonthTask.set(assignment.task_type_id, (counts.byMonthTask.get(assignment.task_type_id) ?? 0) + workload);
    }
    if (assignment.date >= weekStart) {
      counts.byWeekTask.set(assignment.task_type_id, (counts.byWeekTask.get(assignment.task_type_id) ?? 0) + workload);
    }
    if (!counts.lastDate || assignment.date > counts.lastDate) counts.lastDate = assignment.date;
  }

  const remainingSlots = new Map(
    activeTasks.map(task => [
      task.id,
      Math.max(0, (plannedForDate.find(plan => plan.task_type_id === task.id)?.headcount ?? 1) - (manualAssignmentsByTask.get(task.id) ?? 0)),
    ]),
  );
  const assignedToday = new Set<string>();
  const results: AssignResult[] = [];

  while (results.length < available.length && [...remainingSlots.values()].some(slot => slot > 0)) {
    const candidates: Candidate[] = [];
    for (const employee of available) {
      if (assignedToday.has(employee.id)) continue;
      const counts = countByEmployee.get(employee.id)!;
      for (const task of activeTasks) {
        if ((remainingSlots.get(task.id) ?? 0) <= 0) continue;
        candidates.push({
          employeeId: employee.id,
          taskTypeId: task.id,
          totalLoad: counts.total,
          monthlyTaskLoad: counts.byMonthTask.get(task.id) ?? 0,
          sameTaskLoad: counts.byTask.get(task.id) ?? 0,
          weeklyTaskLoad: counts.byWeekTask.get(task.id) ?? 0,
          daysSinceLastAssignment: counts.lastDate ? dateDistance(counts.lastDate, date) : Number.MAX_SAFE_INTEGER,
          sortOrder: employee.sort_order,
        });
      }
    }
    if (candidates.length === 0) break;
    candidates.sort(compareCandidates);
    const selected = candidates[0];
    assignedToday.add(selected.employeeId);
    remainingSlots.set(selected.taskTypeId, (remainingSlots.get(selected.taskTypeId) ?? 0) - 1);
    results.push({ employeeId: selected.employeeId, taskTypeId: selected.taskTypeId });

    // တစ်ရက်အတွင်း အရင်ခွဲပြီးသားတာဝန်ကိုလည်း တွက်ချက်မှုထဲ ထည့်ပါ။
    // ထိုသို့မှသာ လူဦးရေ ၁ ဦးထက်ပိုတောင်းထားသည့်အခါ လူတစ်ဦးတည်းကို ထပ်မခွဲမိပါ။
    const selectedCounts = countByEmployee.get(selected.employeeId)!;
    selectedCounts.total += 1;
    selectedCounts.byTask.set(selected.taskTypeId, (selectedCounts.byTask.get(selected.taskTypeId) ?? 0) + 1);
    selectedCounts.byWeekTask.set(selected.taskTypeId, (selectedCounts.byWeekTask.get(selected.taskTypeId) ?? 0) + 1);
    selectedCounts.lastDate = date;
  }

  return results;
}
