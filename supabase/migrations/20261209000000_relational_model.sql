-- Se aplica como una sola transacción por el gestor de migraciones.
CREATE SCHEMA uscan;
REVOKE ALL ON SCHEMA uscan FROM PUBLIC, anon, authenticated, service_role;
CREATE ROLE uscan_workflow NOLOGIN NOINHERIT NOBYPASSRLS;
GRANT uscan_workflow TO CURRENT_USER;
GRANT USAGE ON SCHEMA uscan TO authenticated, uscan_workflow;
GRANT USAGE ON SCHEMA auth TO uscan_workflow;
GRANT EXECUTE ON FUNCTION auth.uid() TO uscan_workflow;
SET LOCAL search_path = uscan, pg_catalog;

CREATE DOMAIN nonempty AS text CHECK (btrim(VALUE) <> '');
CREATE TABLE programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code nonempty NOT NULL UNIQUE, name nonempty NOT NULL
);
CREATE TABLE academic_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code nonempty NOT NULL UNIQUE,
  starts_on date NOT NULL, ends_on date NOT NULL CHECK (ends_on >= starts_on)
);
CREATE TABLE students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id),
  program_id uuid NOT NULL REFERENCES programs,
  entry_period_id uuid NOT NULL REFERENCES academic_periods
);
CREATE TABLE staff_roles (
  user_id uuid NOT NULL REFERENCES auth.users(id),
  role text NOT NULL CHECK (role IN ('advisor','coordinator')),
  PRIMARY KEY (user_id, role)
);
CREATE TABLE consent_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose text NOT NULL CHECK (purpose IN ('screening','support')),
  version integer NOT NULL CHECK (version > 0), body nonempty NOT NULL,
  effective_at timestamptz NOT NULL, UNIQUE (purpose, version), UNIQUE (purpose, effective_at)
);
CREATE TABLE consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), student_id uuid NOT NULL REFERENCES students,
  version_id uuid NOT NULL REFERENCES consent_versions,
  decision text NOT NULL CHECK (decision IN ('accepted','declined')),
  decided_at timestamptz NOT NULL DEFAULT clock_timestamp(), withdrawn_at timestamptz,
  CHECK (withdrawn_at IS NULL OR (decision = 'accepted' AND withdrawn_at >= decided_at))
);
CREATE TABLE stations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code nonempty NOT NULL UNIQUE, name nonempty NOT NULL
);
CREATE TABLE activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), station_id uuid NOT NULL REFERENCES stations,
  code nonempty NOT NULL, version integer NOT NULL CHECK (version > 0), spec_ref nonempty NOT NULL,
  UNIQUE (station_id, code, version)
);
CREATE TABLE screenings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), consent_id uuid NOT NULL REFERENCES consents,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(), ended_at timestamptz,
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open','completed','stopped')),
  CHECK ((state = 'open') = (ended_at IS NULL) AND (ended_at IS NULL OR ended_at >= started_at))
);
CREATE TABLE station_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), screening_id uuid NOT NULL REFERENCES screenings,
  station_id uuid NOT NULL REFERENCES stations, started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz CHECK (completed_at >= started_at), UNIQUE (screening_id, station_id)
);
CREATE TABLE responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), run_id uuid NOT NULL REFERENCES station_runs,
  activity_id uuid NOT NULL REFERENCES activities, sequence_no integer NOT NULL CHECK (sequence_no > 0),
  answer_code nonempty, duration_ms integer CHECK (duration_ms >= 0),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (run_id, sequence_no), CHECK (answer_code IS NOT NULL OR duration_ms IS NOT NULL)
);
CREATE TABLE indicators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), station_id uuid NOT NULL REFERENCES stations,
  code nonempty NOT NULL, version integer NOT NULL CHECK (version > 0), definition_ref nonempty NOT NULL,
  UNIQUE (station_id, code, version)
);
CREATE TABLE findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), run_id uuid NOT NULL REFERENCES station_runs,
  indicator_id uuid NOT NULL REFERENCES indicators, outcome_code nonempty NOT NULL,
  generated_at timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE (run_id, indicator_id)
);
CREATE TABLE support_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code nonempty NOT NULL UNIQUE, name nonempty NOT NULL
);
CREATE TABLE referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), consent_id uuid NOT NULL REFERENCES consents,
  support_type_id uuid NOT NULL REFERENCES support_types, finding_id uuid REFERENCES findings,
  advisor_id uuid REFERENCES auth.users(id), opened_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  closed_at timestamptz CHECK (closed_at >= opened_at)
);

