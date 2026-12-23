/*
  Historical schedule rows before the 2027 planner start are not part of this
  planner. Let them be removed (including by staff/task-type cascades), while
  retaining completed-date protection for 2027 schedule records.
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
