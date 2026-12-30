-- Public visitors may read the planner, but only the configured admin and
-- allowlisted email accounts may write. The UI is not the security boundary;
-- every write is enforced here by RLS as well.

CREATE TABLE IF NOT EXISTS public.app_editors (
  email text PRIMARY KEY CHECK (email = lower(btrim(email))),
  added_by_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.app_editors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_editors FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.app_editors TO authenticated;

CREATE OR REPLACE FUNCTION public.is_app_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
      AND lower(u.email) = 'kyawzinaung4105@gmail.com'
  );
$$;

CREATE OR REPLACE FUNCTION public.can_edit_app()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE u.id = auth.uid()
      AND u.email_confirmed_at IS NOT NULL
      AND (
        lower(u.email) = 'kyawzinaung4105@gmail.com'
        OR EXISTS (
          SELECT 1 FROM public.app_editors e
          WHERE lower(e.email) = lower(u.email)
        )
      )
    );
$$;

REVOKE ALL ON FUNCTION public.is_app_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_edit_app() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_app_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_app() TO anon, authenticated;

CREATE POLICY app_editors_select_self_or_admin ON public.app_editors
  FOR SELECT TO authenticated
  USING (public.is_app_admin() OR lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
CREATE POLICY app_editors_insert_admin_only ON public.app_editors
  FOR INSERT TO authenticated
  WITH CHECK (public.is_app_admin() AND lower(added_by_email) = lower(coalesce(auth.jwt() ->> 'email', '')));
CREATE POLICY app_editors_delete_admin_only ON public.app_editors
  FOR DELETE TO authenticated
  USING (public.is_app_admin());

DO $$
DECLARE
  target_table text;
  old_policy record;
  app_tables text[] := ARRAY[
    'employees', 'task_types', 'leave_entries', 'public_holidays',
    'daily_assignments', 'daily_call_plans', 'working_saturdays', 'assignment_history'
  ];
BEGIN
  FOREACH target_table IN ARRAY app_tables LOOP
    FOR old_policy IN
      SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = target_table
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', old_policy.policyname, target_table);
    END LOOP;

    EXECUTE format('REVOKE INSERT, UPDATE, DELETE ON public.%I FROM anon, authenticated', target_table);
    EXECUTE format('GRANT SELECT ON public.%I TO anon, authenticated', target_table);
    EXECUTE format('GRANT INSERT, UPDATE, DELETE ON public.%I TO authenticated', target_table);
    EXECUTE format('CREATE POLICY public_read ON public.%I FOR SELECT TO anon, authenticated USING (true)', target_table);
    EXECUTE format('CREATE POLICY editors_insert ON public.%I FOR INSERT TO authenticated WITH CHECK (public.can_edit_app())', target_table);
    EXECUTE format('CREATE POLICY editors_update ON public.%I FOR UPDATE TO authenticated USING (public.can_edit_app()) WITH CHECK (public.can_edit_app())', target_table);
    EXECUTE format('CREATE POLICY editors_delete ON public.%I FOR DELETE TO authenticated USING (public.can_edit_app())', target_table);
  END LOOP;
END $$;

-- This SECURITY INVOKER function is callable only by logged-in roles and
-- also checks the editor allowlist before performing its multi-table write.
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
  IF NOT public.can_edit_app() THEN
    RAISE EXCEPTION 'Only approved editors can change the schedule' USING ERRCODE = '42501';
  END IF;
  IF target_date IS NULL OR target_name IS NULL OR NULLIF(btrim(target_name), '') IS NULL THEN
    RAISE EXCEPTION 'A holiday date and name are required';
  END IF;
  IF target_date <= CURRENT_DATE THEN
    RAISE EXCEPTION 'Completed schedule dates cannot be changed: %', target_date USING ERRCODE = 'check_violation';
  END IF;
  IF expected_assignment_count IS NULL OR expected_plan_count IS NULL
     OR expected_assignment_count < 0 OR expected_plan_count < 0 THEN
    RAISE EXCEPTION 'Expected schedule counts cannot be negative';
  END IF;

  SELECT count(*)::integer INTO actual_assignment_count
  FROM public.daily_assignments WHERE date = target_date;
  SELECT count(*)::integer INTO actual_plan_count
  FROM public.daily_call_plans WHERE date = target_date;
  IF actual_assignment_count <> expected_assignment_count OR actual_plan_count <> expected_plan_count THEN
    RAISE EXCEPTION
      'The schedule changed after review. It now has % assignment(s) and % task plan(s); refresh and review again.',
      actual_assignment_count, actual_plan_count USING ERRCODE = '40001';
  END IF;

  DELETE FROM public.daily_assignments WHERE date = target_date;
  GET DIAGNOSTICS deleted_assignment_count = ROW_COUNT;
  DELETE FROM public.daily_call_plans WHERE date = target_date;
  GET DIAGNOSTICS deleted_plan_count = ROW_COUNT;
  INSERT INTO public.public_holidays (date, name) VALUES (target_date, btrim(target_name));
  RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION public.close_schedule_date_as_holiday(date, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_schedule_date_as_holiday(date, text, integer, integer) TO authenticated;

NOTIFY pgrst, 'reload schema';
