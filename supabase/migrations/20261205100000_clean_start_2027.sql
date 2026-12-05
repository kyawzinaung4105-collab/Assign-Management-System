/*
  Clean start for the 2027 planner.

  The imported 2026 assignment history is intentionally not part of the
  scheduling policy. Keep employees and task_types (including Weekend, which
  is a real call type), but remove all old schedule state before first use.

  This migration is intentionally destructive and must be applied only to the
  Supabase project selected for this planner.
*/

BEGIN;

-- Only schedule state is removed. employees and task_types are intentionally
-- not listed, so the roster and all task definitions (including Weekend) stay.
TRUNCATE TABLE
  assignment_history,
  daily_assignments,
  daily_call_plans,
  leave_entries,
  public_holidays;

COMMIT;
