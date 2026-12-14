-- 9.11. Ejecutar en una sola transacción. No publica servicios ni consentimientos.
SET LOCAL search_path = pg_catalog, uscan, pg_temp;
LOCK TABLE uscan.referrals IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
  IF EXISTS(SELECT FROM referrals) THEN
    RAISE EXCEPTION 'existing_referrals_require_review';
  END IF;
END $$;

ALTER TABLE support_types ADD COLUMN purpose text,
  ADD COLUMN enabled boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT published_purpose CHECK (NOT enabled OR nullif(btrim(purpose),'') IS NOT NULL);
CREATE FUNCTION uscan.preserve_support_type() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, uscan, pg_temp AS $$
BEGIN
  IF (to_jsonb(NEW)-'enabled') IS DISTINCT FROM (to_jsonb(OLD)-'enabled')
    AND (OLD.purpose IS NOT NULL OR OLD.enabled OR EXISTS (SELECT FROM referrals WHERE support_type_id=OLD.id))
  THEN RAISE EXCEPTION 'immutable_support_type' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER preserve_support_type BEFORE UPDATE ON support_types
  FOR EACH ROW EXECUTE FUNCTION uscan.preserve_support_type();

CREATE TABLE uscan.referral_events (
  referral_id uuid NOT NULL REFERENCES referrals,
  revision integer NOT NULL CHECK (revision>0),
  action text NOT NULL CHECK (action IN ('create','cancel','assign','release','review','start','finish')),
  from_state text CHECK (from_state IN ('pending','in_review','in_support')),
  to_state text NOT NULL CHECK (to_state IN ('pending','in_review','in_support','completed','cancelled')),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor_id uuid REFERENCES auth.users,
  actor_role text NOT NULL CHECK (actor_role IN ('student','advisor','coordinator','system')),
  assigned_advisor_id uuid REFERENCES auth.users,
  operation_id uuid, request_hash text,
  PRIMARY KEY(referral_id,revision), UNIQUE(actor_id,operation_id),
  CHECK ((revision=1)=(action='create') AND (from_state IS NULL)=(action='create')),
  CHECK ((action='assign')=(assigned_advisor_id IS NOT NULL)),
  CHECK ((action='release' AND actor_role='system' AND actor_id IS NULL AND operation_id IS NULL AND request_hash IS NULL)
    OR (action<>'release' AND actor_role<>'system' AND actor_id IS NOT NULL AND operation_id IS NOT NULL
       AND request_hash IS NOT NULL AND request_hash ~ '^[a-f0-9]{64}$')),
  CHECK (CASE action
    WHEN 'create' THEN actor_role='student' AND to_state='pending'
    WHEN 'cancel' THEN actor_role='student' AND to_state='cancelled'
    WHEN 'review' THEN actor_role='advisor' AND from_state='pending' AND to_state='in_review'
    WHEN 'start' THEN actor_role='advisor' AND from_state='in_review' AND to_state='in_support'
    WHEN 'finish' THEN actor_role='advisor' AND from_state='in_support' AND to_state='completed'
    WHEN 'assign' THEN actor_role='coordinator' AND from_state=to_state
    WHEN 'release' THEN from_state=to_state ELSE false END)
);
ALTER TABLE referral_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON referral_events FROM PUBLIC,anon,authenticated,service_role,uscan_workflow;
GRANT SELECT,INSERT ON referral_events TO uscan_workflow;
CREATE POLICY read_events ON referral_events FOR SELECT TO uscan_workflow USING (true);
CREATE POLICY append_events ON referral_events FOR INSERT TO uscan_workflow WITH CHECK (true);
CREATE TRIGGER immutable_event BEFORE UPDATE OR DELETE ON referral_events
  FOR EACH ROW EXECUTE FUNCTION uscan.protect_revision();

