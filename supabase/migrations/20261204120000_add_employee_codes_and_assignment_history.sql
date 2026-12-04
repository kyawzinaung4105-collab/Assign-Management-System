/*
# Stable employee codes and assignment audit history

Employee names can change, but employee_code remains the stable import key.
Assignment history keeps the original and final task when a manual override happens.
*/

ALTER TABLE employees ADD COLUMN IF NOT EXISTS employee_code text;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employees_employee_code_digits_only') THEN
    ALTER TABLE employees ADD CONSTRAINT employees_employee_code_digits_only
      CHECK (employee_code IS NULL OR employee_code ~ '^[0-9]+$');
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS employees_employee_code_unique
  ON employees (employee_code)
  WHERE employee_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS assignment_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  previous_task_type_id uuid REFERENCES task_types(id) ON DELETE SET NULL,
  new_task_type_id uuid REFERENCES task_types(id) ON DELETE SET NULL,
  source text NOT NULL CHECK (source IN ('automatic', 'manual', 'import')),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assignment_history_date_employee
  ON assignment_history (date, employee_id, created_at);

ALTER TABLE assignment_history ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON assignment_history TO anon, authenticated;

DROP POLICY IF EXISTS "sel_assignment_history" ON assignment_history;
CREATE POLICY "sel_assignment_history" ON assignment_history FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ins_assignment_history" ON assignment_history;
CREATE POLICY "ins_assignment_history" ON assignment_history FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "upd_assignment_history" ON assignment_history;
CREATE POLICY "upd_assignment_history" ON assignment_history FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "del_assignment_history" ON assignment_history;
CREATE POLICY "del_assignment_history" ON assignment_history FOR DELETE TO anon, authenticated USING (true);
