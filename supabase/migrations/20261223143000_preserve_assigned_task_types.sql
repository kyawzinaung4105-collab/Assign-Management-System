/*
  Preserve 2027 planner assignments when a task type is deleted. A task type
  with saved assignments on or after the planner start must be hidden instead.
  Historical pre-2027 schedule rows can still be removed as obsolete data.
*/

CREATE OR REPLACE FUNCTION prevent_completed_schedule_changes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  affected_date date;
  manual_change boolean;
  planner_start_date CONSTANT date := DATE '2027-01-01';
BEGIN
  affected_date := CASE WHEN TG_OP = 'DELETE' THEN OLD.date ELSE NEW.date END;

  IF TG_OP = 'DELETE' AND affected_date < planner_start_date THEN
    RETURN OLD;
  END IF;

  IF TG_TABLE_NAME = 'daily_call_plans' THEN
    IF affected_date <= CURRENT_DATE OR (TG_OP = 'UPDATE' AND OLD.date <= CURRENT_DATE) THEN
      RAISE EXCEPTION 'Completed call plans are locked: %', affected_date
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  manual_change := TG_OP <> 'DELETE' AND COALESCE(NEW.is_manual, false);
  IF affected_date <= CURRENT_DATE AND NOT manual_change THEN
    RAISE EXCEPTION 'Automatic assignments on completed dates are locked: %', affected_date
      USING ERRCODE = 'check_violation';
  END IF;

  IF TG_OP = 'UPDATE'
    AND OLD.date <= CURRENT_DATE
    AND NOT manual_change THEN
    RAISE EXCEPTION 'Completed assignments are locked: %', OLD.date
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

CREATE OR REPLACE FUNCTION prevent_deleting_assigned_task_type()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.daily_assignments
    WHERE task_type_id = OLD.id
      AND date >= DATE '2027-01-01'
  ) THEN
    RAISE EXCEPTION 'Task type "%" has saved assignments. Hide it instead of deleting it to preserve the assignments.', OLD.name
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS protect_assigned_task_type_before_delete ON public.task_types;
CREATE TRIGGER protect_assigned_task_type_before_delete
  BEFORE DELETE ON public.task_types
  FOR EACH ROW EXECUTE FUNCTION prevent_deleting_assigned_task_type();