CREATE FUNCTION uscan.validate_referral_event() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE prev referral_events; r referrals;
BEGIN
  SELECT * INTO STRICT r FROM referrals WHERE id=NEW.referral_id FOR UPDATE;
  SELECT * INTO prev FROM referral_events WHERE referral_id=r.id ORDER BY revision DESC LIMIT 1;
  IF NEW.revision<>coalesce(prev.revision,0)+1 OR NEW.from_state IS DISTINCT FROM prev.to_state
    OR (NEW.to_state IN ('completed','cancelled'))<>(r.closed_at IS NOT NULL)
    OR (NEW.action='assign' AND NEW.assigned_advisor_id IS DISTINCT FROM r.advisor_id)
    OR (NEW.action='release' AND r.advisor_id IS NOT NULL)
    OR (NEW.actor_role='advisor' AND r.advisor_id IS DISTINCT FROM NEW.actor_id)
  THEN RAISE EXCEPTION 'invalid_event' USING ERRCODE='23514'; END IF;
  NEW.occurred_at:=CASE WHEN NEW.action='create' THEN r.opened_at ELSE coalesce(r.closed_at,clock_timestamp()) END;
  RETURN NEW;
END $$;
CREATE TRIGGER validate_event BEFORE INSERT ON referral_events
  FOR EACH ROW EXECUTE FUNCTION uscan.validate_referral_event();

-- La retirada de rol ya libera casos abiertos mediante remove_assignment.
CREATE FUNCTION uscan.record_release() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE prev referral_events;
BEGIN
  SELECT * INTO STRICT prev FROM referral_events WHERE referral_id=NEW.id ORDER BY revision DESC LIMIT 1;
  INSERT INTO referral_events(referral_id,revision,action,from_state,to_state,actor_role)
    VALUES(NEW.id,prev.revision+1,'release',prev.to_state,prev.to_state,'system');
  RETURN NEW;
END $$;
CREATE TRIGGER record_release AFTER UPDATE OF advisor_id ON referrals FOR EACH ROW
  WHEN (OLD.advisor_id IS NOT NULL AND NEW.advisor_id IS NULL AND NEW.closed_at IS NULL)
  EXECUTE FUNCTION uscan.record_release();
REVOKE ALL ON FUNCTION uscan.record_release(),uscan.preserve_support_type(),uscan.validate_referral_event()
  FROM PUBLIC,anon,authenticated,service_role;

-- El acceso amplio antiguo permitiría saltarse la proyección y el historial.
REVOKE ALL ON FUNCTION public.uscan_refer(uuid,uuid,uuid),public.uscan_assign(uuid,uuid),
 public.uscan_close_case(uuid),public.uscan_referrals(),public.uscan_supports()
 FROM PUBLIC,anon,authenticated,service_role;
REVOKE SELECT ON referrals,support_types FROM authenticated;
ALTER POLICY catalog ON support_types USING (enabled AND (SELECT auth.uid()) IS NOT NULL);
-- Permiso de columna necesario para FOR SHARE. No hay RPC para publicar opciones.
GRANT UPDATE(enabled) ON support_types TO uscan_workflow;

CREATE FUNCTION public.uscan_support_types_v1() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'purpose',purpose) ORDER BY name,id),'[]')
  FROM support_types WHERE enabled AND request_user_id() IS NOT NULL
$$;

