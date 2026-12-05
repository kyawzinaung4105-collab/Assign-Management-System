/*
  Saturdays are closed by default. Add a date here when the office works
  that Saturday. Public holidays still take precedence over this exception.
*/

CREATE TABLE IF NOT EXISTS working_saturdays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL UNIQUE,
  name text NOT NULL DEFAULT 'Working Saturday',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE working_saturdays ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON working_saturdays TO anon, authenticated;

DROP POLICY IF EXISTS "sel_working_saturdays" ON working_saturdays;
CREATE POLICY "sel_working_saturdays" ON working_saturdays FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ins_working_saturdays" ON working_saturdays;
CREATE POLICY "ins_working_saturdays" ON working_saturdays FOR INSERT TO anon, authenticated WITH CHECK (extract(dow FROM date) = 6);
DROP POLICY IF EXISTS "upd_working_saturdays" ON working_saturdays;
CREATE POLICY "upd_working_saturdays" ON working_saturdays FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (extract(dow FROM date) = 6);
DROP POLICY IF EXISTS "del_working_saturdays" ON working_saturdays;
CREATE POLICY "del_working_saturdays" ON working_saturdays FOR DELETE TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION prevent_closed_schedule_changes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  affected_date date;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  affected_date := NEW.date;

  IF EXISTS (SELECT 1 FROM public_holidays WHERE date = affected_date)
     OR (extract(dow FROM affected_date) = 6
         AND NOT EXISTS (SELECT 1 FROM working_saturdays WHERE date = affected_date)) THEN
    RAISE EXCEPTION 'This date is closed for assignment: %', affected_date
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS block_closed_daily_assignments ON daily_assignments;
CREATE TRIGGER block_closed_daily_assignments
  BEFORE INSERT OR UPDATE ON daily_assignments
  FOR EACH ROW EXECUTE FUNCTION prevent_closed_schedule_changes();

DROP TRIGGER IF EXISTS block_closed_daily_call_plans ON daily_call_plans;
CREATE TRIGGER block_closed_daily_call_plans
  BEFORE INSERT OR UPDATE ON daily_call_plans
  FOR EACH ROW EXECUTE FUNCTION prevent_closed_schedule_changes();
