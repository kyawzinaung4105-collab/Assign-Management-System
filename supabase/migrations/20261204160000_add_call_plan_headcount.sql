/*
# Add per-task headcount to existing daily call plans

Existing call plans default to one person per task. The planner can now override
that number for each selected task on each date.
*/

ALTER TABLE daily_call_plans
  ADD COLUMN IF NOT EXISTS headcount int NOT NULL DEFAULT 1;

ALTER TABLE daily_call_plans
  DROP CONSTRAINT IF EXISTS daily_call_plans_headcount_check;

ALTER TABLE daily_call_plans
  ADD CONSTRAINT daily_call_plans_headcount_check CHECK (headcount > 0);
