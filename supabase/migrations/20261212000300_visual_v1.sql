-- Estación visual, contrato de estímulos y respuestas v1.
-- Requiere 20261212000200. Ejecutar como una sola transacción.
INSERT INTO uscan.activities(station_id,code,version,spec_ref,stimulus_count)
SELECT s.id, a.code, 1, 'visual/v1/'||a.code, 3 FROM uscan.stations s
 CROSS JOIN (VALUES ('symbols'),('reading'),('contrast'),('difference')) a(code)
 WHERE s.code='visual';

-- Las respuestas visuales se restringen por revisión y número de opciones.
-- No se amplía approved_code, que también protege los hallazgos.
CREATE OR REPLACE FUNCTION uscan.check_code() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, uscan, pg_temp AS $$
DECLARE spec text;
BEGIN
 IF TG_TABLE_NAME='responses' THEN
   SELECT spec_ref INTO STRICT spec FROM activities WHERE id=NEW.activity_id;
   IF NEW.answer_code IS NOT NULL AND NOT (
     (spec IN ('visual/v1/symbols','visual/v1/difference') AND NEW.answer_code IN ('option_1','option_2','option_3','option_4')) OR
     (spec IN ('visual/v1/reading','visual/v1/contrast') AND NEW.answer_code IN ('option_1','option_2','option_3')) OR
     approved_code(spec,NEW.answer_code)
   ) THEN RAISE EXCEPTION 'unapproved_answer' USING ERRCODE='23514'; END IF;
 ELSIF NOT approved_code((SELECT definition_ref FROM indicators WHERE id=NEW.indicator_id),NEW.outcome_code)
 THEN RAISE EXCEPTION 'unapproved_outcome' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;

CREATE FUNCTION public.uscan_visual_v1(p_session uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE
 r station_runs%ROWTYPE; ar activity_runs%ROWTYPE; old_event interaction_events%ROWTYPE;
 old_answer responses%ROWTYPE; action text:=p_command->>'kind'; operation uuid;
 item smallint; resolved integer; next_no integer; adaptation text; snapshot jsonb;
BEGIN
 PERFORM own_session(p_session);
 PERFORM lock_consent((SELECT consent_id FROM screenings WHERE id=p_session),'screening');
 SELECT sr.* INTO STRICT r FROM station_runs sr JOIN stations s ON s.id=sr.station_id
   JOIN screenings sc ON sc.id=sr.screening_id
   WHERE s.code='visual' AND sc.id=p_session AND sc.state='open';
 IF p_command IS NOT NULL THEN
   operation:=(p_command->>'key')::uuid;
   IF operation IS NULL OR action IS NULL OR jsonb_typeof(p_command)<>'object'
      OR action NOT IN ('finish','start','resume','answer','pause','interrupt','help','skip','skip_item')
      OR p_command - (CASE
        WHEN action='finish' THEN ARRAY['key','kind']
        WHEN action IN ('start','resume') THEN ARRAY['key','kind','code','viewport']
        WHEN action='answer' THEN ARRAY['key','kind','code','item','answer','ms','adaptations']
        ELSE ARRAY['key','kind','code','item'] END) <> '{}'::jsonb THEN
     RAISE EXCEPTION 'invalid_operation' USING ERRCODE='23514';
   END IF;
   IF action<>'finish' AND coalesce(p_command->>'code','') NOT IN ('symbols','reading','contrast','difference') THEN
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
         WHERE x.run_id=r.id AND x.state IN ('completed','skipped') AND a.version=1 AND a.code IN ('reading','contrast','symbols','difference')
           AND a.spec_ref='visual/v1/'||a.code AND a.stimulus_count=3;
       IF resolved<>4 THEN RAISE EXCEPTION 'unfinished' USING ERRCODE='23514'; END IF;
       UPDATE station_runs SET completed_at=clock_timestamp() WHERE id=r.id;
     END IF;
   ELSE
     IF r.completed_at IS NOT NULL THEN RAISE EXCEPTION 'closed' USING ERRCODE='23514'; END IF;
     IF action='start' THEN
       INSERT INTO activity_runs(run_id,activity_id)
       SELECT r.id,a.id FROM activities a WHERE a.station_id=r.station_id AND a.version=1
        AND a.spec_ref='visual/v1/'||a.code AND a.code IN ('reading','contrast','symbols','difference') AND a.stimulus_count=3
       ON CONFLICT(run_id,activity_id) DO NOTHING;
     END IF;
     SELECT x.* INTO STRICT ar FROM activity_runs x JOIN activities a ON a.id=x.activity_id
       WHERE x.run_id=r.id AND a.code=p_command->>'code' AND a.version=1 AND a.spec_ref='visual/v1/'||a.code;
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
         IS DISTINCT FROM (ar.id,action,CASE WHEN action='skip' THEN NULL ELSE item END)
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
       IF action='answer' THEN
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
 WHERE a.code IN ('symbols','reading','contrast','difference') AND a.version=1 AND a.spec_ref='visual/v1/'||a.code AND a.stimulus_count=3;
 IF jsonb_array_length(snapshot) IS DISTINCT FROM 4 THEN RAISE EXCEPTION 'invalid_plan' USING ERRCODE='23514'; END IF;
 RETURN snapshot;
END $$;
GRANT CREATE ON SCHEMA public TO uscan_workflow;
ALTER FUNCTION public.uscan_visual_v1(uuid,jsonb) OWNER TO uscan_workflow;
REVOKE CREATE ON SCHEMA public FROM uscan_workflow;
REVOKE ALL ON FUNCTION public.uscan_visual_v1(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.uscan_visual_v1(uuid,jsonb) TO authenticated;
NOTIFY pgrst,'reload schema';