CREATE INDEX ON students(entry_period_id, program_id);
CREATE INDEX ON students(program_id);
CREATE INDEX ON consents(student_id, decided_at DESC);
CREATE INDEX ON consents(version_id);
CREATE INDEX ON screenings(consent_id);
CREATE INDEX ON station_runs(station_id);
CREATE INDEX ON responses(activity_id);
CREATE INDEX ON findings(indicator_id);
CREATE INDEX ON referrals(consent_id);
CREATE INDEX ON referrals(finding_id);
CREATE INDEX ON referrals(support_type_id);
CREATE INDEX ON referrals(advisor_id, opened_at) WHERE closed_at IS NULL;

INSERT INTO stations (code, name) VALUES
  ('visual','Visual'), ('auditory','Auditiva'), ('cognitive','Cognitiva'), ('technological','Tecnológica');

-- El dueño de las funciones es independiente del dueño de las tablas.
REVOKE ALL ON ALL TABLES IN SCHEMA uscan FROM PUBLIC, anon, authenticated, service_role;
DO $setup$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'uscan' LOOP
    EXECUTE format('ALTER TABLE uscan.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY workflow ON uscan.%I TO uscan_workflow USING (true) WITH CHECK (true)', t);
  END LOOP;
END
$setup$;
GRANT SELECT ON ALL TABLES IN SCHEMA uscan TO uscan_workflow;
GRANT SELECT ON ALL TABLES IN SCHEMA uscan TO authenticated;
GRANT INSERT ON consents, screenings, station_runs, responses, referrals TO uscan_workflow;
GRANT UPDATE (withdrawn_at) ON consents TO uscan_workflow;
GRANT UPDATE (state, ended_at) ON screenings TO uscan_workflow;
GRANT UPDATE (completed_at) ON station_runs TO uscan_workflow;
GRANT UPDATE (advisor_id, closed_at) ON referrals TO uscan_workflow;
-- El bloqueo de fila del titular requiere privilegio UPDATE en al menos una columna.
GRANT UPDATE (id) ON students TO uscan_workflow;

CREATE POLICY own ON students FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY own ON staff_roles FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY own ON consents FOR SELECT TO authenticated USING (student_id IN (SELECT id FROM students));
CREATE POLICY own ON screenings FOR SELECT TO authenticated USING (consent_id IN (SELECT id FROM consents));
CREATE POLICY own ON station_runs FOR SELECT TO authenticated USING (screening_id IN (SELECT id FROM screenings));
CREATE POLICY own ON responses FOR SELECT TO authenticated USING (run_id IN (SELECT id FROM station_runs));
CREATE POLICY own ON findings FOR SELECT TO authenticated USING (run_id IN (SELECT id FROM station_runs));
CREATE POLICY own ON referrals FOR SELECT TO authenticated USING (consent_id IN (SELECT id FROM consents));
CREATE POLICY catalog ON programs FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
CREATE POLICY catalog ON academic_periods FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
CREATE POLICY catalog ON stations FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
CREATE POLICY catalog ON activities FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
CREATE POLICY catalog ON indicators FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
CREATE POLICY catalog ON support_types FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
CREATE POLICY published ON consent_versions FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL AND effective_at <= now());

