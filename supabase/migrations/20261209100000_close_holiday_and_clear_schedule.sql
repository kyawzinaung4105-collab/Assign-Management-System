-- Allow the calendar UI to close a future date as a public holiday after
-- explicitly confirming and atomically clearing that date's scheduled work.
-- Assignment history is intentionally retained.
CREATE OR REPLACE FUNCTION public.close_schedule_date_as_holiday(
  target_date date,
  target_name text,
  expected_assignment_count integer,
  expected_plan_count integer
)
RETURNS TABLE (deleted_assignment_count integer, deleted_plan_count integer)
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  actual_assignment_count integer;
  actual_plan_count integer;
BEGIN
  IF target_date IS NULL OR target_name IS NULL OR NULLIF(btrim(target_name), '') IS NULL THEN
    RAISE EXCEPTION 'A holiday date and name are required';
  END IF;

  IF target_date <= CURRENT_DATE THEN
    RAISE EXCEPTION 'Completed schedule dates cannot be changed: %', target_date
      USING ERRCODE = 'check_violation';
  END IF;

  IF expected_assignment_count IS NULL OR expected_plan_count IS NULL
     OR expected_assignment_count < 0 OR expected_plan_count < 0 THEN
    RAISE EXCEPTION 'Expected schedule counts cannot be negative';
  END IF;

  SELECT count(*)::integer
  INTO actual_assignment_count
  FROM public.daily_assignments
  WHERE date = target_date;

  SELECT count(*)::integer
  INTO actual_plan_count
  FROM public.daily_call_plans
  WHERE date = target_date;

  IF actual_assignment_count <> expected_assignment_count
     OR actual_plan_count <> expected_plan_count THEN
    RAISE EXCEPTION
      'The schedule changed after review. It now has % assignment(s) and % task plan(s); refresh and review again.',
      actual_assignment_count, actual_plan_count
      USING ERRCODE = '40001';
  END IF;

  DELETE FROM public.daily_assignments
  WHERE date = target_date;
  GET DIAGNOSTICS deleted_assignment_count = ROW_COUNT;

  DELETE FROM public.daily_call_plans
  WHERE date = target_date;
  GET DIAGNOSTICS deleted_plan_count = ROW_COUNT;

  INSERT INTO public.public_holidays (date, name)
  VALUES (target_date, btrim(target_name));

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.close_schedule_date_as_holiday(date, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.close_schedule_date_as_holiday(date, text, integer, integer) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
