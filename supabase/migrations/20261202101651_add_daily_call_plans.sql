
/*
# Add owner-selected daily call plans

## Purpose
Lets the owner choose the call/task types that may be used on each date before running auto-assignment. The scheduler will only choose from these saved call types and will still balance against assignment history.

## New table
- daily_call_plans: one row per selected task type and date
- date: date the call plan applies to
- task_type_id: selected task/call type

## Security
Single-tenant, open anon+authenticated RLS with separate CRUD policies. Existing schedule data is unchanged.
*/

CREATE TABLE IF NOT EXISTS daily_call_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  task_type_id uuid NOT NULL REFERENCES task_types(id) ON DELETE CASCADE,
  headcount int NOT NULL DEFAULT 1 CHECK (headcount > 0),
  created_at timestamptz DEFAULT now(),
  UNIQUE(date, task_type_id)
);

ALTER TABLE daily_call_plans ADD COLUMN IF NOT EXISTS headcount int NOT NULL DEFAULT 1;
ALTER TABLE daily_call_plans DROP CONSTRAINT IF EXISTS daily_call_plans_headcount_check;
ALTER TABLE daily_call_plans ADD CONSTRAINT daily_call_plans_headcount_check CHECK (headcount > 0);

CREATE INDEX IF NOT EXISTS idx_daily_call_plans_date ON daily_call_plans(date);

ALTER TABLE daily_call_plans ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON daily_call_plans TO anon, authenticated;

DROP POLICY IF EXISTS "sel_daily_call_plans" ON daily_call_plans;
CREATE POLICY "sel_daily_call_plans" ON daily_call_plans FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ins_daily_call_plans" ON daily_call_plans;
CREATE POLICY "ins_daily_call_plans" ON daily_call_plans FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "upd_daily_call_plans" ON daily_call_plans;
CREATE POLICY "upd_daily_call_plans" ON daily_call_plans FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "del_daily_call_plans" ON daily_call_plans;
CREATE POLICY "del_daily_call_plans" ON daily_call_plans FOR DELETE TO anon, authenticated USING (true);
