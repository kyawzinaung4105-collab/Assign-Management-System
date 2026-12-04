/*
# Allow custom leave types

The standard leave reasons remain available, and users may add another clear
custom reason when needed. Training records still do not use a leave reason.
*/

ALTER TABLE leave_entries
  DROP CONSTRAINT IF EXISTS leave_entries_category_valid;

ALTER TABLE leave_entries
  ADD CONSTRAINT leave_entries_category_valid CHECK (
    (leave_type = 'Training' AND leave_category IS NULL)
    OR (leave_type = 'Leave' AND leave_category IS NOT NULL AND length(trim(leave_category)) > 0)
  );
