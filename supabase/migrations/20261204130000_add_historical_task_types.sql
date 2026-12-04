/*
# Add task types found in historical assignment data

Collection, Check, Overdue, Miss, and Month are confirmed task types.
Leave remains a leave/status value and Weekend remains a non-working-day value.
*/

INSERT INTO task_types (name, color, is_active, sort_order)
SELECT v.name, v.color, true, v.sort_order
FROM (VALUES
  ('Collection', '#0EA5E9', 4),
  ('Check',      '#14B8A6', 5),
  ('Overdue',    '#EF4444', 6),
  ('Miss',       '#F59E0B', 7),
  ('Month',      '#6366F1', 8)
) AS v(name, color, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM task_types existing WHERE lower(existing.name) = lower(v.name)
);
