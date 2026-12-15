-- 9.12 M2. Requiere M1 en la misma transacción. No crea usuarios, roles ni servicios.
SET LOCAL search_path=pg_catalog,uscan,pg_temp;
-- La etiqueta profesional se provisiona fuera del panel. Solo se usa para asignar.
ALTER TABLE uscan.staff_roles ADD COLUMN work_label text
 CHECK (work_label IS NULL OR (role='advisor' AND work_label=btrim(work_label)
   AND length(work_label) BETWEEN 1 AND 80 AND work_label !~ '[[:cntrl:]]'));
CREATE UNIQUE INDEX advisor_work_label ON uscan.staff_roles(lower(work_label)) WHERE work_label IS NOT NULL;
-- La identidad del rol sigue siendo inmutable. Nadie recibe permisos nuevos sobre la tabla.
DROP TRIGGER immutable ON uscan.staff_roles;
CREATE TRIGGER immutable BEFORE UPDATE OF role,user_id ON uscan.staff_roles
 FOR EACH ROW EXECUTE FUNCTION uscan.protect_revision();

-- Las etiquetas y el vocabulario requieren validación institucional independiente.
-- Hasta entonces no se puede registrar una actuación, incluso invocando directamente la RPC.
CREATE FUNCTION uscan.institutional_codes_v1() RETURNS text[]
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
 SELECT ARRAY[]::text[]
$$;
REVOKE ALL ON FUNCTION uscan.institutional_codes_v1() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION uscan.institutional_codes_v1() TO uscan_workflow;

-- Identificar la regla de transición por su definición. No asumir el sufijo generado por PostgreSQL.
DO $constraints$
DECLARE transition_name name;
BEGIN
  SELECT conname INTO STRICT transition_name FROM pg_constraint
   WHERE conrelid='uscan.referral_events'::regclass AND contype='c'
     AND pg_get_constraintdef(oid) LIKE '%CASE action%';
  EXECUTE format('ALTER TABLE uscan.referral_events DROP CONSTRAINT %I',transition_name);
END $constraints$;
ALTER TABLE uscan.referral_events
 DROP CONSTRAINT referral_events_action_check,
 ADD COLUMN action_code text,
 ADD CONSTRAINT referral_events_action_check CHECK (action IN
   ('create','cancel','assign','release','review','start','finish','follow_up')),
 ADD CONSTRAINT referral_events_code CHECK (
   (action='follow_up')=(action_code IS NOT NULL)
   AND (action_code IS NULL OR action_code IN ('guidance_v1','information_v1','follow_up_v1'))),
 ADD CONSTRAINT referral_events_transition CHECK (CASE action
    WHEN 'create' THEN actor_role='student' AND to_state='pending'
    WHEN 'cancel' THEN actor_role='student' AND to_state='cancelled'
    WHEN 'review' THEN actor_role='advisor' AND from_state='pending' AND to_state='in_review'
    WHEN 'start' THEN actor_role='advisor' AND from_state='in_review' AND to_state='in_support'
    WHEN 'finish' THEN actor_role='advisor' AND from_state='in_support' AND to_state='completed'
    WHEN 'follow_up' THEN actor_role='advisor' AND from_state='in_support' AND to_state='in_support'
    WHEN 'assign' THEN actor_role='coordinator' AND from_state=to_state
    WHEN 'release' THEN from_state=to_state ELSE false END);

-- Defensa común a las asignaciones desde el panel y desde uscan_support_action_v1.
CREATE FUNCTION uscan.guard_destination_v1() RETURNS trigger
 LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,uscan,pg_temp AS $$
BEGIN
  PERFORM 1 FROM staff_roles WHERE role='advisor' AND user_id=NEW.assigned_advisor_id
    AND user_id<>NEW.actor_id AND work_label IS NOT NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_destination' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION uscan.guard_destination_v1() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER guard_destination BEFORE INSERT ON uscan.referral_events
 FOR EACH ROW WHEN (NEW.action='assign') EXECUTE FUNCTION uscan.guard_destination_v1();

