/*
  Repair the task catalog for existing deployments.

  Some environments applied the base seed but not the historical task-type
  migration, leaving only Inbound visible. Add every expected task type when
  it is missing, while preserving existing rows and their colors/order.
*/

INSERT INTO task_types (name, color, is_active, sort_order)
SELECT v.name, v.color, true, v.sort_order
FROM (VALUES
  ('Inbound',     '#3B82F6', 0),
  ('Recall',      '#F97316', 1),
  ('Post',        '#22C55E', 2),
  ('Loan&Saving', '#A855F7', 3),
  ('Collection',  '#0EA5E9', 4),
  ('Check',       '#14B8A6', 5),
  ('Overdue',     '#EF4444', 6),
  ('Miss',        '#F59E0B', 7),
  ('Month',       '#6366F1', 8),
  ('Weekend',     '#64748B', 9)
) AS v(name, color, sort_order)
WHERE NOT EXISTS (
  SELECT 1
  FROM task_types existing
  WHERE lower(existing.name) = lower(v.name)
);
