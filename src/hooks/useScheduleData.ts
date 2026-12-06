import { useState, useEffect, useCallback } from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Employee, TaskType, LeaveEntry, PublicHoliday, WorkingWeekendDay, DailyAssignment, DailyCallPlan } from '@/types';
import { toDateStr } from '@/utils/dateUtils';
import { PLANNER_START_DATE } from '@/config/planner';

export interface ScheduleData {
  employees: Employee[];
  taskTypes: TaskType[];
  leaveEntries: LeaveEntry[];
  holidays: PublicHoliday[];
  workingWeekendDays: WorkingWeekendDay[];
  assignments: DailyAssignment[];
  callPlans: DailyCallPlan[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useScheduleData(rangeStart: Date, rangeEnd: Date): ScheduleData {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [taskTypes, setTaskTypes] = useState<TaskType[]>([]);
  const [leaveEntries, setLeaveEntries] = useState<LeaveEntry[]>([]);
  const [holidays, setHolidays] = useState<PublicHoliday[]>([]);
  const [workingWeekendDays, setWorkingWeekendDays] = useState<WorkingWeekendDay[]>([]);
  const [assignments, setAssignments] = useState<DailyAssignment[]>([]);
  const [callPlans, setCallPlans] = useState<DailyCallPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const historyStart = PLANNER_START_DATE;
  const startStr = toDateStr(rangeStart);
  const endStr = toDateStr(rangeEnd);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to the Vercel project, then redeploy.');
      setLoading(false);
      return;
    }
    try {
      const [empRes, taskRes, leaveRes, holRes, workingWeekendRes, assignRes, callPlanRes] = await Promise.all([
        supabase.from('employees').select('*').order('sort_order'),
        supabase.from('task_types').select('*').order('sort_order'),
        supabase.from('leave_entries').select('*').gte('date', startStr).lte('date', endStr),
        supabase.from('public_holidays').select('*').order('date'),
        supabase.from('working_saturdays').select('*').order('date'),
        supabase.from('daily_assignments').select('*').gte('date', historyStart).lte('date', endStr),
        supabase.from('daily_call_plans').select('*').gte('date', startStr).lte('date', endStr),
      ]);

      if (empRes.error) throw empRes.error;
      if (taskRes.error) throw taskRes.error;
      if (leaveRes.error) throw leaveRes.error;
      if (holRes.error) throw holRes.error;
      if (workingWeekendRes.error) throw workingWeekendRes.error;
      if (assignRes.error) throw assignRes.error;
      if (callPlanRes.error) throw callPlanRes.error;

      setEmployees(empRes.data ?? []);
      setTaskTypes(taskRes.data ?? []);
      setLeaveEntries(leaveRes.data ?? []);
      setHolidays(holRes.data ?? []);
      setWorkingWeekendDays(workingWeekendRes.data ?? []);
      setAssignments(assignRes.data ?? []);
      setCallPlans(callPlanRes.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [startStr, endStr, historyStart]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  return { employees, taskTypes, leaveEntries, holidays, workingWeekendDays, assignments, callPlans, loading, error, refetch: fetchAll };
}
