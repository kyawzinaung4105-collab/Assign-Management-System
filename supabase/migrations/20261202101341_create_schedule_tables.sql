
/*
# Staff Schedule Assignment System

## Tables Created
- employees: staff members with active status and sort order
- task_types: assignable tasks (Inbound, Recall, Post, Loan&Saving, etc.)
- leave_entries: per-employee leave or training on specific dates
- public_holidays: holidays that block auto-assignment
- daily_assignments: one row per employee per date, with is_manual flag to protect manual overrides

## Security
Single-tenant, open anon+authenticated RLS on all tables.
*/

CREATE TABLE IF NOT EXISTS employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS task_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  color text NOT NULL DEFAULT '#3B82F6',
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leave_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  date date NOT NULL,
  leave_type text NOT NULL CHECK (leave_type IN ('Leave', 'Training')),
  created_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, date)
);

CREATE TABLE IF NOT EXISTS public_holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL UNIQUE,
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS daily_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  task_type_id uuid NOT NULL REFERENCES task_types(id) ON DELETE CASCADE,
  is_manual boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE(date, employee_id)
);

ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public_holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_assignments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON employees TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON task_types TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON leave_entries TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public_holidays TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON daily_assignments TO anon, authenticated;

DROP POLICY IF EXISTS "sel_employees" ON employees;
CREATE POLICY "sel_employees" ON employees FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ins_employees" ON employees;
CREATE POLICY "ins_employees" ON employees FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "upd_employees" ON employees;
CREATE POLICY "upd_employees" ON employees FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "del_employees" ON employees;
CREATE POLICY "del_employees" ON employees FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "sel_task_types" ON task_types;
CREATE POLICY "sel_task_types" ON task_types FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ins_task_types" ON task_types;
CREATE POLICY "ins_task_types" ON task_types FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "upd_task_types" ON task_types;
CREATE POLICY "upd_task_types" ON task_types FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "del_task_types" ON task_types;
CREATE POLICY "del_task_types" ON task_types FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "sel_leave_entries" ON leave_entries;
CREATE POLICY "sel_leave_entries" ON leave_entries FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ins_leave_entries" ON leave_entries;
CREATE POLICY "ins_leave_entries" ON leave_entries FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "upd_leave_entries" ON leave_entries;
CREATE POLICY "upd_leave_entries" ON leave_entries FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "del_leave_entries" ON leave_entries;
CREATE POLICY "del_leave_entries" ON leave_entries FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "sel_public_holidays" ON public_holidays;
CREATE POLICY "sel_public_holidays" ON public_holidays FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ins_public_holidays" ON public_holidays;
CREATE POLICY "ins_public_holidays" ON public_holidays FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "upd_public_holidays" ON public_holidays;
CREATE POLICY "upd_public_holidays" ON public_holidays FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "del_public_holidays" ON public_holidays;
CREATE POLICY "del_public_holidays" ON public_holidays FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "sel_daily_assignments" ON daily_assignments;
CREATE POLICY "sel_daily_assignments" ON daily_assignments FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ins_daily_assignments" ON daily_assignments;
CREATE POLICY "ins_daily_assignments" ON daily_assignments FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "upd_daily_assignments" ON daily_assignments;
CREATE POLICY "upd_daily_assignments" ON daily_assignments FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "del_daily_assignments" ON daily_assignments;
CREATE POLICY "del_daily_assignments" ON daily_assignments FOR DELETE TO anon, authenticated USING (true);
