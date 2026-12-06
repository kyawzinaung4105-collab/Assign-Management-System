/*
  Saturdays and Sundays are closed by default. A weekend date is opened only
  when it is added to working_saturdays (the table name is retained for
  backwards compatibility with the existing database).
*/

DROP POLICY IF EXISTS "ins_working_saturdays" ON working_saturdays;
CREATE POLICY "ins_working_saturdays" ON working_saturdays
  FOR INSERT TO anon, authenticated
  WITH CHECK (extract(dow FROM date) IN (0, 6));

DROP POLICY IF EXISTS "upd_working_saturdays" ON working_saturdays;
CREATE POLICY "upd_working_saturdays" ON working_saturdays
  FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (extract(dow FROM date) IN (0, 6));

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
     OR (extract(dow FROM affected_date) IN (0, 6)
         AND NOT EXISTS (SELECT 1 FROM working_saturdays WHERE date = affected_date)) THEN
    RAISE EXCEPTION 'This date is closed for assignment: %', affected_date
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;