-- Funciones internas de integridad. Los procedimientos de usuario solo aceptan
-- identificadores funcionales. La identidad se deriva de auth.uid().
CREATE FUNCTION uscan.current_version(p_id uuid, p_purpose text) RETURNS boolean
LANGUAGE sql STABLE SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM consent_versions v WHERE v.id=p_id AND v.purpose=p_purpose
    AND v.effective_at <= statement_timestamp()
    AND NOT EXISTS (SELECT 1 FROM consent_versions n WHERE n.purpose=v.purpose
      AND n.effective_at > v.effective_at AND n.effective_at <= statement_timestamp()))
$$;
CREATE FUNCTION uscan.active_consent(p_id uuid, p_purpose text) RETURNS boolean
LANGUAGE sql STABLE SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM consents WHERE id=p_id AND decision='accepted'
    AND withdrawn_at IS NULL AND current_version(version_id, p_purpose))
$$;
CREATE FUNCTION uscan.lock_consent(p_id uuid, p_purpose text) RETURNS uuid
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE student uuid;
BEGIN
  SELECT s.id INTO STRICT student FROM students s JOIN consents c ON c.student_id=s.id
    WHERE c.id=p_id FOR UPDATE OF s;
  IF NOT active_consent(p_id,p_purpose) THEN RAISE EXCEPTION 'consent_inactive' USING ERRCODE='23514'; END IF;
  RETURN student;
END $$;
CREATE FUNCTION uscan.protect_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'immutable_revision' USING ERRCODE='23514'; END $$;
CREATE TRIGGER immutable BEFORE UPDATE ON uscan.consent_versions FOR EACH ROW EXECUTE FUNCTION uscan.protect_revision();
CREATE TRIGGER immutable BEFORE UPDATE ON uscan.activities FOR EACH ROW EXECUTE FUNCTION uscan.protect_revision();
CREATE TRIGGER immutable BEFORE UPDATE ON uscan.indicators FOR EACH ROW EXECUTE FUNCTION uscan.protect_revision();
CREATE TRIGGER immutable BEFORE UPDATE ON uscan.responses FOR EACH ROW EXECUTE FUNCTION uscan.protect_revision();
CREATE TRIGGER immutable BEFORE UPDATE ON uscan.findings FOR EACH ROW EXECUTE FUNCTION uscan.protect_revision();
CREATE FUNCTION uscan.check_decision() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE target text;
BEGIN
  PERFORM 1 FROM students WHERE id=NEW.student_id FOR UPDATE;
  SELECT purpose INTO STRICT target FROM consent_versions WHERE id=NEW.version_id;
  IF NOT current_version(NEW.version_id,target) OR NEW.withdrawn_at IS NOT NULL THEN
    RAISE EXCEPTION 'invalid_consent_version' USING ERRCODE='23514';
  END IF;
  UPDATE consents c SET withdrawn_at=clock_timestamp() FROM consent_versions v
    WHERE c.version_id=v.id AND c.student_id=NEW.student_id AND v.purpose=target
      AND c.decision='accepted' AND c.withdrawn_at IS NULL;
  NEW.decided_at := clock_timestamp();
  RETURN NEW;
END $$;
CREATE TRIGGER decide BEFORE INSERT ON consents FOR EACH ROW EXECUTE FUNCTION check_decision();
CREATE FUNCTION uscan.check_withdrawal() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
BEGIN
  IF (to_jsonb(NEW)-'withdrawn_at') <> (to_jsonb(OLD)-'withdrawn_at') OR OLD.withdrawn_at IS NOT NULL
    OR NEW.withdrawn_at IS NULL OR OLD.decision <> 'accepted' THEN RAISE EXCEPTION 'immutable_decision' USING ERRCODE='23514'; END IF;
  PERFORM 1 FROM students WHERE id=OLD.student_id FOR UPDATE;
  NEW.withdrawn_at := clock_timestamp();
  UPDATE screenings SET state='stopped', ended_at=NEW.withdrawn_at WHERE consent_id=OLD.id AND state='open';
  RETURN NEW;
END $$;
CREATE TRIGGER withdraw BEFORE UPDATE ON consents FOR EACH ROW EXECUTE FUNCTION check_withdrawal();