CREATE FUNCTION public.uscan_support_read_v1(p_scope text,p_offset integer DEFAULT 0,p_case uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE student uuid; items jsonb; limited boolean;
BEGIN
  SELECT id INTO student FROM students WHERE user_id=request_user_id();
  IF student IS NULL THEN RAISE EXCEPTION 'student_required' USING ERRCODE='42501'; END IF;
  IF p_scope IS NULL OR p_scope NOT IN ('open','history','detail') OR p_offset IS NULL OR p_offset<0
    OR (p_scope='detail')<>(p_case IS NOT NULL) OR (p_case IS NOT NULL AND p_offset<>0)
  THEN RAISE EXCEPTION 'invalid_query' USING ERRCODE='22023'; END IF;
  SELECT EXISTS(SELECT FROM referrals r JOIN consents c ON c.id=r.consent_id
    WHERE c.student_id=student AND NOT active_consent(c.id,'support')
    AND (r.closed_at IS NOT NULL)=(p_scope='history')) INTO limited;
  SELECT coalesce(jsonb_agg(x.item ORDER BY x.sort_at DESC,x.id DESC),'[]') INTO items FROM (
    SELECT r.id,coalesce(r.closed_at,r.opened_at) sort_at,
      jsonb_build_object('id',r.id,'name',t.name,'state',e.to_state,'revision',e.revision,
        'openedAt',r.opened_at,'closedAt',r.closed_at,'updatedAt',h.last_visible,
        'needsAssignment',r.closed_at IS NULL AND r.advisor_id IS NULL AND e.action='release',
        'events',CASE WHEN p_case IS NOT NULL THEN h.timeline ELSE '[]'::jsonb END) item
    FROM referrals r JOIN consents c ON c.id=r.consent_id JOIN support_types t ON t.id=r.support_type_id
    CROSS JOIN LATERAL (SELECT * FROM referral_events WHERE referral_id=r.id ORDER BY revision DESC LIMIT 1) e
    CROSS JOIN LATERAL (SELECT max(occurred_at) last_visible,
      jsonb_agg(jsonb_build_object('state',to_state,'at',occurred_at) ORDER BY revision) timeline
      FROM referral_events WHERE referral_id=r.id AND from_state IS DISTINCT FROM to_state) h
    WHERE c.student_id=student AND active_consent(c.id,'support')
     AND (CASE WHEN p_scope='detail' THEN r.id=p_case ELSE (r.closed_at IS NOT NULL)=(p_scope='history') END)
    ORDER BY sort_at DESC,r.id DESC LIMIT 11 OFFSET p_offset
  ) x;
  IF p_scope='detail' THEN
    IF jsonb_array_length(items)=0 THEN RAISE EXCEPTION 'case_unavailable' USING ERRCODE='P0002'; END IF;
    RETURN items->0;
  END IF;
  RETURN jsonb_build_object('items',items-10,'limited',limited,
    'next',CASE WHEN jsonb_array_length(items)>10 THEN p_offset+10 END);
END $$;

CREATE FUNCTION public.uscan_support_action_v1(
  p_action text,p_operation uuid,p_case uuid DEFAULT NULL,p_revision integer DEFAULT NULL,
  p_support uuid DEFAULT NULL,p_consent uuid DEFAULT NULL,p_advisor uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE
  actor uuid:=request_user_id(); who text; owner_id uuid; consent uuid; r referrals;
  prev referral_events; prior referral_events; target text; fingerprint text;
BEGIN
  IF actor IS NULL OR p_operation IS NULL OR p_action IS NULL
    OR p_action NOT IN ('create','cancel','assign','review','start','finish')
    OR (p_action='assign')<>(p_advisor IS NOT NULL)
    OR (p_action='create' AND (p_support IS NULL OR p_consent IS NULL OR p_case IS NOT NULL OR p_revision IS NOT NULL))
    OR (p_action<>'create' AND (p_case IS NULL OR p_revision IS NULL OR p_revision<1 OR p_support IS NOT NULL OR p_consent IS NOT NULL))
  THEN RAISE EXCEPTION 'invalid_action' USING ERRCODE='22023'; END IF;
  who:=CASE WHEN p_action IN ('create','cancel') THEN 'student' WHEN p_action='assign' THEN 'coordinator' ELSE 'advisor' END;
  IF who<>'student' THEN
    PERFORM 1 FROM staff_roles WHERE user_id=actor AND role=who FOR KEY SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'role_required' USING ERRCODE='42501'; END IF;
  END IF;
  IF p_action='create' THEN consent:=p_consent;
  ELSE SELECT consent_id INTO consent FROM referrals WHERE id=p_case; END IF;
  SELECT s.user_id INTO owner_id FROM consents c JOIN students s ON s.id=c.student_id
    WHERE c.id=consent AND (s.user_id=actor)=(who='student') FOR UPDATE OF s;
  IF NOT FOUND OR p_advisor=owner_id THEN RAISE EXCEPTION 'case_unavailable' USING ERRCODE='P0002'; END IF;
  PERFORM lock_consent(consent,'support');
  IF p_case IS NOT NULL THEN
    SELECT * INTO STRICT r FROM referrals WHERE id=p_case FOR UPDATE;
    IF who='advisor' AND r.advisor_id IS DISTINCT FROM actor THEN
      RAISE EXCEPTION 'case_unavailable' USING ERRCODE='P0002';
    END IF;
  END IF;
  fingerprint:=encode(sha256(convert_to(jsonb_build_array(p_action,p_case,p_revision,p_support,p_consent,p_advisor)::text,'UTF8')),'hex');
  -- También serializa una clave reutilizada por el mismo actor en dos casos.
  PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||p_operation::text,0));
  SELECT * INTO prior FROM referral_events WHERE actor_id=actor AND operation_id=p_operation;
  IF FOUND THEN
    IF prior.request_hash<>fingerprint THEN RAISE EXCEPTION 'idempotency_conflict' USING ERRCODE='23505'; END IF;
    RETURN jsonb_build_object('id',prior.referral_id,'replayed',true);
  END IF;
  IF p_action='create' THEN
    PERFORM 1 FROM support_types WHERE id=p_support AND enabled FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'type_unavailable' USING ERRCODE='23514'; END IF;
    INSERT INTO referrals(consent_id,support_type_id) VALUES(consent,p_support) RETURNING * INTO r;
    target:='pending';
  ELSE
    SELECT * INTO STRICT prev FROM referral_events WHERE referral_id=p_case ORDER BY revision DESC LIMIT 1;
    IF r.closed_at IS NOT NULL OR prev.revision<>p_revision THEN
      RAISE EXCEPTION 'case_changed' USING ERRCODE='23514';
    END IF;
    target:=CASE p_action WHEN 'cancel' THEN 'cancelled' WHEN 'finish' THEN 'completed'
      WHEN 'review' THEN 'in_review' WHEN 'start' THEN 'in_support' ELSE prev.to_state END;
    IF p_action='assign' THEN
      UPDATE referrals SET advisor_id=p_advisor WHERE id=p_case;
    ELSIF p_action IN ('cancel','finish') THEN
      UPDATE referrals SET closed_at=clock_timestamp() WHERE id=p_case;
    END IF;
  END IF;
  -- La restricción de eventos valida también el estado de origen. Cualquier error revierte el caso.
  INSERT INTO referral_events(referral_id,revision,action,from_state,to_state,actor_id,actor_role,
    assigned_advisor_id,operation_id,request_hash)
    VALUES(r.id,coalesce(prev.revision,0)+1,p_action,prev.to_state,target,actor,who,p_advisor,p_operation,fingerprint);
  IF NOT active_consent(consent,'support') OR EXISTS (
    SELECT FROM consent_versions WHERE purpose='support'
      AND effective_at>statement_timestamp() AND effective_at<=clock_timestamp()
  ) THEN RAISE EXCEPTION 'consent_changed' USING ERRCODE='23514'; END IF;
  RETURN jsonb_build_object('id',r.id,'replayed',false);
