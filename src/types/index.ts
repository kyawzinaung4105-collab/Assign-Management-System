export interface Employee {
  id: string;
  employee_code: string | null;
  name: string;
  join_date: string | null;
  leave_date: string | null;
  exit_reason: 'Resign' | 'Absconded' | 'Urgent Resign' | null;
  is_active: boolean;
  sort_order: number;
}

export interface TaskType {
  id: string;
  name: string;
  color: string;
  is_active: boolean;
  sort_order: number;
}

export interface LeaveEntry {
  id: string;
  employee_id: string;
  date: string;
  leave_type: 'Leave' | 'Training';
  leave_category: string | null;
  duration: 'Full' | 'Half';
  half_day: 'Morning' | 'Evening' | null;
}

export interface PublicHoliday {
  id: string;
  date: string;
  name: string;
}

export interface WorkingWeekendDay {
  id: string;
  date: string;
  name: string;
}

export interface DailyCallPlan {
  id: string;
  date: string;
  task_type_id: string;
  headcount: number;
}

export interface DailyAssignment {
  id: string;
  date: string;
  employee_id: string;
  task_type_id: string;
  is_manual: boolean;
}

export interface AssignmentHistory {
  id: string;
  date: string;
  employee_id: string;
  previous_task_type_id: string | null;
  new_task_type_id: string | null;
  source: 'automatic' | 'manual' | 'import';
  reason: string | null;
  created_at: string;
}

export type TabKey = 'schedule' | 'employees' | 'tasks' | 'leave' | 'holidays' | 'reports' | 'frequency' | 'attendance';