CREATE FUNCTION uscan.check_screening() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    PERFORM lock_consent(NEW.consent_id,'screening');
    IF NEW.state <> 'open' THEN RAISE EXCEPTION 'session_not_open' USING ERRCODE='23514'; END IF;
    NEW.started_at := clock_timestamp();
  ELSE
    IF (to_jsonb(NEW)-'ended_at'-'state') <> (to_jsonb(OLD)-'ended_at'-'state')
      OR OLD.state <> 'open' OR NEW.state='open' THEN RAISE EXCEPTION 'invalid_session_change' USING ERRCODE='23514'; END IF;
    IF NEW.state='completed' THEN
      PERFORM lock_consent(NEW.consent_id,'screening');
      IF EXISTS (SELECT 1 FROM station_runs WHERE screening_id=OLD.id AND completed_at IS NULL)
        THEN RAISE EXCEPTION 'station_still_open' USING ERRCODE='23514'; END IF;
    END IF;
    NEW.ended_at := clock_timestamp();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER session_guard BEFORE INSERT OR UPDATE ON screenings FOR EACH ROW EXECUTE FUNCTION check_screening();
CREATE FUNCTION uscan.check_run() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE consent uuid;
BEGIN
  SELECT consent_id INTO STRICT consent FROM screenings WHERE id=NEW.screening_id;
  PERFORM lock_consent(consent,'screening');
  IF NOT EXISTS (SELECT 1 FROM screenings WHERE id=NEW.screening_id AND state='open') THEN
    RAISE EXCEPTION 'session_closed' USING ERRCODE='23514'; END IF;
  IF TG_OP='INSERT' THEN NEW.started_at := clock_timestamp(); NEW.completed_at := NULL;
  ELSE
    IF OLD.completed_at IS NOT NULL OR NEW.completed_at IS NULL OR
       (to_jsonb(NEW)-'completed_at') <> (to_jsonb(OLD)-'completed_at') THEN
      RAISE EXCEPTION 'invalid_station_change' USING ERRCODE='23514'; END IF;
    NEW.completed_at := clock_timestamp();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER run_guard BEFORE INSERT OR UPDATE ON station_runs FOR EACH ROW EXECUTE FUNCTION check_run();

CREATE FUNCTION uscan.check_observation() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE consent uuid; dimension uuid; finished timestamptz; session_state text;
BEGIN
  SELECT s.consent_id INTO STRICT consent FROM station_runs r JOIN screenings s ON s.id=r.screening_id WHERE r.id=NEW.run_id;
  PERFORM lock_consent(consent,'screening');
  SELECT r.station_id,r.completed_at,s.state INTO dimension,finished,session_state
    FROM station_runs r JOIN screenings s ON s.id=r.screening_id WHERE r.id=NEW.run_id;
  IF TG_TABLE_NAME='responses' THEN
    IF session_state <> 'open' OR finished IS NOT NULL OR NOT EXISTS
      (SELECT 1 FROM activities WHERE id=NEW.activity_id AND station_id=dimension) THEN
      RAISE EXCEPTION 'invalid_activity_attempt' USING ERRCODE='23514'; END IF;
    NEW.recorded_at := clock_timestamp();
  ELSE
    IF finished IS NULL OR NOT EXISTS (SELECT 1 FROM responses WHERE run_id=NEW.run_id)
      OR NOT EXISTS (SELECT 1 FROM indicators WHERE id=NEW.indicator_id AND station_id=dimension)
      OR EXISTS (SELECT 1 FROM findings f JOIN indicators prior ON prior.id=f.indicator_id
        JOIN indicators candidate ON candidate.id=NEW.indicator_id AND candidate.code=prior.code
        WHERE f.run_id=NEW.run_id) THEN RAISE EXCEPTION 'invalid_finding' USING ERRCODE='23514'; END IF;
    NEW.generated_at := clock_timestamp();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER attempt_guard BEFORE INSERT ON responses FOR EACH ROW EXECUTE FUNCTION check_observation();
CREATE TRIGGER finding_guard BEFORE INSERT ON findings FOR EACH ROW EXECUTE FUNCTION check_observation();

