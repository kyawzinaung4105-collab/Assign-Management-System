/*
# Add required leave reasons

Training records do not need a leave reason. Existing Leave records are kept and
classified as Casual Leave so the new required field remains non-null for Leave.
*/

ALTER TABLE leave_entries
  ADD COLUMN IF NOT EXISTS leave_category text;

UPDATE leave_entries
SET leave_category = 'Casual Leave'
WHERE leave_type = 'Leave'
  AND leave_category IS NULL;

ALTER TABLE leave_entries
  DROP CONSTRAINT IF EXISTS leave_entries_category_valid;

ALTER TABLE leave_entries
  ADD CONSTRAINT leave_entries_category_valid CHECK (
    (leave_type = 'Training' AND leave_category IS NULL)
    OR (leave_type = 'Leave' AND leave_category IN ('Casual Leave', 'Annual Leave', 'Medical Leave', 'Exam Leave', 'Unpaid Leave'))
  );
