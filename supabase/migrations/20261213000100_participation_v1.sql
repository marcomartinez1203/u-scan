-- 9.10 · Propuesta pendiente de autorización. Aplicar en una sola transacción.
-- Una sesión por llamada. El historial de sesiones sigue en uscan_sessions().
-- Una fila por actividad acreditada del plan v1. Si una estación cerrada carece
-- de plan compatible, solo se confirma el cierre y los datos quedan nulos.
CREATE FUNCTION public.uscan_participation_v1(p_session uuid)
RETURNS TABLE (
  station_code text,
  activity_code text,
  activity_version integer,
  participation_state text,
  total integer,
  answered integer,
  skipped_items integer,
  skipped_remainder integer
)
LANGUAGE sql STABLE STRICT SECURITY INVOKER
SET search_path = pg_catalog, pg_temp
SET row_security = on
AS $participation$
  -- Se conserva la RLS del invocador. El consentimiento debe ser el de
  -- esta sesión, incluso si después hubo otra aceptación de la misma versión.
  WITH owned AS (
    SELECT sc.id
    FROM uscan.screenings sc
    JOIN uscan.consents c ON c.id = sc.consent_id
    JOIN uscan.students t ON t.id = c.student_id
    WHERE sc.id = p_session AND sc.state = 'completed' AND sc.ended_at IS NOT NULL
      AND current_user = 'authenticated' AND t.user_id = (SELECT auth.uid())
      AND c.decision = 'accepted' AND c.withdrawn_at IS NULL
      AND c.version_id = (
        SELECT v.id FROM uscan.consent_versions v
        WHERE v.purpose = 'screening' AND v.effective_at <= statement_timestamp()
        ORDER BY v.effective_at DESC LIMIT 1
      )
  ), plan(station, codes) AS (
    VALUES
      ('visual', ARRAY['symbols','reading','contrast','difference']),
      ('auditory', ARRAY['everyday','pairs','messages','sequence']),
      ('cognitive', ARRAY['instructions','memory','target','steps']),
      ('technological', ARRAY['navigation','request','submission','settings'])
  ), executions AS (
    SELECT p.station, r.id AS run_id, x.*
    FROM owned o
    JOIN uscan.station_runs r ON r.screening_id = o.id AND r.completed_at IS NOT NULL
    JOIN uscan.stations s ON s.id = r.station_id
    JOIN plan p ON p.station = s.code
    LEFT JOIN LATERAL (
      SELECT ar.id AS execution_id, ar.activity_id, ar.state,
             a.code::text AS activity, a.version, a.stimulus_count::integer AS n
      FROM uscan.activity_runs ar
      JOIN uscan.activities a ON a.id = ar.activity_id AND a.station_id = r.station_id
      WHERE ar.run_id = r.id AND a.code = ANY(p.codes) AND a.version = 1
        AND a.spec_ref = p.station || '/v1/' || a.code AND a.stimulus_count = 3
    ) x ON true
  ), evidence AS (
    -- No se leen valores de respuesta para compararlos. Se cuenta cada
    -- posición una vez. Un registro de duración sin elección no es respuesta.
    SELECT x.*, m.answers, m.skips, m.bulk, m.positions, m.in_range
    FROM executions x
    CROSS JOIN LATERAL (
      SELECT count(*) FILTER (WHERE k = 'answer')::integer AS answers,
             count(*) FILTER (WHERE k = 'skip_item')::integer AS skips,
             count(*) FILTER (WHERE k = 'skip')::integer AS bulk,
             count(DISTINCT pos) AS positions,
             bool_and(pos IS NULL OR pos BETWEEN 1 AND x.n) AS in_range
      FROM (
        SELECT 'answer' AS k, a.stimulus_no AS pos
        FROM uscan.responses a
        WHERE a.run_id = x.run_id AND a.activity_id = x.activity_id
          AND a.answer_code IS NOT NULL
        UNION ALL
        SELECT e.kind, e.stimulus_no
        FROM uscan.interaction_events e
        WHERE e.activity_run_id = x.execution_id AND e.kind IN ('skip_item','skip')
      ) signals
    ) m
  ), checked AS (
    -- Una elección duplicada o contradictoria con una omisión impide
    -- publicar los conteos. Solo un evento skip cubre el resto pendiente.
    SELECT e.*,
      execution_id IS NOT NULL AND coalesce(in_range, true)
      AND positions = answers + skips
      AND CASE state
        WHEN 'skipped' THEN bulk = 1 AND positions < n
        WHEN 'completed' THEN bulk = 0 AND positions = n
        WHEN 'pending' THEN bulk = 0 AND positions = 0
        ELSE state IN ('active','paused','interrupted') AND bulk = 0
      END AS valid
    FROM evidence e
  )
  -- El cierre técnico puede incluir omisiones individuales. Una omisión
  -- del resto de la actividad conserva la participación previa.
  SELECT station, activity, version,
         CASE
           WHEN valid IS NOT TRUE THEN 'unavailable'
           WHEN state NOT IN ('completed','skipped') THEN state
           WHEN answers = 0 THEN 'skipped'
           WHEN answers < n THEN 'partial'
           ELSE 'completed'
         END,
         n,
         CASE WHEN valid THEN answers END,
         CASE WHEN valid THEN skips END,
         CASE WHEN valid THEN
           CASE WHEN bulk = 1 THEN n - answers - skips ELSE 0 END
         END
  FROM checked
  ORDER BY station, activity
$participation$;

REVOKE ALL ON FUNCTION public.uscan_participation_v1(uuid)
  FROM PUBLIC, anon, authenticated, service_role, uscan_workflow,
       uscan_results, uscan_indicator_backend;
GRANT EXECUTE ON FUNCTION public.uscan_participation_v1(uuid) TO authenticated;
