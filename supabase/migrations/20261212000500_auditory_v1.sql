-- Estación auditiva v1 y motor compartido. Requiere 20261212000400.
-- Aplicar como una transacción. Ninguna cuenta o autorización de ejemplo.
INSERT INTO uscan.activities(station_id,code,version,spec_ref,stimulus_count)
SELECT s.id, a.code, 1, 'auditory/v1/'||a.code, 3 FROM uscan.stations s
 CROSS JOIN (VALUES ('everyday'),('pairs'),('messages'),('sequence')) a(code)
 WHERE s.code='auditory';

-- Mismo contrato de eventos, ampliado con escuchas completas por estímulo.
ALTER TABLE uscan.interaction_events
 DROP CONSTRAINT interaction_events_check,
 ADD CONSTRAINT interaction_events_check CHECK (CASE
    WHEN kind IN ('adaptation_on','adaptation_off') THEN
      stimulus_no IS NOT NULL AND detail IS NOT NULL AND detail IN
        ('text_enlargement','contrast','description','assisted_reading','linear','alternative_input')
    WHEN kind='viewport' THEN detail IS NOT NULL AND detail IN ('compact','medium','wide')
    WHEN kind IN ('skip_item','listen','replay') THEN stimulus_no IS NOT NULL AND detail IS NULL
    WHEN kind IN ('help','pause','interrupt','resume') THEN detail IS NULL
    ELSE kind IN ('start','complete','skip') AND stimulus_no IS NULL AND detail IS NULL
  END);

CREATE OR REPLACE FUNCTION uscan.apply_interaction() RETURNS trigger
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
    WHEN ar.state='active' AND NEW.kind IN ('listen','replay') AND EXISTS (
      SELECT FROM activities WHERE id=ar.activity_id AND spec_ref='auditory/v1/'||code
    ) THEN RETURN NULL;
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

CREATE OR REPLACE FUNCTION uscan.check_code() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE spec text;
BEGIN
 IF TG_TABLE_NAME='responses' THEN
   SELECT spec_ref INTO STRICT spec FROM activities WHERE id=NEW.activity_id;
   IF NEW.answer_code IS NOT NULL AND NOT (
     (spec IN ('visual/v1/symbols','visual/v1/difference') AND NEW.answer_code IN ('option_1','option_2','option_3','option_4')) OR
     (spec IN ('visual/v1/reading','visual/v1/contrast') AND NEW.answer_code IN ('option_1','option_2','option_3')) OR
     (spec='auditory/v1/pairs' AND NEW.answer_code IN ('option_1','option_2')) OR
     (spec IN ('auditory/v1/everyday','auditory/v1/messages','auditory/v1/sequence') AND NEW.answer_code IN ('option_1','option_2','option_3')) OR
     approved_code(spec,NEW.answer_code)
   ) THEN RAISE EXCEPTION 'unapproved_answer' USING ERRCODE='23514'; END IF;
 ELSIF NOT approved_code((SELECT definition_ref FROM indicators WHERE id=NEW.indicator_id),NEW.outcome_code)
 THEN RAISE EXCEPTION 'unapproved_outcome' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;


