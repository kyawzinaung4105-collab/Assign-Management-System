
/*
# Seed default employees and task types

Inserts the 15 employees visible in the user's screenshot and 4 task types.
Uses INSERT ... ON CONFLICT DO NOTHING so re-running is safe.
*/

INSERT INTO task_types (name, color, is_active, sort_order) VALUES
  ('Inbound',      '#3B82F6', true, 0),
  ('Recall',       '#F97316', true, 1),
  ('Post',         '#22C55E', true, 2),
  ('Loan&Saving',  '#A855F7', true, 3)
ON CONFLICT DO NOTHING;

INSERT INTO employees (name, is_active, sort_order) VALUES
  ('Mya Thet Lael',       true, 0),
  ('Ingyin Kyaw Htay',    true, 1),
  ('Poe Seint Thu',       true, 2),
  ('Theint Theint Thu',   true, 3),
  ('Hla Thazin Khine',    true, 4),
  ('Aung Kyaw Moe',       true, 5),
  ('Bhone Min Kha',       true, 6),
  ('Aye Chan Pwint',      true, 7),
  ('Ei Thinzar Aung',     true, 8),
  ('May Myat Thu',        true, 9),
  ('Sat Paing Lin',       true, 10),
  ('Wain Yan Htet Paing', true, 11),
  ('Nadi Lin',            true, 12),
  ('Hnin Hnin Aung',      true, 13),
  ('Shine Lynn Htet',     true, 14)
ON CONFLICT DO NOTHING;
