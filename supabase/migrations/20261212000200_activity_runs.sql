-- 9.5 · Pendiente de autorización. El gestor debe aplicar el archivo en una transacción.
-- No existe correspondencia fiable entre secuencia de intento y posición del estímulo.
LOCK TABLE uscan.responses IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT FROM uscan.responses) THEN
    RAISE EXCEPTION 'historical_responses_require_mapping' USING ERRCODE = '23514';
  END IF;
END $$;

ALTER TABLE uscan.activities ADD COLUMN stimulus_count smallint CHECK (stimulus_count > 0);

CREATE TABLE uscan.activity_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES uscan.station_runs(id),
  activity_id uuid NOT NULL REFERENCES uscan.activities(id),
  state text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  started_at timestamptz,
  ended_at timestamptz,
  UNIQUE (run_id, activity_id),
  CHECK (started_at IS NULL OR started_at >= created_at),
  CHECK (ended_at IS NULL OR ended_at >= coalesce(started_at,created_at)),
  CHECK (CASE state
    WHEN 'pending' THEN started_at IS NULL AND ended_at IS NULL
    WHEN 'skipped' THEN ended_at IS NOT NULL
    WHEN 'completed' THEN started_at IS NOT NULL AND ended_at IS NOT NULL
    ELSE state IN ('active','paused','interrupted') AND started_at IS NOT NULL AND ended_at IS NULL
  END)
);
CREATE INDEX activity_runs_revision ON uscan.activity_runs(activity_id);

CREATE TABLE uscan.interaction_events (
  id uuid PRIMARY KEY,
  activity_run_id uuid NOT NULL REFERENCES uscan.activity_runs(id),
  event_no bigint NOT NULL CHECK (event_no > 0),
  kind text NOT NULL,
  stimulus_no smallint CHECK (stimulus_no > 0),
  detail text,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (activity_run_id,event_no),
  CHECK (CASE
    WHEN kind IN ('adaptation_on','adaptation_off') THEN
      stimulus_no IS NOT NULL AND detail IS NOT NULL AND detail IN
        ('text_enlargement','contrast','description','assisted_reading','linear','alternative_input')
    WHEN kind='viewport' THEN detail IS NOT NULL AND detail IN ('compact','medium','wide')
    WHEN kind='skip_item' THEN stimulus_no IS NOT NULL AND detail IS NULL
    WHEN kind IN ('help','pause','interrupt','resume') THEN detail IS NULL
    ELSE kind IN ('start','complete','skip') AND stimulus_no IS NULL AND detail IS NULL
  END)
);
CREATE UNIQUE INDEX interaction_events_single_skip ON uscan.interaction_events(activity_run_id,stimulus_no)
  WHERE kind='skip_item';

ALTER TABLE uscan.responses
  ADD COLUMN stimulus_no smallint NOT NULL CHECK (stimulus_no > 0),
  ADD COLUMN last_event_no bigint NOT NULL CHECK (last_event_no > 0),
  ADD CONSTRAINT response_activity_run FOREIGN KEY (run_id,activity_id)
    REFERENCES uscan.activity_runs(run_id,activity_id);
CREATE INDEX responses_by_stimulus ON uscan.responses(run_id,activity_id,stimulus_no);

ALTER TABLE uscan.activity_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE uscan.interaction_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON uscan.activity_runs, uscan.interaction_events
  FROM PUBLIC, anon, authenticated, service_role, uscan_workflow;
GRANT SELECT ON uscan.activity_runs, uscan.interaction_events TO authenticated, uscan_workflow;
GRANT INSERT (run_id,activity_id), UPDATE (state,started_at,ended_at)
  ON uscan.activity_runs TO uscan_workflow;
GRANT INSERT (id,activity_run_id,kind,stimulus_no,detail)
  ON uscan.interaction_events TO uscan_workflow;

-- El rol interno tiene acceso al catálogo y a las tablas anteriores. Se limita
-- expresamente su visibilidad por UID también en las políticas nuevas.
CREATE POLICY own_activity ON uscan.activity_runs FOR SELECT TO authenticated
  USING (run_id IN (SELECT id FROM uscan.station_runs));
CREATE POLICY manage_activity ON uscan.activity_runs FOR ALL TO uscan_workflow
  USING (run_id IN (
    SELECT r.id FROM uscan.station_runs r JOIN uscan.screenings s ON s.id=r.screening_id
    JOIN uscan.consents c ON c.id=s.consent_id JOIN uscan.students t ON t.id=c.student_id
    WHERE t.user_id=(SELECT auth.uid())
  ))
  WITH CHECK (run_id IN (
    SELECT r.id FROM uscan.station_runs r JOIN uscan.screenings s ON s.id=r.screening_id
    JOIN uscan.consents c ON c.id=s.consent_id JOIN uscan.students t ON t.id=c.student_id
    WHERE t.user_id=(SELECT auth.uid())
  ));
