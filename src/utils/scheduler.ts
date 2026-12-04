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

  const counts: Record<string, Record<string, number>> = {};
  for (const employee of available) {
    counts[employee.id] = {};
    for (const task of activeTasks) counts[employee.id][task.id] = 0;
  }
  for (const assignment of existingAssignments) {
    if (assignment.date === date || !counts[assignment.employee_id]) continue;
    if (counts[assignment.employee_id][assignment.task_type_id] !== undefined) counts[assignment.employee_id][assignment.task_type_id]++;
  }

  const todayTaskCounts: Record<string, number> = {};
  for (const task of activeTasks) todayTaskCounts[task.id] = 0;
  const remainingSlots: Record<string, number> = {};
  for (const task of activeTasks) {
    remainingSlots[task.id] = Math.max(0, plannedForDate.find(plan => plan.task_type_id === task.id)?.headcount ?? 1);
  }

  const results: AssignResult[] = [];
  for (const employee of available) {
    const eligibleTasks = activeTasks.filter(task => remainingSlots[task.id] > 0);
    if (eligibleTasks.length === 0) break;
    const selectedTask = eligibleTasks.reduce((best, task) => {
      const bestScore = (counts[employee.id][best.id] * 10) + todayTaskCounts[best.id];
      const taskScore = (counts[employee.id][task.id] * 10) + todayTaskCounts[task.id];
      return taskScore < bestScore ? task : best;
    });
    todayTaskCounts[selectedTask.id]++;
    remainingSlots[selectedTask.id]--;
    results.push({ employeeId: employee.id, taskTypeId: selectedTask.id });
  }
  return results;
}
