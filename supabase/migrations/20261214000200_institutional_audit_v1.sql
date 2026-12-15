-- 9.12 M1. Desplegar junto con M2 en una única transacción, previa autorización.
SET LOCAL search_path = pg_catalog, uscan, pg_temp;
CREATE TABLE uscan.institutional_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  actor_role text NOT NULL CHECK (actor_role IN ('advisor','coordinator')),
  operation text NOT NULL,
  purpose text NOT NULL,
  referral_id uuid REFERENCES uscan.referrals(id),
  event_revision integer CHECK (event_revision > 0),
  request_id uuid NOT NULL DEFAULT gen_random_uuid(),
  FOREIGN KEY (referral_id,event_revision) REFERENCES uscan.referral_events(referral_id,revision),
  CHECK (CASE actor_role
    WHEN 'coordinator' THEN purpose='distribution'
      AND operation IN ('summary','queue','detail','advisors','assign')
    WHEN 'advisor' THEN purpose='support'
      AND operation IN ('queue','students','detail','student','review','start','follow_up','finish')
    ELSE false END),
  CHECK ((referral_id IS NULL)=(operation IN ('summary','queue','students'))),
  CHECK ((event_revision IS NOT NULL)=(operation IN ('assign','review','start','follow_up','finish')))
);
CREATE INDEX ON uscan.institutional_audit(actor_id,occurred_at DESC);
CREATE INDEX ON uscan.institutional_audit(referral_id,occurred_at DESC) WHERE referral_id IS NOT NULL;
CREATE UNIQUE INDEX institutional_one_write ON uscan.institutional_audit(referral_id,event_revision)
 WHERE event_revision IS NOT NULL;
ALTER TABLE uscan.institutional_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE uscan.institutional_audit FORCE ROW LEVEL SECURITY;
REVOKE ALL ON uscan.institutional_audit FROM PUBLIC,anon,authenticated,service_role,uscan_workflow;
GRANT INSERT(actor_id,actor_role,operation,purpose,referral_id,event_revision,request_id)
 ON uscan.institutional_audit TO uscan_workflow;
CREATE POLICY audit_append ON uscan.institutional_audit FOR INSERT TO uscan_workflow
 WITH CHECK (actor_id=uscan.request_user_id()
   AND EXISTS (SELECT FROM uscan.staff_roles sr
     WHERE sr.user_id=actor_id AND sr.role=actor_role)
   AND (referral_id IS NULL OR EXISTS (
     SELECT FROM uscan.referrals r JOIN uscan.consents c ON c.id=r.consent_id
     JOIN uscan.students s ON s.id=c.student_id
     WHERE r.id=institutional_audit.referral_id AND s.user_id<>actor_id
       AND uscan.active_consent(c.id,'support')
       AND (actor_role='coordinator' OR r.advisor_id=actor_id)
       AND (r.closed_at IS NULL OR operation='finish'))));
CREATE TRIGGER immutable_audit BEFORE UPDATE OR DELETE ON uscan.institutional_audit
 FOR EACH ROW EXECUTE FUNCTION uscan.protect_revision();

-- El mismo registro cubre la RPC de 9.11 y los nuevos comandos. Un reintento
-- idempotente no genera evento ni una segunda auditoría de modificación.
CREATE FUNCTION uscan.audit_referral_change_v1() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,uscan,pg_temp AS $$
BEGIN
  INSERT INTO institutional_audit(actor_id,actor_role,operation,purpose,referral_id,event_revision,request_id)
    VALUES (NEW.actor_id,NEW.actor_role,NEW.action,
      CASE NEW.actor_role WHEN 'advisor' THEN 'support' ELSE 'distribution' END,
      NEW.referral_id,NEW.revision,NEW.operation_id);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION uscan.audit_referral_change_v1() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER audit_referral_change AFTER INSERT ON uscan.referral_events
 FOR EACH ROW WHEN (NEW.actor_role IN ('advisor','coordinator'))
 EXECUTE FUNCTION uscan.audit_referral_change_v1();

-- Estas lecturas anteriores no auditan y la de contacto expone un UUID de Auth.
REVOKE EXECUTE ON FUNCTION public.uscan_case_queue(),public.uscan_case_contact(uuid)
 FROM PUBLIC,anon,authenticated,service_role;