CREATE POLICY own_event ON uscan.interaction_events FOR SELECT TO authenticated, uscan_workflow
  USING (activity_run_id IN (SELECT id FROM uscan.activity_runs));
CREATE POLICY append_event ON uscan.interaction_events FOR INSERT TO uscan_workflow
  WITH CHECK (activity_run_id IN (SELECT id FROM uscan.activity_runs));

-- Todas las funciones siguientes son internas y se ejecutan con el rol invocante.
CREATE FUNCTION uscan.activity_context(p_run uuid,p_activity uuid) RETURNS smallint
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE session_id uuid; n smallint;
BEGIN
  SELECT screening_id INTO session_id FROM station_runs WHERE id=p_run;
  PERFORM own_session(session_id);
  PERFORM lock_consent((SELECT consent_id FROM screenings WHERE id=session_id),'screening');
  SELECT a.stimulus_count INTO n FROM station_runs r
    JOIN screenings s ON s.id=r.screening_id
    JOIN activities a ON a.station_id=r.station_id
    WHERE r.id=p_run AND a.id=p_activity AND r.completed_at IS NULL AND s.state='open';
  IF n IS NULL THEN RAISE EXCEPTION 'activity_unavailable' USING ERRCODE='23514'; END IF;
  RETURN n;
END $$;

CREATE FUNCTION uscan.plan_activity() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
BEGIN
  PERFORM activity_context(NEW.run_id,NEW.activity_id);
  IF EXISTS (SELECT 1 FROM activity_runs ar JOIN activities a ON a.id=ar.activity_id
    JOIN activities candidate ON candidate.id=NEW.activity_id AND candidate.code=a.code
    WHERE ar.run_id=NEW.run_id AND a.id<>candidate.id) THEN
    RAISE EXCEPTION 'activity_revision_conflict' USING ERRCODE='23514';
  END IF;
  NEW.created_at:=clock_timestamp();
  NEW.state:='pending';
  NEW.started_at:=NULL;
  NEW.ended_at:=NULL;
  RETURN NEW;
END $$;
CREATE TRIGGER plan_activity BEFORE INSERT ON uscan.activity_runs
  FOR EACH ROW EXECUTE FUNCTION uscan.plan_activity();

-- El estado solo puede reflejar un evento ya insertado en esta ejecución.
CREATE FUNCTION uscan.guard_activity_state() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE action text; stamp timestamptz;
BEGIN
  SELECT kind, recorded_at INTO action,stamp FROM interaction_events
    WHERE activity_run_id=OLD.id ORDER BY event_no DESC LIMIT 1;
  IF NOT FOUND OR OLD.state IN ('completed','skipped') OR NEW.state=OLD.state OR
    NEW.state IS DISTINCT FROM (CASE action
      WHEN 'start' THEN 'active' WHEN 'resume' THEN 'active'
      WHEN 'pause' THEN 'paused' WHEN 'interrupt' THEN 'interrupted'
      WHEN 'skip' THEN 'skipped' WHEN 'complete' THEN 'completed' END)
    OR NEW.started_at IS DISTINCT FROM (CASE WHEN action='start' THEN stamp ELSE OLD.started_at END)
    OR NEW.ended_at IS DISTINCT FROM (CASE WHEN action IN ('skip','complete') THEN stamp END)
    OR (NEW.id,NEW.run_id,NEW.activity_id,NEW.created_at) IS DISTINCT FROM
       (OLD.id,OLD.run_id,OLD.activity_id,OLD.created_at)
  THEN RAISE EXCEPTION 'activity_event_required' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_activity_state BEFORE UPDATE ON uscan.activity_runs
  FOR EACH ROW EXECUTE FUNCTION uscan.guard_activity_state();

CREATE FUNCTION uscan.check_stimulus() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE execution uuid; n smallint;
BEGIN
  n:=activity_context(NEW.run_id,NEW.activity_id);
  SELECT id INTO execution FROM activity_runs
    WHERE run_id=NEW.run_id AND activity_id=NEW.activity_id AND state='active' FOR UPDATE;
  IF execution IS NULL OR NEW.stimulus_no IS NULL OR NEW.stimulus_no>n OR EXISTS (
    SELECT 1 FROM interaction_events WHERE activity_run_id=execution
      AND stimulus_no=NEW.stimulus_no AND kind='skip_item'
  ) THEN RAISE EXCEPTION 'invalid_stimulus' USING ERRCODE='23514'; END IF;
  -- Corte de la secuencia al recibir este intento. Las adaptaciones posteriores
  -- no se atribuyen retroactivamente a una respuesta anterior.
  SELECT max(event_no) INTO NEW.last_event_no FROM interaction_events WHERE activity_run_id=execution;
  RETURN NEW;
