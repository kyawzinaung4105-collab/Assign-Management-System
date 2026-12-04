/*
# Lock completed schedule dates

The current date and all earlier dates are completed. Future planning remains
editable, while daily assignments and call plans for completed dates are
protected from accidental changes through the app or direct SQL writes.
*/

CREATE OR REPLACE FUNCTION prevent_completed_schedule_changes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  affected_date date;
BEGIN
  affected_date := CASE WHEN TG_OP = 'DELETE' THEN OLD.date ELSE NEW.date END;
  IF affected_date <= CURRENT_DATE THEN
    RAISE EXCEPTION 'Completed schedule dates are locked: %', affected_date
      USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.date <= CURRENT_DATE THEN
    RAISE EXCEPTION 'Completed schedule dates are locked: %', OLD.date
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

DROP TRIGGER IF EXISTS lock_completed_daily_assignments ON daily_assignments;
CREATE TRIGGER lock_completed_daily_assignments
  BEFORE INSERT OR UPDATE OR DELETE ON daily_assignments
  FOR EACH ROW EXECUTE FUNCTION prevent_completed_schedule_changes();

DROP TRIGGER IF EXISTS lock_completed_daily_call_plans ON daily_call_plans;
CREATE TRIGGER lock_completed_daily_call_plans
  BEFORE INSERT OR UPDATE OR DELETE ON daily_call_plans
  FOR EACH ROW EXECUTE FUNCTION prevent_completed_schedule_changes();
