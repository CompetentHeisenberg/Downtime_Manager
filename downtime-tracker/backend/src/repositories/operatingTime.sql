WITH bounds AS (
  SELECT $1::timestamptz AS lo, LEAST($2::timestamptz, now()) AS hi
), machines AS (
  SELECT e.id, e.work_from, e.work_to, b.lo, b.hi
    FROM equipment e JOIN production_lines l ON e.line_id = l.id
    CROSS JOIN bounds b
   WHERE b.lo < b.hi AND e.is_active AND l.is_active
     AND ($3::int IS NULL OR e.line_id = $3)
     AND ($4::int IS NULL OR e.id = $4)
), shifts AS (
  SELECT id, tstzmultirange(tstzrange(lo, hi, '[)')) AS hours
    FROM machines WHERE work_from = work_to
  UNION ALL
  SELECT id, range_agg(
           tstzrange(shift_start, greatest(shift_start, shift_end), '[)')
           * tstzrange(lo, hi, '[)')
         ) AS hours
    FROM machines
    CROSS JOIN LATERAL generate_series(
      (lo AT TIME ZONE 'Europe/Kyiv')::date - 1,
      (hi AT TIME ZONE 'Europe/Kyiv')::date::timestamp,
      interval '1 day') AS days(day)
    CROSS JOIN LATERAL (
      SELECT (day::date + work_from) AT TIME ZONE 'Europe/Kyiv' AS shift_start,
             (day::date + (work_to < work_from)::int + work_to)
               AT TIME ZONE 'Europe/Kyiv' AS shift_end
    ) local_shift
   WHERE work_from <> work_to GROUP BY id
), per_machine AS (
  SELECT s.id, s.hours AS scheduled, s.hours - COALESCE(
           range_agg(tstzrange(d.started_at, d.ended_at, '[)'))
             FILTER (WHERE d.id IS NOT NULL), '{}'::tstzmultirange
         ) AS uptime,
         COUNT(*) FILTER (WHERE r.is_failure AND s.hours @> d.started_at
           AND ($5::int IS NULL OR d.reason_id = $5)) AS failures
    FROM shifts s CROSS JOIN bounds b
    LEFT JOIN downtimes d ON d.equipment_id = s.id AND d.deleted_at IS NULL
      AND d.started_at < b.hi AND (d.ended_at IS NULL OR d.ended_at >= b.lo)
    LEFT JOIN downtime_reasons r ON r.id = d.reason_id
   GROUP BY s.id, s.hours
)
SELECT COALESCE(SUM(failures), 0)::int AS failure_count,
       COALESCE(ROUND(SUM((SELECT SUM(EXTRACT(EPOCH FROM upper(t) - lower(t)))
                            FROM unnest(scheduled) t))), 0)::float8 AS scheduled_seconds,
       COALESCE(ROUND(SUM((SELECT SUM(EXTRACT(EPOCH FROM upper(t) - lower(t)))
                            FROM unnest(uptime) t))), 0)::float8 AS operating_seconds
  FROM per_machine;
