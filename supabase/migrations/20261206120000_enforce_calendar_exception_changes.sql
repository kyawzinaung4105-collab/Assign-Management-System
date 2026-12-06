/*
  Keep calendar exceptions consistent with existing plans and assignments.
  A holiday cannot be added over scheduled work, and a working-Saturday
  exception cannot be removed while it still has scheduled work.
*/

CREATE OR REPLACE FUNCTION prevent_holiday_schedule_conflicts()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.date IS DISTINCT FROM OLD.date THEN
    IF EXISTS (SELECT 1 FROM daily_assignments WHERE date = NEW.date)
       OR EXISTS (SELECT 1 FROM daily_call_plans WHERE date = NEW.date) THEN
      RAISE EXCEPTION 'Remove assignments and call plans before closing date: %', NEW.date
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_holiday_schedule_conflicts ON public_holidays;
CREATE TRIGGER prevent_holiday_schedule_conflicts
  BEFORE INSERT OR UPDATE ON public_holidays
  FOR EACH ROW EXECUTE FUNCTION prevent_holiday_schedule_conflicts();

CREATE OR REPLACE FUNCTION prevent_working_saturday_schedule_conflicts()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' OR NEW.date IS DISTINCT FROM OLD.date THEN
    IF EXISTS (SELECT 1 FROM daily_assignments WHERE date = OLD.date)
       OR EXISTS (SELECT 1 FROM daily_call_plans WHERE date = OLD.date) THEN
      RAISE EXCEPTION 'Remove assignments and call plans before closing date: %', OLD.date
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS prevent_working_saturday_schedule_conflicts ON working_saturdays;
CREATE TRIGGER prevent_working_saturday_schedule_conflicts
  BEFORE DELETE OR UPDATE ON working_saturdays
  FOR EACH ROW EXECUTE FUNCTION prevent_working_saturday_schedule_conflicts();
