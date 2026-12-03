export interface Employee {
  id: string;
  name: string;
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
  duration: 'Full' | 'Half';
  half_day: 'Morning' | 'Evening' | null;
}

export interface PublicHoliday {
  id: string;
  date: string;
  name: string;
}

export interface DailyCallPlan {
  id: string;
  date: string;
  task_type_id: string;
}

export interface DailyAssignment {
  id: string;
  date: string;
  employee_id: string;
  task_type_id: string;
  is_manual: boolean;
}

export type TabKey = 'schedule' | 'leave' | 'employees' | 'tasks' | 'holidays' | 'reports';
