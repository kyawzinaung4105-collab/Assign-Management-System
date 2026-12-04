/*
# Show imported assignment history in the schedule grid

The import migration stores the source-of-truth history in assignment_history.
The schedule grid reads daily_assignments, so copy imported task assignments into
that table as well. Leave rows are intentionally excluded because leave_entries
already represents them in the grid.
*/

INSERT INTO daily_assignments (date, employee_id, task_type_id, is_manual)
SELECT DISTINCT ON (h.date, h.employee_id)
  h.date,
  h.employee_id,
  h.new_task_type_id,
  false
FROM assignment_history h
WHERE h.source = 'import'
  AND h.new_task_type_id IS NOT NULL
ORDER BY h.date, h.employee_id, h.created_at DESC
ON CONFLICT (date, employee_id) DO NOTHING;
