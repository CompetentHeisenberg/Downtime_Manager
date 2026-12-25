INSERT INTO production_lines (id, name, is_active)
  SELECT id, name, is_active FROM public.production_lines;
INSERT INTO equipment (id, name, line_id, is_active)
  SELECT id, name, line_id, is_active FROM public.equipment;
INSERT INTO downtime_reasons (id, name, is_active, is_failure)
  SELECT id, name, is_active, name = 'Поломка обладнання' FROM public.downtime_reasons;
INSERT INTO users (id, full_name, email, password_hash, role, line_id, is_active, created_at)
  SELECT id, full_name, email, password_hash, role::text::user_role, line_id, is_active, created_at
    FROM public.users;
INSERT INTO downtimes (id, equipment_id, reason_id, started_at, ended_at, comment, created_by, closed_by)
  SELECT id, equipment_id, reason_id, started_at, ended_at, comment, created_by, closed_by
    FROM public.downtimes;