END $$;
CREATE TRIGGER stimulus_guard BEFORE INSERT ON uscan.responses
  FOR EACH ROW EXECUTE FUNCTION uscan.check_stimulus();

CREATE FUNCTION uscan.prepare_interaction() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE ar activity_runs%ROWTYPE; n smallint;
BEGIN
  SELECT * INTO ar FROM activity_runs WHERE id=NEW.activity_run_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'activity_unavailable' USING ERRCODE='42501'; END IF;
  n:=activity_context(ar.run_id,ar.activity_id);
  IF NEW.stimulus_no>n THEN RAISE EXCEPTION 'invalid_stimulus' USING ERRCODE='23514'; END IF;
  PERFORM 1 FROM activity_runs WHERE id=ar.id FOR UPDATE;
  SELECT coalesce(max(event_no),0)+1 INTO NEW.event_no FROM interaction_events WHERE activity_run_id=ar.id;
  NEW.recorded_at:=clock_timestamp();
  RETURN NEW;
END $$;
CREATE TRIGGER prepare_interaction BEFORE INSERT ON uscan.interaction_events
  FOR EACH ROW EXECUTE FUNCTION uscan.prepare_interaction();

-- Un reintento con ON CONFLICT DO NOTHING no ejecuta el cambio de estado.
CREATE FUNCTION uscan.apply_interaction() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE ar activity_runs%ROWTYPE; target text; resolved integer; total smallint;
BEGIN
  SELECT * INTO STRICT ar FROM activity_runs WHERE id=NEW.activity_run_id FOR UPDATE;
  IF NEW.kind IN ('skip','complete') THEN
    SELECT stimulus_count INTO STRICT total FROM activities WHERE id=ar.activity_id;
    SELECT count(*) INTO resolved FROM (
      SELECT stimulus_no FROM responses WHERE run_id=ar.run_id AND activity_id=ar.activity_id
        AND answer_code IS NOT NULL
      UNION
      SELECT stimulus_no FROM interaction_events WHERE activity_run_id=ar.id AND kind='skip_item'
    ) items;
  END IF;
  CASE
    WHEN NEW.kind='start' AND ar.state='pending' THEN target:='active';
    WHEN NEW.kind='resume' AND ar.state IN ('paused','interrupted') THEN target:='active';
    WHEN NEW.kind='pause' AND ar.state='active' THEN target:='paused';
    WHEN NEW.kind='interrupt' AND ar.state='active' THEN target:='interrupted';
    WHEN NEW.kind='skip' AND ar.state IN ('pending','active','paused','interrupted')
      AND resolved<total THEN target:='skipped';
    WHEN NEW.kind='complete' AND ar.state='active' AND resolved=total THEN target:='completed';
    WHEN ar.state='active' AND NEW.kind='skip_item' THEN
      IF EXISTS (SELECT 1 FROM responses WHERE run_id=ar.run_id AND activity_id=ar.activity_id
        AND stimulus_no=NEW.stimulus_no AND answer_code IS NOT NULL) THEN
        RAISE EXCEPTION 'already_answered' USING ERRCODE='23514';
      END IF;
      RETURN NULL;
    WHEN ar.state='active' AND NEW.kind IN ('help','adaptation_on','adaptation_off','viewport') THEN
      RETURN NULL;
    ELSE RAISE EXCEPTION 'invalid_activity_transition' USING ERRCODE='23514';
  END CASE;
  UPDATE activity_runs SET state=target,
    started_at=CASE WHEN NEW.kind='start' THEN NEW.recorded_at ELSE started_at END,
    ended_at=CASE WHEN target IN ('completed','skipped') THEN NEW.recorded_at END
    WHERE id=ar.id;
  RETURN NULL;
END $$;
CREATE TRIGGER apply_interaction AFTER INSERT ON uscan.interaction_events
  FOR EACH ROW EXECUTE FUNCTION uscan.apply_interaction();
CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON uscan.interaction_events
  FOR EACH ROW EXECUTE FUNCTION uscan.protect_revision();

REVOKE ALL ON FUNCTION uscan.activity_context(uuid,uuid), uscan.plan_activity(), uscan.guard_activity_state(),
  uscan.check_stimulus(), uscan.prepare_interaction(), uscan.apply_interaction()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION uscan.activity_context(uuid,uuid), uscan.plan_activity(), uscan.guard_activity_state(),
  uscan.check_stimulus(), uscan.prepare_interaction(), uscan.apply_interaction()
  TO uscan_workflow;
