SELECT pg_advisory_xact_lock(hashtext('downtime-tracker-schema'));

DO $$
BEGIN
  IF to_regtype('user_role') IS NULL THEN
    CREATE TYPE user_role AS ENUM ('line_manager', 'technician', 'engineer', 'admin');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS production_lines (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role user_role NOT NULL,
  line_id integer REFERENCES production_lines(id),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_line_by_role CHECK ((role = 'line_manager') = (line_id IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS equipment (
  id serial PRIMARY KEY,
  name text NOT NULL,
  line_id integer NOT NULL REFERENCES production_lines(id),
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE (line_id, name)
);
CREATE TABLE IF NOT EXISTS downtime_reasons (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS downtimes (
  id bigserial PRIMARY KEY,
  equipment_id integer NOT NULL REFERENCES equipment(id),
  reason_id integer NOT NULL REFERENCES downtime_reasons(id),
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  comment text,
  created_by integer NOT NULL REFERENCES users(id),
  closed_by integer REFERENCES users(id),
  CONSTRAINT downtimes_closed_consistency CHECK ((ended_at IS NULL) = (closed_by IS NULL)),
  CONSTRAINT downtimes_time_order CHECK (ended_at IS NULL OR ended_at >= started_at)
);

ALTER TABLE equipment
  ADD COLUMN IF NOT EXISTS work_from time NOT NULL DEFAULT '00:00',
  ADD COLUMN IF NOT EXISTS work_to time NOT NULL DEFAULT '00:00';

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_attribute WHERE attrelid = 'downtime_reasons'::regclass
                 AND attname = 'is_failure' AND NOT attisdropped) THEN
    ALTER TABLE downtime_reasons ADD COLUMN is_failure boolean NOT NULL DEFAULT false;
    UPDATE downtime_reasons SET is_failure = true WHERE name = 'Поломка обладнання';
  END IF;
END $$;

ALTER TABLE downtimes
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by integer REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS repair_seconds integer
    CONSTRAINT repair_time_within_stop CHECK (
      repair_seconds IS NULL OR
      (ended_at IS NOT NULL AND repair_seconds > 0 AND
       repair_seconds <= EXTRACT(EPOCH FROM ended_at - started_at))
    );

CREATE TABLE IF NOT EXISTS repair_requests (
  id bigserial PRIMARY KEY,
  downtime_id bigint NOT NULL UNIQUE REFERENCES downtimes(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by integer NOT NULL REFERENCES users(id),
  accepted_at timestamptz,
  accepted_by integer REFERENCES users(id),
  CONSTRAINT repair_accepted_consistency CHECK ((accepted_at IS NULL) = (accepted_by IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS downtimes_one_live_per_equipment
  ON downtimes (equipment_id) WHERE ended_at IS NULL AND deleted_at IS NULL;
DROP INDEX IF EXISTS downtimes_one_active_per_equipment;

CREATE INDEX IF NOT EXISTS downtimes_equipment_started_idx ON downtimes (equipment_id, started_at DESC);
CREATE INDEX IF NOT EXISTS downtimes_reason_idx ON downtimes (reason_id);
CREATE INDEX IF NOT EXISTS downtimes_started_at_idx ON downtimes (started_at DESC);
CREATE INDEX IF NOT EXISTS downtimes_ended_at_idx ON downtimes (ended_at) WHERE ended_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS downtimes_archive_idx ON downtimes (deleted_at) WHERE deleted_at IS NOT NULL;

CREATE OR REPLACE VIEW downtime_records AS
  SELECT d.id, d.equipment_id, e.name AS equipment_name, e.line_id, l.name AS line_name,
         d.reason_id, r.name AS reason_name, d.started_at, d.ended_at,
         d.ended_at IS NULL AS is_active,
         COALESCE(d.ended_at, d.deleted_at, now()) - d.started_at AS duration,
         d.comment, d.created_by, d.closed_by, d.deleted_at, d.deleted_by, r.is_failure, d.repair_seconds
    FROM downtimes d
    JOIN equipment e ON e.id = d.equipment_id
    JOIN production_lines l ON l.id = e.line_id
    JOIN downtime_reasons r ON r.id = d.reason_id;

CREATE OR REPLACE VIEW downtimes_view AS
  SELECT * FROM downtime_records WHERE deleted_at IS NULL;