-- Todas las lecturas de casos se auditan en la misma transacción. Ninguna devuelve
-- identificadores de personas, contactos, resultados o datos de otras solicitudes.
CREATE FUNCTION public.uscan_institutional_read_v1(
 p_role text,p_view text,p_case uuid DEFAULT NULL,p_state text DEFAULT NULL,
 p_type uuid DEFAULT NULL,p_unassigned boolean DEFAULT false,p_offset integer DEFAULT 0,
 p_from date DEFAULT NULL,p_until date DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE actor uuid:=request_user_id(); payload jsonb; owner_id uuid; target referrals;
  rows_json jsonb; choices jsonb; is_detail boolean:=p_view IN ('detail','student','advisors');
BEGIN
  PERFORM 1 FROM staff_roles WHERE user_id=actor AND role=p_role FOR KEY SHARE;
  IF NOT FOUND OR p_view IS NULL OR NOT (
    (p_role='advisor' AND p_view IN ('queue','students','detail','student')) OR
    (p_role='coordinator' AND p_view IN ('summary','queue','detail','advisors'))
  ) THEN RAISE EXCEPTION 'institutional_access' USING ERRCODE='42501'; END IF;
  IF (is_detail AND p_case IS NULL) OR (p_view='summary' AND p_case IS NOT NULL)
    OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 1000000 OR p_unassigned IS NULL
    OR (p_unassigned AND p_role<>'coordinator')
    OR (p_state IS NOT NULL AND p_state NOT IN ('pending','in_review','in_support'))
    OR (p_from IS NOT NULL AND p_until IS NOT NULL AND p_from>=p_until)
    OR ((is_detail OR p_view='summary') AND (p_offset<>0 OR p_state IS NOT NULL OR p_type IS NOT NULL
       OR p_unassigned OR p_from IS NOT NULL OR p_until IS NOT NULL))
  THEN RAISE EXCEPTION 'invalid_query' USING ERRCODE='22023'; END IF;

  IF is_detail THEN
    SELECT s.user_id INTO owner_id FROM referrals r JOIN consents c ON c.id=r.consent_id
      JOIN students s ON s.id=c.student_id WHERE r.id=p_case AND s.user_id<>actor
      AND r.closed_at IS NULL AND active_consent(r.consent_id,'support')
      AND (p_role='coordinator' OR r.advisor_id=actor) FOR SHARE OF s;
    IF NOT FOUND THEN RAISE EXCEPTION 'case_unavailable' USING ERRCODE='P0002'; END IF;
    SELECT * INTO target FROM referrals r WHERE r.id=p_case AND r.closed_at IS NULL
      AND (p_role='coordinator' OR r.advisor_id=actor) AND active_consent(r.consent_id,'support') FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'case_unavailable' USING ERRCODE='P0002'; END IF;
    IF p_view='advisors' THEN
      SELECT coalesce(jsonb_agg(work_label ORDER BY work_label),'[]') INTO payload FROM staff_roles
       WHERE role='advisor' AND work_label IS NOT NULL AND user_id NOT IN (actor,owner_id)
       AND user_id IS DISTINCT FROM target.advisor_id;
    ELSE
      SELECT jsonb_build_object('id',r.id,'type',t.name,'openedAt',r.opened_at,'state',last_event.to_state,
        'revision',last_event.revision,'assigned',r.advisor_id IS NOT NULL,
        'label',CASE WHEN p_role='coordinator' THEN a.work_label END,
        'codes',CASE WHEN p_role='advisor' AND last_event.to_state='in_support'
          THEN institutional_codes_v1() ELSE ARRAY[]::text[] END,
        'events',(SELECT jsonb_agg(jsonb_build_object('action',e.action,'at',e.occurred_at,
          'role',e.actor_role,'code',e.action_code) ORDER BY e.revision)
          FROM referral_events e WHERE e.referral_id=r.id AND (p_role='advisor' OR e.action<>'follow_up')))
      INTO payload FROM referrals r JOIN support_types t ON t.id=r.support_type_id
      LEFT JOIN staff_roles a ON a.user_id=r.advisor_id AND a.role='advisor'
      CROSS JOIN LATERAL (SELECT to_state,revision FROM referral_events WHERE referral_id=r.id
        ORDER BY revision DESC LIMIT 1) last_event WHERE r.id=p_case;
    END IF;
  ELSIF p_view='summary' THEN
    -- Solo carga operativa de abiertos. Los acumulados históricos requieren M3.
    SELECT jsonb_build_object('pending',count(*) FILTER(WHERE e.to_state='pending'),
      'in_review',count(*) FILTER(WHERE e.to_state='in_review'),
      'in_support',count(*) FILTER(WHERE e.to_state='in_support'),
      'unassigned',count(*) FILTER(WHERE r.advisor_id IS NULL))
    INTO payload FROM referrals r JOIN consents c ON c.id=r.consent_id JOIN students s ON s.id=c.student_id
    CROSS JOIN LATERAL (SELECT to_state FROM referral_events WHERE referral_id=r.id ORDER BY revision DESC LIMIT 1) e
    WHERE r.closed_at IS NULL AND s.user_id<>actor AND active_consent(c.id,'support');
  ELSE
    WITH allowed AS MATERIALIZED (
      SELECT r.id,t.name,t.id type_id,r.opened_at,r.advisor_id IS NOT NULL assigned,
        CASE WHEN p_role='coordinator' THEN a.work_label END label,e.to_state,e.revision
      FROM referrals r JOIN consents c ON c.id=r.consent_id JOIN students s ON s.id=c.student_id
      JOIN support_types t ON t.id=r.support_type_id
      LEFT JOIN staff_roles a ON a.user_id=r.advisor_id AND a.role='advisor'
      CROSS JOIN LATERAL (SELECT revision,to_state FROM referral_events WHERE referral_id=r.id ORDER BY revision DESC LIMIT 1) e
      WHERE r.closed_at IS NULL AND s.user_id<>actor AND active_consent(c.id,'support')
        AND (p_role='coordinator' OR r.advisor_id=actor)
    ), page AS (
      SELECT * FROM allowed WHERE (p_case IS NULL OR id=p_case)
        AND (p_state IS NULL OR to_state=p_state) AND (p_type IS NULL OR type_id=p_type)
        AND (NOT p_unassigned OR NOT assigned)
        AND (p_from IS NULL OR opened_at >= p_from::timestamp AT TIME ZONE 'America/Bogota')
        AND (p_until IS NULL OR opened_at < p_until::timestamp AT TIME ZONE 'America/Bogota')
      ORDER BY opened_at,id LIMIT 11 OFFSET p_offset
    )
    SELECT (SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'type',name,'openedAt',opened_at,
      'revision',revision,'state',to_state,'assigned',assigned,'label',label) ORDER BY opened_at,id),'[]') FROM page),
      (SELECT coalesce(jsonb_agg(jsonb_build_object('id',type_id,'name',name) ORDER BY name,type_id),'[]')
        FROM (SELECT DISTINCT type_id,name FROM allowed) types)
    INTO rows_json,choices;
    payload:=jsonb_build_object('items',rows_json-10,'types',choices,
       'next',CASE WHEN jsonb_array_length(rows_json)>10 THEN p_offset+10 END);
  END IF;
  INSERT INTO institutional_audit(actor_id,actor_role,operation,purpose,referral_id)
    VALUES(actor,p_role,p_view,CASE p_role WHEN 'coordinator' THEN 'distribution' ELSE 'support' END,
     CASE WHEN is_detail THEN p_case END);
  RETURN payload;
