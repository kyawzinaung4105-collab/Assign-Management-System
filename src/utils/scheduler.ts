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

export class TaskRotationError extends Error {
  constructor(public date: string, message: string) {
    super(message);
    this.name = 'TaskRotationError';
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

function previousCalendarDate(date: string): string {
  const previous = localDate(date);
  previous.setDate(previous.getDate() - 1);
  return `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, '0')}-${String(previous.getDate()).padStart(2, '0')}`;
}

function canCompleteSlots(
  slotCounts: Map<string, number>,
  employeeIds: string[],
  tasksAssignedPreviousDay: Set<string>,
): boolean {
  const slots: string[] = [];
  for (const [taskTypeId, count] of slotCounts) {
    for (let index = 0; index < count; index += 1) slots.push(taskTypeId);
  }

  const employeeToSlot = new Map<string, number>();
  const matchSlot = (slotIndex: number, visitedEmployees: Set<string>): boolean => {
    const taskTypeId = slots[slotIndex];
    for (const employeeId of employeeIds) {
      if (tasksAssignedPreviousDay.has(`${employeeId}__${taskTypeId}`) || visitedEmployees.has(employeeId)) continue;
      visitedEmployees.add(employeeId);
      const previousSlot = employeeToSlot.get(employeeId);
      if (previousSlot === undefined || matchSlot(previousSlot, visitedEmployees)) {
        employeeToSlot.set(employeeId, slotIndex);
        return true;
      }
    }
    return false;
  };

  for (let slotIndex = 0; slotIndex < slots.length; slotIndex += 1) {
    if (!matchSlot(slotIndex, new Set())) return false;
  }
  return true;
}

function compareCandidates(a: Candidate, b: Candidate): number {
  // A prior-day repeat is forbidden before candidates reach this comparator.
  // Among feasible choices, first balance each task within the current week,
  // then consider monthly task counts and overall workload.
  return a.weeklyTaskLoad - b.weeklyTaskLoad
    || a.monthlyTaskLoad - b.monthlyTaskLoad
    || a.totalLoad - b.totalLoad
    || a.sameTaskLoad - b.sameTaskLoad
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

  const previousDate = previousCalendarDate(date);
  const tasksAssignedPreviousDay = new Set(
    existingAssignments
      .filter(assignment => assignment.date === previousDate
        && !leaveEntries.some(entry => entry.date === previousDate && entry.employee_id === assignment.employee_id && entry.duration === 'Full'))
      .map(assignment => `${assignment.employee_id}__${assignment.task_type_id}`),
  );
  const manualRepeat = existingAssignments.find(assignment =>
    assignment.date === date
      && assignment.is_manual
      && tasksAssignedPreviousDay.has(`${assignment.employee_id}__${assignment.task_type_id}`),
  );
  if (manualRepeat) {
    const taskName = taskTypes.find(task => task.id === manualRepeat.task_type_id)?.name ?? 'the same task';
    throw new TaskRotationError(date, `${taskName} is already manually assigned to the same employee on consecutive days. Change the manual assignment before generating this date.`);
  }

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
  for (const task of activeTasks) {
    const required = remainingSlots.get(task.id) ?? 0;
    const eligible = available.filter(employee => !tasksAssignedPreviousDay.has(`${employee.id}__${task.id}`)).length;
    if (required > eligible) {
      throw new TaskRotationError(date, `Cannot assign ${task.name} on ${date} without repeating it on consecutive days: ${required} slot(s) requested, but only ${eligible} employee(s) are eligible. Adjust that day's plan or assignments.`);
    }
  }
  if (!canCompleteSlots(remainingSlots, available.map(employee => employee.id), tasksAssignedPreviousDay)) {
    throw new TaskRotationError(date, `Cannot fill all planned task slots on ${date} without assigning the same task to anyone on consecutive days. Adjust the task headcounts or assignments.`);
  }

  const assignedToday = new Set<string>();
  const results: AssignResult[] = [];

  while (results.length < available.length && [...remainingSlots.values()].some(slot => slot > 0)) {
    const candidates: Candidate[] = [];
    for (const employee of available) {
      if (assignedToday.has(employee.id)) continue;
      const counts = countByEmployee.get(employee.id)!;
      for (const task of activeTasks) {
        if ((remainingSlots.get(task.id) ?? 0) <= 0) continue;
        if (tasksAssignedPreviousDay.has(`${employee.id}__${task.id}`)) continue;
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
    const feasibleCandidates = candidates.filter(candidate => {
      const slotsAfterCandidate = new Map(remainingSlots);
      slotsAfterCandidate.set(candidate.taskTypeId, (slotsAfterCandidate.get(candidate.taskTypeId) ?? 0) - 1);
      const employeesAfterCandidate = available
        .filter(employee => !assignedToday.has(employee.id) && employee.id !== candidate.employeeId)
        .map(employee => employee.id);
      return canCompleteSlots(slotsAfterCandidate, employeesAfterCandidate, tasksAssignedPreviousDay);
    });
    if (feasibleCandidates.length === 0) {
      throw new TaskRotationError(date, `Cannot complete the planned task assignments on ${date} without assigning the same task to anyone on consecutive days. Adjust the task headcounts or assignments.`);
    }
    feasibleCandidates.sort(compareCandidates);
    const selected = feasibleCandidates[0];
    assignedToday.add(selected.employeeId);
    remainingSlots.set(selected.taskTypeId, (remainingSlots.get(selected.taskTypeId) ?? 0) - 1);
    results.push({ employeeId: selected.employeeId, taskTypeId: selected.taskTypeId });

    // Include assignments made earlier in this same date in the state. This
    // keeps the allocator correct when the requested headcount is > 1.
    const selectedCounts = countByEmployee.get(selected.employeeId)!;
    selectedCounts.total += 1;
    selectedCounts.byTask.set(selected.taskTypeId, (selectedCounts.byTask.get(selected.taskTypeId) ?? 0) + 1);
    selectedCounts.byWeekTask.set(selected.taskTypeId, (selectedCounts.byWeekTask.get(selected.taskTypeId) ?? 0) + 1);
    selectedCounts.lastDate = date;
  }

  return results;
}
