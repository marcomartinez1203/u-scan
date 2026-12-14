-- Reutiliza el bloqueo de students y las firmas, propietarios y permisos existentes.
-- La migración no corrige ni elige entre registros históricos ambiguos.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM uscan.screenings s JOIN uscan.consents c ON c.id=s.consent_id
             WHERE s.state='open' GROUP BY c.student_id HAVING count(*)>1) THEN
    RAISE EXCEPTION 'duplicate_open_sessions' USING ERRCODE='23505';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION uscan.check_screening() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE student uuid;
BEGIN
  IF TG_OP='INSERT' THEN
    student := lock_consent(NEW.consent_id,'screening');
    -- Una escritura de la fila bloqueada provoca conflicto de serialización
    -- también cuando el llamador utiliza una instantánea de lectura repetible.
    UPDATE students SET id=student WHERE id=student;
    IF NEW.state<>'open' OR EXISTS (
      SELECT 1 FROM screenings s JOIN consents c ON c.id=s.consent_id
      WHERE s.state='open' AND c.student_id=student
    ) THEN RAISE EXCEPTION 'session_conflict' USING ERRCODE='23514'; END IF;
    NEW.started_at:=clock_timestamp();
  ELSE
    IF (to_jsonb(NEW)-'ended_at'-'state')<>(to_jsonb(OLD)-'ended_at'-'state')
      OR OLD.state<>'open' OR NEW.state='open' THEN
      RAISE EXCEPTION 'invalid_session_change' USING ERRCODE='23514';
    END IF;
    IF NEW.state='completed' THEN
      PERFORM lock_consent(NEW.consent_id,'screening');
      IF EXISTS (SELECT 1 FROM station_runs WHERE screening_id=OLD.id AND completed_at IS NULL) OR
        (SELECT count(*) FROM station_runs r JOIN stations t ON t.id=r.station_id
         WHERE r.screening_id=OLD.id AND r.completed_at IS NOT NULL AND
         t.code IN ('visual','auditory','cognitive','technological'))<>4 THEN
        RAISE EXCEPTION 'stations_pending' USING ERRCODE='23514';
      END IF;
    END IF;
    NEW.ended_at:=clock_timestamp();
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.uscan_start(p_consent uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE student uuid := my_student(); session_id uuid; existing_consent uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM consents WHERE id=p_consent AND student_id=student) THEN
    RAISE EXCEPTION 'consent_unavailable' USING ERRCODE='42501';
  END IF;
  PERFORM lock_consent(p_consent,'screening');
  SELECT s.id,s.consent_id INTO session_id,existing_consent FROM screenings s
    JOIN consents c ON c.id=s.consent_id WHERE c.student_id=student AND s.state='open';
  IF FOUND THEN
    IF existing_consent<>p_consent THEN RAISE EXCEPTION 'session_conflict' USING ERRCODE='23514'; END IF;
    RETURN session_id;
  END IF;
  INSERT INTO screenings(consent_id) VALUES(p_consent) RETURNING id INTO session_id;
  RETURN session_id;
END $$;

CREATE OR REPLACE FUNCTION public.uscan_station(p_session uuid,p_station uuid,p_finish boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE result uuid;
BEGIN
  PERFORM own_session(p_session);
  PERFORM lock_consent((SELECT consent_id FROM screenings WHERE id=p_session),'screening');
  IF p_finish IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'activity_completion_unavailable' USING ERRCODE='23514';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM screenings WHERE id=p_session AND state='open') OR
     NOT EXISTS (SELECT 1 FROM stations WHERE id=p_station AND code IN ('visual','auditory','cognitive','technological')) THEN
    RAISE EXCEPTION 'station_unavailable' USING ERRCODE='23514';
  END IF;
  INSERT INTO station_runs(screening_id,station_id) VALUES(p_session,p_station) ON CONFLICT DO NOTHING;
  SELECT id INTO STRICT result FROM station_runs WHERE screening_id=p_session AND station_id=p_station;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.uscan_end(p_session uuid,p_state text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE current_state text;
BEGIN
  PERFORM own_session(p_session);
  PERFORM lock_consent((SELECT consent_id FROM screenings WHERE id=p_session),'screening');
  IF p_state IS NULL OR p_state NOT IN ('completed','stopped') THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='23514'; END IF;
  SELECT state INTO STRICT current_state FROM screenings WHERE id=p_session;
  IF current_state=p_state THEN RETURN; END IF;
  IF current_state<>'open' THEN RAISE EXCEPTION 'session_closed' USING ERRCODE='23514'; END IF;
  UPDATE screenings SET state=p_state,ended_at=clock_timestamp() WHERE id=p_session;
END $$;