END $$;

CREATE FUNCTION public.uscan_institutional_action_v1(
 p_action text,p_case uuid,p_revision integer,p_operation uuid,p_label text DEFAULT NULL,p_code text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE actor uuid:=request_user_id(); destination uuid; original uuid; r referrals;
 prev referral_events; prior referral_events; fingerprint text;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('assign','review','start','finish','follow_up')
    OR p_case IS NULL OR p_revision IS NULL OR p_revision<1 OR p_operation IS NULL
    OR (p_action='assign')<>(p_label IS NOT NULL) OR (p_action='follow_up')<>(p_code IS NOT NULL)
  THEN RAISE EXCEPTION 'invalid_command' USING ERRCODE='22023'; END IF;
  PERFORM 1 FROM staff_roles WHERE user_id=actor
    AND role=CASE WHEN p_action='assign' THEN 'coordinator' ELSE 'advisor' END FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'role_required' USING ERRCODE='42501'; END IF;
  IF p_action='assign' THEN
    SELECT user_id INTO destination FROM staff_roles
      WHERE role='advisor' AND work_label=p_label AND user_id<>actor FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_destination' USING ERRCODE='23514'; END IF;
  END IF;
  IF p_action<>'follow_up' THEN
    RETURN public.uscan_support_action_v1(p_action,p_operation,p_case,p_revision,NULL,NULL,destination);
  END IF;
  IF NOT (p_code=ANY(institutional_codes_v1())) THEN
    RAISE EXCEPTION 'code_unavailable' USING ERRCODE='23514';
  END IF;
  SELECT c.id INTO original FROM referrals x JOIN consents c ON c.id=x.consent_id
    JOIN students s ON s.id=c.student_id WHERE x.id=p_case AND x.advisor_id=actor AND s.user_id<>actor;
  IF NOT FOUND THEN RAISE EXCEPTION 'case_unavailable' USING ERRCODE='P0002'; END IF;
  PERFORM lock_consent(original,'support');
  SELECT * INTO r FROM referrals WHERE id=p_case AND advisor_id=actor AND closed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'case_unavailable' USING ERRCODE='P0002'; END IF;
  fingerprint:=encode(sha256(convert_to(jsonb_build_array(p_action,p_case,p_revision,p_code)::text,'UTF8')),'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||p_operation::text,0));
  SELECT * INTO prior FROM referral_events WHERE actor_id=actor AND operation_id=p_operation;
  IF FOUND THEN
    IF prior.request_hash<>fingerprint THEN RAISE EXCEPTION 'idempotency_conflict' USING ERRCODE='23505'; END IF;
    RETURN jsonb_build_object('id',p_case,'replayed',true);
  END IF;
  SELECT * INTO STRICT prev FROM referral_events WHERE referral_id=p_case ORDER BY revision DESC LIMIT 1;
  IF prev.revision<>p_revision OR prev.to_state<>'in_support' THEN
    RAISE EXCEPTION 'case_changed' USING ERRCODE='23514';
  END IF;
  INSERT INTO referral_events(referral_id,revision,action,from_state,to_state,actor_id,actor_role,
    operation_id,request_hash,action_code)
    VALUES(p_case,p_revision+1,'follow_up','in_support','in_support',actor,'advisor',p_operation,fingerprint,p_code);
  IF NOT active_consent(original,'support') OR EXISTS (
    SELECT FROM consent_versions WHERE purpose='support'
      AND effective_at>statement_timestamp() AND effective_at<=clock_timestamp()
  ) THEN RAISE EXCEPTION 'consent_changed' USING ERRCODE='23514'; END IF;
  RETURN jsonb_build_object('id',p_case,'replayed',false);
END $$;

GRANT CREATE ON SCHEMA public TO uscan_workflow;
DO $permissions$
DECLARE fn regprocedure;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.uscan_institutional_read_v1(text,text,uuid,text,uuid,boolean,integer,date,date)'::regprocedure,
    'public.uscan_institutional_action_v1(text,uuid,integer,uuid,text,text)'::regprocedure
  ] LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO uscan_workflow',fn);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',fn);
  END LOOP;
END $permissions$;
REVOKE CREATE ON SCHEMA public FROM uscan_workflow;
NOTIFY pgrst,'reload schema';