CREATE FUNCTION uscan.check_referral() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE student uuid;
BEGIN
  IF TG_OP='UPDATE' THEN
    IF (to_jsonb(NEW)-'advisor_id'-'closed_at') <> (to_jsonb(OLD)-'advisor_id'-'closed_at')
      OR OLD.closed_at IS NOT NULL THEN RAISE EXCEPTION 'invalid_referral_change' USING ERRCODE='23514'; END IF;
    -- Retirar la asignación sigue siendo posible tras una revocación.
    IF NEW.advisor_id IS NULL AND NEW.closed_at IS NULL THEN RETURN NEW; END IF;
  END IF;
  student := lock_consent(NEW.consent_id,'support');
  IF NEW.finding_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM findings f JOIN station_runs r ON r.id=f.run_id
    JOIN screenings s ON s.id=r.screening_id JOIN consents c ON c.id=s.consent_id
    WHERE f.id=NEW.finding_id AND c.student_id=student) THEN
    RAISE EXCEPTION 'invalid_referral_source' USING ERRCODE='23514'; END IF;
  IF NEW.advisor_id IS NOT NULL THEN
    PERFORM 1 FROM staff_roles WHERE user_id=NEW.advisor_id AND role='advisor' FOR KEY SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_advisor' USING ERRCODE='23514'; END IF;
  END IF;
  IF TG_OP='INSERT' THEN NEW.opened_at := clock_timestamp(); NEW.closed_at := NULL;
  ELSIF NEW.closed_at IS NOT NULL THEN NEW.closed_at := clock_timestamp(); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER referral_guard BEFORE INSERT OR UPDATE ON referrals FOR EACH ROW EXECUTE FUNCTION check_referral();
CREATE FUNCTION uscan.remove_assignment() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
BEGIN
  IF OLD.role='advisor' THEN UPDATE referrals SET advisor_id=NULL WHERE advisor_id=OLD.user_id AND closed_at IS NULL; END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER unassign AFTER DELETE ON staff_roles FOR EACH ROW EXECUTE FUNCTION remove_assignment();
CREATE TRIGGER immutable BEFORE UPDATE ON staff_roles FOR EACH ROW EXECUTE FUNCTION protect_revision();
GRANT UPDATE (role) ON staff_roles TO uscan_workflow;

-- Hasta que exista un contrato académico aprobado, ningún código de interpretación
-- o respuesta discreta está habilitado. Las duraciones siguen siendo observables.
CREATE FUNCTION uscan.approved_code(contract_ref text, value text) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$ SELECT false $$;
CREATE FUNCTION uscan.check_code() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
BEGIN
  IF TG_TABLE_NAME='responses' THEN
    IF NEW.answer_code IS NOT NULL AND NOT approved_code((SELECT spec_ref FROM activities WHERE id=NEW.activity_id), NEW.answer_code)
      THEN RAISE EXCEPTION 'unapproved_answer' USING ERRCODE='23514'; END IF;
  ELSIF NOT approved_code((SELECT definition_ref FROM indicators WHERE id=NEW.indicator_id), NEW.outcome_code)
    THEN RAISE EXCEPTION 'unapproved_outcome' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validate_code BEFORE INSERT ON responses FOR EACH ROW EXECUTE FUNCTION check_code();
CREATE TRIGGER validate_code BEFORE INSERT ON findings FOR EACH ROW EXECUTE FUNCTION check_code();

-- Los RPC de escritura son la única superficie de escritura de usuarios autenticados.
CREATE FUNCTION uscan.my_student() RETURNS uuid LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE student uuid;
BEGIN
  SELECT id INTO student FROM students WHERE user_id=auth.uid() FOR UPDATE;
  IF student IS NULL THEN RAISE EXCEPTION 'student_required' USING ERRCODE='42501'; END IF;
  RETURN student;
