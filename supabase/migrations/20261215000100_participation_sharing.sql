-- Un permiso por recorrido y asignación. No se copian resultados al expediente.
SET LOCAL search_path=pg_catalog,uscan,pg_temp;
CREATE TABLE uscan.participation_shares (
  referral_id uuid NOT NULL,
  assignment integer NOT NULL,
  screening_id uuid NOT NULL REFERENCES screenings(id),
  generation integer NOT NULL CHECK (generation>0),
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  withdrawn_at timestamptz CHECK (withdrawn_at>=granted_at),
  PRIMARY KEY (referral_id,screening_id,generation),
  FOREIGN KEY (referral_id,assignment) REFERENCES referral_events(referral_id,revision)
);
CREATE UNIQUE INDEX one_current_share ON participation_shares(referral_id,assignment,screening_id)
 WHERE withdrawn_at IS NULL;
CREATE INDEX shares_by_screening ON participation_shares(screening_id);
ALTER TABLE participation_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE participation_shares FORCE ROW LEVEL SECURITY;
REVOKE ALL ON participation_shares FROM PUBLIC,anon,authenticated,service_role,uscan_workflow;
GRANT SELECT,INSERT(referral_id,assignment,screening_id,generation),UPDATE(withdrawn_at)
 ON participation_shares TO uscan_workflow;
CREATE POLICY workflow_read ON participation_shares FOR SELECT TO uscan_workflow USING(true);
CREATE POLICY owner_share ON participation_shares FOR INSERT TO uscan_workflow WITH CHECK (
 EXISTS (SELECT FROM referrals r JOIN consents c ON c.id=r.consent_id
   JOIN students t ON t.id=c.student_id JOIN consents sc ON sc.student_id=t.id
   JOIN screenings s ON s.consent_id=sc.id
   JOIN referral_events e ON e.referral_id=r.id AND e.assigned_advisor_id=r.advisor_id
   WHERE t.user_id=request_user_id() AND r.id=participation_shares.referral_id
     AND e.revision=participation_shares.assignment AND e.action='assign'
     AND s.id=participation_shares.screening_id AND s.state='completed'
     AND r.closed_at IS NULL AND active_consent(c.id,'support') AND active_consent(sc.id,'screening'))
);
CREATE POLICY owner_withdraw ON participation_shares FOR UPDATE TO uscan_workflow
 USING(withdrawn_at IS NULL AND EXISTS (
  SELECT FROM screenings s JOIN consents c ON c.id=s.consent_id JOIN students t ON t.id=c.student_id
  WHERE s.id=participation_shares.screening_id AND t.user_id=request_user_id()))
 WITH CHECK(withdrawn_at IS NOT NULL);

-- La misma proyección sirve para la vista previa y para la consulta autorizada.
-- Un recuento de cero no acredita ni una omisión ni una barrera.
CREATE FUNCTION uscan.shared_counts_v1(p_session uuid) RETURNS jsonb
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,uscan,pg_temp AS $$
 SELECT jsonb_object_agg(code,n) FROM (
   SELECT st.code,count(a.answer_code) n
   FROM station_runs r JOIN stations st ON st.id=r.station_id
   LEFT JOIN responses a ON a.run_id=r.id
   WHERE r.screening_id=p_session AND r.completed_at IS NOT NULL
     AND st.code IN ('visual','auditory','cognitive','technological')
   GROUP BY st.code
 ) counts
