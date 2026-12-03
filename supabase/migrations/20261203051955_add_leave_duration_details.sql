
/*
# Add full-day and half-day availability details

## Purpose
Adds precise availability information to leave and training records. Existing records remain full-day records by default.

## Modified table
- leave_entries.duration: Full or Half, defaulting to Full
- leave_entries.half_day: Morning or Evening for Half records, otherwise null

## Data rules
Full records must not have a half-day value. Half records must specify Morning or Evening. Auto-assignment skips Full records but keeps Half records available for the other part of the day.

## Security
Existing single-tenant RLS, policies, and grants remain unchanged.
*/

ALTER TABLE leave_entries ADD COLUMN IF NOT EXISTS duration text NOT NULL DEFAULT 'Full';
ALTER TABLE leave_entries ADD COLUMN IF NOT EXISTS half_day text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'leave_entries_duration_valid'
  ) THEN
    ALTER TABLE leave_entries ADD CONSTRAINT leave_entries_duration_valid
      CHECK (
        (duration = 'Full' AND half_day IS NULL)
        OR (duration = 'Half' AND half_day IN ('Morning', 'Evening'))
      );
  END IF;
END $$;
