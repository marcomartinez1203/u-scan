-- Identidad de las solicitudes ejecutadas bajo uscan_workflow.
-- PostgREST establece estos valores después de validar el token. No se acepta
-- un identificador de usuario como argumento ni se amplían permisos en auth.
CREATE FUNCTION uscan.request_user_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, pg_temp AS $$
  SELECT coalesce(
    nullif(current_setting('request.jwt.claim.sub',true),''),
    nullif(current_setting('request.jwt.claims',true),'')::jsonb ->> 'sub'
  )::uuid
$$;
REVOKE ALL ON FUNCTION uscan.request_user_id() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION uscan.request_user_id() TO uscan_workflow;

-- Se conservan las firmas, propietarios, controles de rol y bloqueos.
CREATE OR REPLACE FUNCTION uscan.my_student() RETURNS uuid LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE student uuid;
BEGIN
  SELECT id INTO student FROM students WHERE user_id=uscan.request_user_id() FOR UPDATE;
  IF student IS NULL THEN RAISE EXCEPTION 'student_required' USING ERRCODE='42501'; END IF;
  RETURN student;
END $$;

CREATE OR REPLACE FUNCTION public.uscan_assign(p_case uuid, p_advisor uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
BEGIN
  PERFORM 1 FROM staff_roles WHERE user_id=uscan.request_user_id() AND role='coordinator' FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'coordinator_required' USING ERRCODE='42501'; END IF;
  IF p_advisor IS NULL THEN RAISE EXCEPTION 'advisor_required' USING ERRCODE='23514'; END IF;
  UPDATE referrals SET advisor_id=p_advisor WHERE id=p_case AND closed_at IS NULL AND active_consent(consent_id,'support');
  IF NOT FOUND THEN RAISE EXCEPTION 'case_unavailable' USING ERRCODE='42501'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.uscan_close_case(p_case uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
BEGIN
  UPDATE referrals SET closed_at=clock_timestamp() WHERE id=p_case AND closed_at IS NULL AND advisor_id=uscan.request_user_id()
    AND active_consent(consent_id,'support') AND EXISTS (SELECT 1 FROM staff_roles WHERE user_id=uscan.request_user_id() AND role='advisor');
  IF NOT FOUND THEN RAISE EXCEPTION 'case_unavailable' USING ERRCODE='42501'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.uscan_case_queue() RETURNS TABLE(case_id uuid, support_type_id uuid, advisor_id uuid, opened_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT r.id,r.support_type_id,r.advisor_id,r.opened_at FROM referrals r WHERE r.closed_at IS NULL AND active_consent(r.consent_id,'support')
    AND EXISTS (SELECT 1 FROM staff_roles st WHERE st.user_id=uscan.request_user_id() AND (st.role='coordinator' OR (st.role='advisor' AND r.advisor_id=st.user_id)))
$$;

CREATE OR REPLACE FUNCTION public.uscan_case_contact(p_case uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, uscan, pg_temp AS $$
  SELECT s.user_id FROM referrals r JOIN consents c ON c.id=r.consent_id JOIN students s ON s.id=c.student_id
    WHERE r.id=p_case AND r.closed_at IS NULL AND r.advisor_id=uscan.request_user_id()
      AND active_consent(c.id,'support') AND EXISTS (SELECT 1 FROM staff_roles WHERE user_id=uscan.request_user_id() AND role='advisor')
$$;

ALTER POLICY manage_activity ON uscan.activity_runs TO uscan_workflow
  USING (run_id IN (
    SELECT r.id FROM uscan.station_runs r JOIN uscan.screenings s ON s.id=r.screening_id
    JOIN uscan.consents c ON c.id=s.consent_id JOIN uscan.students t ON t.id=c.student_id
    WHERE t.user_id=(SELECT uscan.request_user_id())
  ))
  WITH CHECK (run_id IN (
    SELECT r.id FROM uscan.station_runs r JOIN uscan.screenings s ON s.id=r.screening_id
    JOIN uscan.consents c ON c.id=s.consent_id JOIN uscan.students t ON t.id=c.student_id
    WHERE t.user_id=(SELECT uscan.request_user_id())
  ));