END $$;
CREATE FUNCTION uscan.own_session(p_session uuid) RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE student uuid := my_student();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM screenings s JOIN consents c ON c.id=s.consent_id WHERE s.id=p_session AND c.student_id=student)
    THEN RAISE EXCEPTION 'session_unavailable' USING ERRCODE='42501'; END IF;
END $$;
CREATE FUNCTION public.uscan_decide(p_version uuid, p_decision text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE result uuid;
BEGIN
  INSERT INTO consents(student_id,version_id,decision) VALUES(my_student(),p_version,p_decision) RETURNING id INTO result;
  RETURN result;
END $$;
CREATE FUNCTION public.uscan_withdraw(p_consent uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE student uuid := my_student();
BEGIN
  UPDATE consents SET withdrawn_at=clock_timestamp() WHERE id=p_consent AND student_id=student AND withdrawn_at IS NULL AND decision='accepted';
  IF NOT FOUND THEN RAISE EXCEPTION 'consent_unavailable' USING ERRCODE='42501'; END IF;
END $$;
CREATE FUNCTION public.uscan_start(p_consent uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE student uuid := my_student(); result uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM consents WHERE id=p_consent AND student_id=student)
    THEN RAISE EXCEPTION 'consent_unavailable' USING ERRCODE='42501'; END IF;
  INSERT INTO screenings(consent_id) VALUES(p_consent) RETURNING id INTO result;
  RETURN result;
END $$;
CREATE FUNCTION public.uscan_end(p_session uuid, p_state text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
BEGIN
  PERFORM own_session(p_session);
  UPDATE screenings SET state=p_state,ended_at=clock_timestamp() WHERE id=p_session;
END $$;
CREATE FUNCTION public.uscan_station(p_session uuid, p_station uuid, p_finish boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE result uuid;
BEGIN
  PERFORM own_session(p_session);
  IF p_finish THEN
    UPDATE station_runs SET completed_at=clock_timestamp() WHERE screening_id=p_session AND station_id=p_station RETURNING id INTO STRICT result;
  ELSE
    INSERT INTO station_runs(screening_id,station_id) VALUES(p_session,p_station) ON CONFLICT DO NOTHING;
    SELECT id INTO STRICT result FROM station_runs WHERE screening_id=p_session AND station_id=p_station;
  END IF;
  RETURN result;
END $$;
CREATE FUNCTION public.uscan_attempt(p_id uuid, p_run uuid, p_activity uuid, p_sequence integer, p_answer text, p_ms integer) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE previous responses%ROWTYPE;
BEGIN
  PERFORM own_session((SELECT screening_id FROM station_runs WHERE id=p_run));
  SELECT * INTO previous FROM responses WHERE id=p_id;
  IF FOUND THEN
    IF ROW(previous.run_id,previous.activity_id,previous.sequence_no,previous.answer_code,previous.duration_ms)
      IS DISTINCT FROM ROW(p_run,p_activity,p_sequence,p_answer,p_ms) THEN RAISE EXCEPTION 'conflicting_attempt' USING ERRCODE='23505'; END IF;
  ELSE
    INSERT INTO responses(id,run_id,activity_id,sequence_no,answer_code,duration_ms) VALUES(p_id,p_run,p_activity,p_sequence,p_answer,p_ms);
  END IF;
  RETURN p_id;
END $$;
CREATE FUNCTION public.uscan_refer(p_consent uuid, p_support uuid, p_finding uuid DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE student uuid := my_student(); result uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM consents WHERE id=p_consent AND student_id=student)
    THEN RAISE EXCEPTION 'consent_unavailable' USING ERRCODE='42501'; END IF;
  INSERT INTO referrals(consent_id,support_type_id,finding_id) VALUES(p_consent,p_support,p_finding) RETURNING id INTO result;
  RETURN result;
END $$;
CREATE FUNCTION public.uscan_assign(p_case uuid, p_advisor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
BEGIN
  PERFORM 1 FROM staff_roles WHERE user_id=auth.uid() AND role='coordinator' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'coordinator_required' USING ERRCODE='42501'; END IF;
  IF p_advisor IS NULL THEN RAISE EXCEPTION 'advisor_required' USING ERRCODE='23514'; END IF;
  UPDATE referrals SET advisor_id=p_advisor WHERE id=p_case AND closed_at IS NULL AND active_consent(consent_id,'support');
  IF NOT FOUND THEN RAISE EXCEPTION 'case_unavailable' USING ERRCODE='42501'; END IF;
END $$;
CREATE FUNCTION public.uscan_close_case(p_case uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
BEGIN
  UPDATE referrals SET closed_at=clock_timestamp() WHERE id=p_case AND closed_at IS NULL AND advisor_id=auth.uid()
    AND active_consent(consent_id,'support') AND EXISTS (SELECT 1 FROM staff_roles WHERE user_id=auth.uid() AND role='advisor');
  IF NOT FOUND THEN RAISE EXCEPTION 'case_unavailable' USING ERRCODE='42501'; END IF;
END $$;
CREATE FUNCTION public.uscan_case_queue() RETURNS TABLE(case_id uuid, support_type_id uuid, advisor_id uuid, opened_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT r.id,r.support_type_id,r.advisor_id,r.opened_at FROM referrals r WHERE r.closed_at IS NULL AND active_consent(r.consent_id,'support')
    AND EXISTS (SELECT 1 FROM staff_roles st WHERE st.user_id=auth.uid() AND (st.role='coordinator' OR (st.role='advisor' AND r.advisor_id=st.user_id)))
$$;
CREATE FUNCTION public.uscan_case_contact(p_case uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT s.user_id FROM referrals r JOIN consents c ON c.id=r.consent_id JOIN students s ON s.id=c.student_id
    WHERE r.id=p_case AND r.closed_at IS NULL AND r.advisor_id=auth.uid()
      AND active_consent(c.id,'support') AND EXISTS (SELECT 1 FROM staff_roles WHERE user_id=auth.uid() AND role='advisor')
$$;
CREATE FUNCTION public.uscan_station_catalog() RETURNS TABLE(id uuid, code text, name text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT s.id,s.code::text,s.name::text FROM stations s ORDER BY s.code
$$;

-- Se transfiere exclusivamente la lista de RPC introducidos por esta migración.
GRANT CREATE ON SCHEMA public TO uscan_workflow;
DO $permissions$
DECLARE proc regprocedure;
BEGIN
  FOREACH proc IN ARRAY ARRAY[
    'public.uscan_decide(uuid,text)'::regprocedure,'public.uscan_withdraw(uuid)'::regprocedure,
    'public.uscan_start(uuid)'::regprocedure,'public.uscan_end(uuid,text)'::regprocedure,
    'public.uscan_station(uuid,uuid,boolean)'::regprocedure,'public.uscan_attempt(uuid,uuid,uuid,integer,text,integer)'::regprocedure,
    'public.uscan_refer(uuid,uuid,uuid)'::regprocedure,'public.uscan_assign(uuid,uuid)'::regprocedure,
    'public.uscan_close_case(uuid)'::regprocedure,'public.uscan_case_queue()'::regprocedure,
    'public.uscan_station_catalog()'::regprocedure,'public.uscan_case_contact(uuid)'::regprocedure
  ] LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO uscan_workflow',proc);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, service_role',proc);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',proc);
  END LOOP;
END $permissions$;
REVOKE CREATE ON SCHEMA public FROM uscan_workflow;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA uscan FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA uscan TO uscan_workflow;
CREATE FUNCTION public.uscan_profile() RETURNS TABLE(id uuid, user_id uuid, program_id uuid, entry_period_id uuid)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT t.id, t.user_id, t.program_id, t.entry_period_id FROM uscan.students t
$$;
REVOKE ALL ON FUNCTION public.uscan_profile() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.uscan_profile() TO authenticated;
CREATE FUNCTION public.uscan_consents() RETURNS TABLE(id uuid, student_id uuid, version_id uuid, decision text, decided_at timestamptz, withdrawn_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT t.id, t.student_id, t.version_id, t.decision::text, t.decided_at, t.withdrawn_at FROM uscan.consents t
$$;
REVOKE ALL ON FUNCTION public.uscan_consents() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.uscan_consents() TO authenticated;
CREATE FUNCTION public.uscan_sessions() RETURNS TABLE(id uuid, consent_id uuid, started_at timestamptz, ended_at timestamptz, state text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT t.id, t.consent_id, t.started_at, t.ended_at, t.state::text FROM uscan.screenings t
$$;
REVOKE ALL ON FUNCTION public.uscan_sessions() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.uscan_sessions() TO authenticated;
CREATE FUNCTION public.uscan_runs() RETURNS TABLE(id uuid, screening_id uuid, station_id uuid, started_at timestamptz, completed_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT t.id, t.screening_id, t.station_id, t.started_at, t.completed_at FROM uscan.station_runs t
$$;
REVOKE ALL ON FUNCTION public.uscan_runs() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.uscan_runs() TO authenticated;
CREATE FUNCTION public.uscan_responses() RETURNS TABLE(id uuid, run_id uuid, activity_id uuid, sequence_no integer, answer_code text, duration_ms integer, recorded_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT t.id, t.run_id, t.activity_id, t.sequence_no, t.answer_code::text, t.duration_ms, t.recorded_at FROM uscan.responses t
$$;
REVOKE ALL ON FUNCTION public.uscan_responses() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.uscan_responses() TO authenticated;
CREATE FUNCTION public.uscan_findings() RETURNS TABLE(id uuid, run_id uuid, indicator_id uuid, outcome_code text, generated_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT t.id, t.run_id, t.indicator_id, t.outcome_code::text, t.generated_at FROM uscan.findings t
$$;
REVOKE ALL ON FUNCTION public.uscan_findings() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.uscan_findings() TO authenticated;
CREATE FUNCTION public.uscan_referrals() RETURNS TABLE(id uuid, consent_id uuid, support_type_id uuid, finding_id uuid, advisor_id uuid, opened_at timestamptz, closed_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT t.id, t.consent_id, t.support_type_id, t.finding_id, t.advisor_id, t.opened_at, t.closed_at FROM uscan.referrals t
$$;
REVOKE ALL ON FUNCTION public.uscan_referrals() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.uscan_referrals() TO authenticated;
CREATE FUNCTION public.uscan_versions() RETURNS TABLE(id uuid, purpose text, version integer, body text, effective_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT t.id, t.purpose::text, t.version, t.body::text, t.effective_at FROM uscan.consent_versions t
$$;
REVOKE ALL ON FUNCTION public.uscan_versions() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.uscan_versions() TO authenticated;
CREATE FUNCTION public.uscan_supports() RETURNS TABLE(id uuid, code text, name text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT t.id, t.code::text, t.name::text FROM uscan.support_types t
$$;
REVOKE ALL ON FUNCTION public.uscan_supports() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.uscan_supports() TO authenticated;
-- Rol sin inicio de sesión reservado al futuro proceso de emisión.
CREATE ROLE uscan_results NOLOGIN NOINHERIT NOBYPASSRLS;
GRANT USAGE ON SCHEMA uscan TO uscan_results;
GRANT INSERT ON findings TO uscan_workflow;
CREATE FUNCTION uscan.emit_finding(p_run uuid, p_indicator uuid, p_code text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE result uuid;
BEGIN
  INSERT INTO findings(run_id,indicator_id,outcome_code) VALUES(p_run,p_indicator,p_code) RETURNING id INTO result;
  RETURN result;
END $$;
GRANT CREATE ON SCHEMA uscan TO uscan_workflow;
ALTER FUNCTION uscan.emit_finding(uuid,uuid,text) OWNER TO uscan_workflow;
REVOKE CREATE ON SCHEMA uscan FROM uscan_workflow;
REVOKE ALL ON FUNCTION uscan.emit_finding(uuid,uuid,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION uscan.emit_finding(uuid,uuid,text) TO uscan_results;
NOTIFY pgrst, 'reload schema';