-- Motor interno común. La RPC pública fija la estación, nunca el cliente.
CREATE FUNCTION uscan.station_plan_v1(p_station text, p_session uuid, p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE
 codes text[]; prefix text:=p_station||'/v1/';
 r station_runs%ROWTYPE; ar activity_runs%ROWTYPE; old_event interaction_events%ROWTYPE;
 old_answer responses%ROWTYPE; action text:=p_command->>'kind'; operation uuid;
 item smallint; resolved integer; next_no integer; adaptation text; snapshot jsonb;
BEGIN
 IF p_station='visual' THEN codes:=ARRAY['symbols','reading','contrast','difference'];
 ELSIF p_station='auditory' THEN codes:=ARRAY['everyday','pairs','messages','sequence'];
 ELSE RAISE EXCEPTION 'invalid_station' USING ERRCODE='23514'; END IF;
 PERFORM own_session(p_session);
 PERFORM lock_consent((SELECT consent_id FROM screenings WHERE id=p_session),'screening');
 SELECT sr.* INTO STRICT r FROM station_runs sr JOIN stations s ON s.id=sr.station_id
   JOIN screenings sc ON sc.id=sr.screening_id
   WHERE s.code=p_station AND sc.id=p_session AND sc.state='open';
 IF p_command IS NOT NULL THEN
   operation:=(p_command->>'key')::uuid;
   IF operation IS NULL OR action IS NULL OR jsonb_typeof(p_command)<>'object'
      OR (action='listen' AND p_station<>'auditory')
      OR action NOT IN ('listen','finish','start','resume','answer','pause','interrupt','help','skip','skip_item')
      OR p_command - (CASE
        WHEN action='finish' THEN ARRAY['key','kind']
        WHEN action IN ('start','resume') THEN ARRAY['key','kind','code','viewport']
        WHEN action='answer' THEN ARRAY['key','kind','code','item','answer','ms','adaptations']
        ELSE ARRAY['key','kind','code','item'] END) <> '{}'::jsonb THEN
     RAISE EXCEPTION 'invalid_operation' USING ERRCODE='23514';
   END IF;
   IF action<>'finish' AND coalesce(p_command->>'code','') <>ALL(codes) THEN
     RAISE EXCEPTION 'invalid_activity' USING ERRCODE='23514';
   END IF;
   IF action IN ('start','resume') AND coalesce(p_command->>'viewport','') NOT IN ('compact','medium','wide') THEN
     RAISE EXCEPTION 'invalid_viewport' USING ERRCODE='23514';
   END IF;
   IF action NOT IN ('start','resume','finish') AND
      (jsonb_typeof(p_command->'item') IS DISTINCT FROM 'number' OR p_command->>'item' NOT IN ('1','2','3')) THEN
     RAISE EXCEPTION 'invalid_item' USING ERRCODE='23514';
   END IF;
   IF action='answer' THEN
     IF jsonb_typeof(p_command->'ms') IS DISTINCT FROM 'number' OR
       (p_command->>'ms') !~ '^[0-9]{1,10}$' OR (p_command->>'ms')::numeric > 2147483647 OR
       p_command->>'answer' IS NULL OR jsonb_typeof(p_command->'adaptations') IS DISTINCT FROM 'array' THEN
       RAISE EXCEPTION 'missing_answer' USING ERRCODE='23514';
     END IF;
     IF jsonb_array_length(p_command->'adaptations')>3 OR
       (SELECT count(DISTINCT v) FROM jsonb_array_elements_text(p_command->'adaptations') x(v)
         WHERE v IN ('text_enlargement','contrast','linear'))<>jsonb_array_length(p_command->'adaptations') THEN
       RAISE EXCEPTION 'invalid_adaptations' USING ERRCODE='23514';
     END IF;
   END IF;
   IF action='finish' THEN
     IF r.completed_at IS NULL THEN
       SELECT count(*) INTO resolved FROM activity_runs x JOIN activities a ON a.id=x.activity_id
         WHERE x.run_id=r.id AND x.state IN ('completed','skipped') AND a.version=1 AND a.code=ANY(codes)
           AND a.spec_ref=prefix||a.code AND a.stimulus_count=3;
       IF resolved<>4 THEN RAISE EXCEPTION 'unfinished' USING ERRCODE='23514'; END IF;
       UPDATE station_runs SET completed_at=clock_timestamp() WHERE id=r.id;
     END IF;
   ELSE
     IF r.completed_at IS NOT NULL THEN RAISE EXCEPTION 'closed' USING ERRCODE='23514'; END IF;
     IF action='start' THEN
       INSERT INTO activity_runs(run_id,activity_id)
       SELECT r.id,a.id FROM activities a WHERE a.station_id=r.station_id AND a.version=1
        AND a.spec_ref=prefix||a.code AND a.code=ANY(codes) AND a.stimulus_count=3
       ON CONFLICT(run_id,activity_id) DO NOTHING;
     END IF;
     SELECT x.* INTO STRICT ar FROM activity_runs x JOIN activities a ON a.id=x.activity_id
       WHERE x.run_id=r.id AND a.code=p_command->>'code' AND a.version=1 AND a.spec_ref=prefix||a.code;
     item:=(p_command->>'item')::smallint;
     SELECT * INTO old_event FROM interaction_events WHERE id=operation;
     SELECT * INTO old_answer FROM responses WHERE id=operation;
     IF old_event.id IS NOT NULL OR old_answer.id IS NOT NULL THEN
       IF action='answer' THEN
         IF (old_answer.run_id,old_answer.activity_id,old_answer.stimulus_no,old_answer.answer_code,old_answer.duration_ms)
          IS DISTINCT FROM (r.id,ar.activity_id,item,p_command->>'answer',(p_command->>'ms')::integer)
          OR (SELECT array_agg(detail ORDER BY detail) FROM interaction_events
              WHERE activity_run_id=ar.id AND stimulus_no=item AND kind='adaptation_on' AND event_no<=old_answer.last_event_no)
             IS DISTINCT FROM (SELECT array_agg(v ORDER BY v) FROM jsonb_array_elements_text(p_command->'adaptations') x(v))
          THEN RAISE EXCEPTION 'conflict' USING ERRCODE='23505'; END IF;
       ELSIF (old_event.activity_run_id,old_event.kind,old_event.stimulus_no)
         IS DISTINCT FROM (ar.id,CASE WHEN action='listen' AND old_event.kind='replay' THEN 'replay' ELSE action END,CASE WHEN action='skip' THEN NULL ELSE item END)
         OR (action IN ('start','resume') AND NOT EXISTS (
           SELECT 1 FROM interaction_events WHERE activity_run_id=ar.id AND event_no=old_event.event_no+1
             AND kind='viewport' AND detail=p_command->>'viewport'))
         OR (action='skip' AND item<>1+
           (SELECT count(*) FROM responses WHERE run_id=r.id AND activity_id=ar.activity_id)+
           (SELECT count(*) FROM interaction_events WHERE activity_run_id=ar.id AND kind='skip_item'))
         THEN RAISE EXCEPTION 'conflict' USING ERRCODE='23505'; END IF;
     ELSIF action IN ('start','resume') THEN
       IF item IS NOT NULL THEN RAISE EXCEPTION 'unexpected_item' USING ERRCODE='23514'; END IF;
       INSERT INTO interaction_events(id,activity_run_id,kind) VALUES(operation,ar.id,action);
       INSERT INTO interaction_events(id,activity_run_id,kind,detail)
         VALUES(gen_random_uuid(),ar.id,'viewport',p_command->>'viewport');
     ELSE
       SELECT count(*) INTO resolved FROM (
         SELECT stimulus_no FROM responses WHERE run_id=r.id AND activity_id=ar.activity_id AND answer_code IS NOT NULL
         UNION SELECT stimulus_no FROM interaction_events WHERE activity_run_id=ar.id AND kind='skip_item'
       ) seen;
       IF item IS DISTINCT FROM resolved+1 OR ar.state<>'active' THEN
         RAISE EXCEPTION 'stale_item' USING ERRCODE='23514';
       END IF;
       IF action='listen' THEN
         INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no)
          VALUES(operation,ar.id,CASE WHEN EXISTS (
           SELECT FROM interaction_events WHERE activity_run_id=ar.id AND stimulus_no=item AND kind='listen'
          ) THEN 'replay' ELSE 'listen' END,item);
       ELSIF action='answer' THEN
         IF p_station='auditory' AND NOT EXISTS (
           SELECT FROM interaction_events WHERE activity_run_id=ar.id AND stimulus_no=item AND kind='listen'
         ) THEN RAISE EXCEPTION 'listen_first' USING ERRCODE='23514'; END IF;
         FOR adaptation IN SELECT DISTINCT jsonb_array_elements_text(p_command->'adaptations') LOOP
           INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no,detail)
             VALUES(gen_random_uuid(),ar.id,'adaptation_on',item,adaptation);
         END LOOP;
         SELECT coalesce(max(sequence_no),0)+1 INTO next_no FROM responses WHERE run_id=r.id;
         INSERT INTO responses(id,run_id,activity_id,sequence_no,answer_code,duration_ms,stimulus_no)
           VALUES(operation,r.id,ar.activity_id,next_no,p_command->>'answer',(p_command->>'ms')::integer,item);
       ELSIF action IN ('pause','interrupt','help','skip','skip_item') THEN
         INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no)
           VALUES(operation,ar.id,action,CASE WHEN action='skip' THEN NULL ELSE item END);
       ELSE RAISE EXCEPTION 'invalid_action' USING ERRCODE='23514'; END IF;
       IF item=3 AND action IN ('answer','skip_item') THEN
         INSERT INTO interaction_events(id,activity_run_id,kind) VALUES(gen_random_uuid(),ar.id,'complete');
       END IF;
     END IF;
   END IF;
 END IF;

 SELECT jsonb_agg(jsonb_build_object(
   'code',a.code,'total',a.stimulus_count,'state',coalesce(x.state,'pending'),
   'answered',ans.n,'done',CASE WHEN x.state='skipped' THEN a.stimulus_count ELSE ans.n+
     (SELECT count(*) FROM interaction_events e WHERE e.activity_run_id=x.id AND e.kind='skip_item') END,
   'closed',sr.completed_at IS NOT NULL) ORDER BY a.code) INTO snapshot
 FROM activities a JOIN station_runs sr ON sr.id=r.id AND sr.station_id=a.station_id
 LEFT JOIN activity_runs x ON x.run_id=sr.id AND x.activity_id=a.id
 CROSS JOIN LATERAL (SELECT count(DISTINCT stimulus_no) n FROM responses
   WHERE run_id=sr.id AND activity_id=a.id AND answer_code IS NOT NULL) ans
 WHERE a.code=ANY(codes) AND a.version=1 AND a.spec_ref=prefix||a.code AND a.stimulus_count=3;
 IF jsonb_array_length(snapshot) IS DISTINCT FROM 4 THEN RAISE EXCEPTION 'invalid_plan' USING ERRCODE='23514'; END IF;
 RETURN snapshot;
END $$;

REVOKE ALL ON FUNCTION uscan.station_plan_v1(text,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION uscan.station_plan_v1(text,uuid,jsonb) TO uscan_workflow;

-- Se conserva la firma, el propietario y la ACL del punto de entrada visual.
CREATE OR REPLACE FUNCTION public.uscan_visual_v1(p_session uuid,p_command jsonb) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
 SELECT uscan.station_plan_v1('visual',p_session,p_command)
$$;
CREATE FUNCTION public.uscan_auditory_v1(p_session uuid,p_command jsonb) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
 SELECT uscan.station_plan_v1('auditory',p_session,p_command)
$$;
GRANT CREATE ON SCHEMA public TO uscan_workflow;
ALTER FUNCTION public.uscan_auditory_v1(uuid,jsonb) OWNER TO uscan_workflow;
REVOKE CREATE ON SCHEMA public FROM uscan_workflow;
REVOKE ALL ON FUNCTION public.uscan_auditory_v1(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.uscan_auditory_v1(uuid,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
