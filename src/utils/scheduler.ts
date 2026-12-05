import type { Employee, TaskType, LeaveEntry, DailyAssignment, DailyCallPlan, PublicHoliday } from '@/types';

export interface AssignResult {
  employeeId: string;
  taskTypeId: string;
}

export function autoAssignDate(
  date: string,
  employees: Employee[],
  taskTypes: TaskType[],
  leaveEntries: LeaveEntry[],
  existingAssignments: DailyAssignment[],
  callPlans: DailyCallPlan[],
  holidays: PublicHoliday[],
): AssignResult[] {
  const dateObj = new Date(date + 'T00:00:00');
  if (dateObj.getDay() === 0 || dateObj.getDay() === 6) return [];
  if (holidays.some(holiday => holiday.date === date)) return [];

  const fullDayLeaveIds = new Set(
    leaveEntries.filter(entry => entry.date === date && entry.duration === 'Full').map(entry => entry.employee_id)
  );
  const plannedForDate = callPlans.filter(plan => plan.date === date);
  const plannedTaskIds = new Set(plannedForDate.map(plan => plan.task_type_id));
  const activeTasks = taskTypes.filter(task => task.is_active && plannedTaskIds.has(task.id)).sort((a, b) => a.sort_order - b.sort_order);
  if (activeTasks.length === 0) return [];

  const alreadyAssignedIds = new Set(existingAssignments.filter(assignment => assignment.date === date).map(assignment => assignment.employee_id));
  const available = employees.filter(employee => employee.is_active && !fullDayLeaveIds.has(employee.id) && !alreadyAssignedIds.has(employee.id));
  if (available.length === 0) return [];

  const taskCounts: Record<string, Record<string, number>> = {};
  const monthTaskCounts: Record<string, Record<string, number>> = {};
  const weekTaskCounts: Record<string, Record<string, number>> = {};
  const totalCounts: Record<string, number> = {};
  const lastTask: Record<string, string | null> = {};
  const lastDate: Record<string, string | null> = {};
  const halfDayLeaveKeys = new Set(leaveEntries.filter(entry => entry.duration === 'Half').map(entry => `${entry.date}|${entry.employee_id}`));
  for (const employee of available) {
    taskCounts[employee.id] = {};
    monthTaskCounts[employee.id] = {};
    weekTaskCounts[employee.id] = {};
    totalCounts[employee.id] = 0;
    lastTask[employee.id] = null;
    lastDate[employee.id] = null;
    for (const task of activeTasks) {
      taskCounts[employee.id][task.id] = 0;
      monthTaskCounts[employee.id][task.id] = 0;
      weekTaskCounts[employee.id][task.id] = 0;
    }
  }
  const monthKey = date.slice(0, 7);
  const weekStart = new Date(dateObj);
  const dayOfWeek = weekStart.getDay();
  weekStart.setDate(weekStart.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
  weekStart.setHours(0, 0, 0, 0);
  const weekStartTime = weekStart.getTime();
  for (const assignment of existingAssignments) {
    if (assignment.date >= date) continue;
    if (!taskCounts[assignment.employee_id]) continue;
    if (halfDayLeaveKeys.has(`${assignment.date}|${assignment.employee_id}`)) continue;
    totalCounts[assignment.employee_id]++;
    if (taskCounts[assignment.employee_id][assignment.task_type_id] !== undefined) taskCounts[assignment.employee_id][assignment.task_type_id]++;
    if (monthTaskCounts[assignment.employee_id][assignment.task_type_id] !== undefined && assignment.date.slice(0, 7) === monthKey) monthTaskCounts[assignment.employee_id][assignment.task_type_id]++;
    if (weekTaskCounts[assignment.employee_id][assignment.task_type_id] !== undefined && new Date(`${assignment.date}T00:00:00`).getTime() >= weekStartTime) weekTaskCounts[assignment.employee_id][assignment.task_type_id]++;
    if (!lastDate[assignment.employee_id] || assignment.date > lastDate[assignment.employee_id]!) {
      lastDate[assignment.employee_id] = assignment.date;
      lastTask[assignment.employee_id] = assignment.task_type_id;
    }
  }

  const remainingSlots: Record<string, number> = {};
  for (const task of activeTasks) remainingSlots[task.id] = Math.max(0, plannedForDate.find(plan => plan.task_type_id === task.id)?.headcount ?? 1);
  const assignedToday = new Set<string>();
  const results: AssignResult[] = [];
  const targetDate = dateObj.getTime();
  const daysSince = (employeeId: string) => lastDate[employeeId] ? Math.max(0, Math.round((targetDate - new Date(`${lastDate[employeeId]}T00:00:00`).getTime()) / 86400000)) : 999;

  while (results.length < available.length && Object.values(remainingSlots).some(slot => slot > 0)) {
    let best: { employeeId: string; taskTypeId: string; score: number } | null = null;
    for (const employee of available) {
      if (assignedToday.has(employee.id)) continue;
      for (const task of activeTasks) {
        if (remainingSlots[task.id] <= 0) continue;
        const taskName = task.name.toLowerCase();
        const rotationMultiplier = taskName === 'inbound' || taskName === 'post' ? 2 : 1;
        const repeatedTaskPenalty = taskCounts[employee.id][task.id] * 40;
        const monthlyPenalty = monthTaskCounts[employee.id][task.id] * 180 * rotationMultiplier;
        const weeklyPenalty = weekTaskCounts[employee.id][task.id] * 260 * rotationMultiplier;
        const consecutivePenalty = lastTask[employee.id] === task.id ? 35 : 0;
        const recentAssignmentPenalty = Math.max(0, 7 - daysSince(employee.id)) * 3;
        const workloadPenalty = totalCounts[employee.id] * 0.25;
        const score = repeatedTaskPenalty + monthlyPenalty + weeklyPenalty + consecutivePenalty + recentAssignmentPenalty + workloadPenalty;
        if (!best || score < best.score || (score === best.score && employee.sort_order < (available.find(candidate => candidate.id === best!.employeeId)?.sort_order ?? Number.MAX_SAFE_INTEGER))) {
          best = { employeeId: employee.id, taskTypeId: task.id, score };
        }
      }
    }
    if (!best) break;
    assignedToday.add(best.employeeId);
    remainingSlots[best.taskTypeId]--;
    results.push({ employeeId: best.employeeId, taskTypeId: best.taskTypeId });
  }
  return results;
}
