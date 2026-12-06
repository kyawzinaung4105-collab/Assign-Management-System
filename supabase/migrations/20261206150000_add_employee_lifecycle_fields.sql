/* Track staff lifecycle dates and the reason a staff member left. */
ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS join_date date,
  ADD COLUMN IF NOT EXISTS leave_date date,
  ADD COLUMN IF NOT EXISTS exit_reason text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'employees_exit_reason_allowed'
  ) THEN
    ALTER TABLE employees ADD CONSTRAINT employees_exit_reason_allowed
      CHECK (exit_reason IS NULL OR exit_reason IN ('Resign', 'Absconded', 'Urgent Resign'));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION sync_employee_active_status()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.is_active := NEW.leave_date IS NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS employees_sync_active_status ON employees;
CREATE TRIGGER employees_sync_active_status
  BEFORE INSERT OR UPDATE ON employees
  FOR EACH ROW EXECUTE FUNCTION sync_employee_active_status();

UPDATE employees
SET is_active = (leave_date IS NULL);