END $$;

-- La cola y el contacto originales siguen exigiendo rol, asignación y vigencia.
-- Impedir que coordinación acceda al caso propio desde la cola institucional.
CREATE OR REPLACE FUNCTION public.uscan_case_queue()
RETURNS TABLE(case_id uuid,support_type_id uuid,advisor_id uuid,opened_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
  SELECT r.id,r.support_type_id,r.advisor_id,r.opened_at FROM referrals r
    JOIN consents c ON c.id=r.consent_id JOIN students s ON s.id=c.student_id
    WHERE r.closed_at IS NULL AND active_consent(c.id,'support') AND s.user_id<>request_user_id()
    AND EXISTS(SELECT FROM staff_roles st WHERE st.user_id=request_user_id()
      AND (st.role='coordinator' OR (st.role='advisor' AND r.advisor_id=st.user_id)))
$$;

GRANT CREATE ON SCHEMA public TO uscan_workflow;
DO $permissions$
DECLARE fn regprocedure;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.uscan_support_types_v1()'::regprocedure,
    'public.uscan_support_read_v1(text,integer,uuid)'::regprocedure,
    'public.uscan_support_action_v1(text,uuid,uuid,integer,uuid,uuid,uuid)'::regprocedure
  ] LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO uscan_workflow',fn);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',fn);
  END LOOP;
END $permissions$;
REVOKE CREATE ON SCHEMA public FROM uscan_workflow;