$$;
REVOKE ALL ON FUNCTION uscan.shared_counts_v1(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION uscan.shared_counts_v1(uuid) TO uscan_workflow;

CREATE FUNCTION public.uscan_sharing_v1(p_action text,p_session uuid DEFAULT NULL,
 p_case uuid DEFAULT NULL,p_assignment integer DEFAULT NULL,p_generation integer DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
 SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE actor uuid:=request_user_id(); student uuid; screening_consent uuid;
  support_consent uuid; latest participation_shares; destination uuid; payload jsonb;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'identity_required' USING ERRCODE='42501'; END IF;
 IF p_action='read' AND p_case IS NOT NULL AND p_session IS NULL
     AND p_assignment IS NULL AND p_generation IS NULL THEN
   -- Reutiliza los bloqueos, la auditoría y la autorización del detalle de estudiante.
   PERFORM public.uscan_institutional_read_v1('advisor','student',p_case);
   SELECT coalesce(jsonb_agg(jsonb_build_object('closedAt',s.ended_at,
       'counts',shared_counts_v1(s.id)) ORDER BY s.ended_at DESC,s.id),'[]')
   INTO payload
   FROM referrals r JOIN consents c ON c.id=r.consent_id
   JOIN participation_shares g ON g.referral_id=r.id AND g.withdrawn_at IS NULL
   JOIN screenings s ON s.id=g.screening_id AND s.state='completed' AND s.ended_at IS NOT NULL
   JOIN consents sc ON sc.id=s.consent_id AND sc.student_id=c.student_id
   JOIN referral_events e ON e.referral_id=r.id AND e.revision=g.assignment
   WHERE r.id=p_case AND r.closed_at IS NULL AND r.advisor_id=actor
     AND e.assigned_advisor_id=actor AND e.action='assign'
     AND NOT EXISTS (SELECT FROM referral_events x WHERE x.referral_id=r.id
         AND x.revision>e.revision AND x.action IN ('assign','release'))
     AND active_consent(c.id,'support') AND active_consent(sc.id,'screening');
   RETURN payload;
 END IF;
 IF p_session IS NULL OR p_action IS NULL OR NOT (
   (p_action='options' AND p_case IS NULL AND p_assignment IS NULL AND p_generation IS NULL)
   OR (p_action IN ('share','withdraw') AND p_case IS NOT NULL
       AND p_assignment IS NOT NULL AND p_generation IS NOT NULL AND p_generation>=0)
 ) THEN RAISE EXCEPTION 'invalid_input' USING ERRCODE='22023'; END IF;

 -- Serializa decisiones, retirada y lecturas del profesional sobre el mismo estudiante.
 student:=my_student();
 SELECT s.consent_id INTO screening_consent FROM screenings s JOIN consents c ON c.id=s.consent_id
 WHERE s.id=p_session AND c.student_id=student AND s.state='completed' AND s.ended_at IS NOT NULL
   AND active_consent(c.id,'screening');
 IF NOT FOUND THEN RAISE EXCEPTION 'unavailable' USING ERRCODE='P0002'; END IF;
 IF p_action<>'options' THEN
   SELECT r.consent_id,r.advisor_id INTO support_consent,destination
   FROM referrals r JOIN consents c ON c.id=r.consent_id
   WHERE r.id=p_case AND c.student_id=student AND r.closed_at IS NULL
     AND active_consent(c.id,'support') AND r.advisor_id<>actor FOR SHARE OF r;
   IF NOT FOUND THEN RAISE EXCEPTION 'unavailable' USING ERRCODE='P0002'; END IF;
   IF NOT EXISTS (SELECT FROM staff_roles WHERE user_id=destination AND role='advisor')
     OR NOT EXISTS (SELECT FROM referral_events e WHERE e.referral_id=p_case
       AND e.revision=p_assignment AND e.assigned_advisor_id=destination
       AND e.revision=(SELECT max(revision) FROM referral_events WHERE referral_id=p_case
         AND action IN ('assign','release')))
   THEN RAISE EXCEPTION 'assignment_changed' USING ERRCODE='23514'; END IF;
   SELECT * INTO latest FROM participation_shares WHERE referral_id=p_case AND screening_id=p_session
     ORDER BY generation DESC LIMIT 1;
   IF coalesce(latest.generation,0)<>p_generation THEN
     RAISE EXCEPTION 'version_changed' USING ERRCODE='23514';
   END IF;
   IF p_action='share' THEN
     INSERT INTO participation_shares(referral_id,assignment,screening_id,generation)
       VALUES(p_case,p_assignment,p_session,p_generation+1);
   ELSE
     UPDATE participation_shares SET withdrawn_at=clock_timestamp()
       WHERE referral_id=p_case AND assignment=p_assignment AND screening_id=p_session
         AND generation=p_generation AND withdrawn_at IS NULL;
     IF NOT FOUND THEN RAISE EXCEPTION 'version_changed' USING ERRCODE='23514'; END IF;
   END IF;
 END IF;

 SELECT jsonb_build_object('counts',shared_counts_v1(p_session),'options',
   coalesce(jsonb_agg(jsonb_build_object('caseId',r.id,'type',t.name,'advisor',a.work_label,
     'assignment',e.revision,'generation',coalesce(g.generation,0),
     'shared',coalesce(g.assignment=e.revision AND g.withdrawn_at IS NULL,false))
     ORDER BY r.opened_at,r.id),'[]')) INTO payload
 FROM referrals r JOIN consents c ON c.id=r.consent_id JOIN support_types t ON t.id=r.support_type_id
 JOIN staff_roles a ON a.user_id=r.advisor_id AND a.role='advisor' AND a.work_label IS NOT NULL
 JOIN LATERAL (SELECT revision,assigned_advisor_id FROM referral_events WHERE referral_id=r.id
   AND action IN ('assign','release') ORDER BY revision DESC LIMIT 1) e ON e.assigned_advisor_id=r.advisor_id
 LEFT JOIN LATERAL (SELECT * FROM participation_shares WHERE referral_id=r.id AND screening_id=p_session
   ORDER BY generation DESC LIMIT 1) g ON true
 WHERE c.student_id=student AND r.advisor_id<>actor AND r.closed_at IS NULL
   AND active_consent(c.id,'support');
 IF p_action='share' AND (NOT active_consent(screening_consent,'screening')
   OR NOT active_consent(support_consent,'support') OR EXISTS (
    SELECT FROM consent_versions WHERE purpose IN ('screening','support')
      AND effective_at>statement_timestamp() AND effective_at<=clock_timestamp()))
 THEN RAISE EXCEPTION 'consent_changed' USING ERRCODE='23514'; END IF;
 RETURN payload;
END $$;
GRANT CREATE ON SCHEMA public TO uscan_workflow;
ALTER FUNCTION public.uscan_sharing_v1(text,uuid,uuid,integer,integer) OWNER TO uscan_workflow;
REVOKE CREATE ON SCHEMA public FROM uscan_workflow;
REVOKE ALL ON FUNCTION public.uscan_sharing_v1(text,uuid,uuid,integer,integer)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.uscan_sharing_v1(text,uuid,uuid,integer,integer) TO authenticated;
NOTIFY pgrst,'reload schema';
