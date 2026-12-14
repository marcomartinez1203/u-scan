-- Subfase 9.9. Propuesta sin desplegar. Aplicar en una única transacción tras 20261212000700.
-- Catálogo experimental 0.1. No se asignan credenciales ni membresías al backend.
-- Solo habilitar el rol en un proceso privado de validación con JWT verificado.
CREATE ROLE uscan_indicator_backend NOLOGIN NOINHERIT NOBYPASSRLS;
GRANT USAGE ON SCHEMA uscan TO uscan_indicator_backend;

-- Cada referencia vincula una revisión inmutable con su banco y el manifiesto de claves.
-- Esta revisión tiene comparisonAuthorized=false en las cuatro estaciones.
DO $catalog$
DECLARE inserted integer;
BEGIN
  INSERT INTO uscan.indicators(station_id, code, version, definition_ref)
  SELECT a.station_id, d.code, 1,
    'descriptive/0.1/' || a.spec_ref || '/ab481e8ab08a4000d41fc1a0969ea098f18c63f5460c994f5ab69c970e9cc954'
  FROM (VALUES
    ('V01', 'visual/v1/symbols'),
    ('V02', 'visual/v1/reading'),
    ('V03', 'visual/v1/contrast'),
    ('V04', 'visual/v1/difference'),
    ('A01', 'auditory/v1/everyday'),
    ('A02', 'auditory/v1/pairs'),
    ('A03', 'auditory/v1/messages'),
    ('A04', 'auditory/v1/sequence'),
    ('C01', 'cognitive/v1/instructions'),
    ('C02', 'cognitive/v1/memory'),
    ('C03', 'cognitive/v1/target'),
    ('C04', 'cognitive/v1/steps'),
    ('T01', 'technological/v1/navigation'),
    ('T02', 'technological/v1/request'),
    ('T03', 'technological/v1/submission'),
    ('T04', 'technological/v1/settings')
  ) AS d(code, spec)
  JOIN uscan.activities a ON a.spec_ref=d.spec AND a.version=1
    AND a.code=split_part(d.spec,'/',3) AND a.stimulus_count=3
  JOIN uscan.stations s ON s.id=a.station_id AND s.code=split_part(d.spec,'/',1);
  GET DIAGNOSTICS inserted = ROW_COUNT;
  IF inserted<>16 THEN RAISE EXCEPTION 'indicator_catalog_mismatch' USING ERRCODE='23514'; END IF;
END $catalog$;

-- Contrato cerrado. La posición del objeto en el array es stimulus_no (1..3).
-- El detalle completo sigue en los eventos originales. No se admiten respuestas libres.
CREATE FUNCTION uscan.valid_indicator_items_v1(items jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $$
DECLARE item jsonb; metric text; flag text;
BEGIN
  IF jsonb_typeof(items)<>'array' THEN RETURN false; END IF;
  IF jsonb_array_length(items)<>3 THEN RETURN false; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
    IF jsonb_typeof(item)<>'object' THEN RETURN false; END IF;
    IF NOT (item ?& ARRAY['coverage','reason','comparison'])
      OR item - ARRAY['coverage','reason','comparison','activeMs','exposureMs','edits',
        'replays','steps','restarts','helpCount','interruptions','adaptations'] <> '{}'::jsonb
      OR item->'comparison' IS DISTINCT FROM '"unavailable"'::jsonb
      OR coalesce(item->>'coverage','') NOT IN
        ('answered','skipped_item','skipped_activity','missing','interrupted','inconsistent')
      OR coalesce(item->>'reason','') NOT IN
        ('observed','omitted','incomplete','conflict','missing_time','missing_context')
      OR NOT (CASE item->>'coverage'
        WHEN 'answered' THEN item->>'reason' IN ('observed','missing_time','missing_context')
        WHEN 'inconsistent' THEN item->>'reason'='conflict'
        WHEN 'skipped_item' THEN item->>'reason'='omitted'
        WHEN 'skipped_activity' THEN item->>'reason'='omitted'
        ELSE item->>'reason'='incomplete' END)
      OR (item ? 'activeMs' AND (item->>'coverage'<>'answered' OR item->>'reason'='missing_time'))
    THEN RETURN false; END IF;
    FOREACH metric IN ARRAY ARRAY['activeMs','exposureMs','edits','replays','steps',
                                  'restarts','helpCount','interruptions'] LOOP
      IF item ? metric THEN
        IF jsonb_typeof(item->metric)<>'number' OR item->>metric !~ '^[0-9]{1,10}$'
          THEN RETURN false; END IF;
        IF (item->>metric)::bigint>2147483647 THEN RETURN false; END IF;
      END IF;
    END LOOP;
    IF item ? 'adaptations' THEN
      IF jsonb_typeof(item->'adaptations')<>'array' THEN RETURN false; END IF;
      IF jsonb_array_length(item->'adaptations')>3 THEN RETURN false; END IF;
      FOR flag IN SELECT value FROM jsonb_array_elements_text(item->'adaptations') LOOP
        IF flag IS NULL OR flag NOT IN ('linear','contrast','text_enlargement') THEN RETURN false; END IF;
      END LOOP;
      IF (SELECT count(DISTINCT value) FROM jsonb_array_elements_text(item->'adaptations'))
           <> jsonb_array_length(item->'adaptations') THEN RETURN false; END IF;
    END IF;
  END LOOP;
  RETURN true;
END $$;

CREATE TABLE uscan.indicator_calculations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES uscan.station_runs(id),
  indicator_id uuid NOT NULL REFERENCES uscan.indicators(id),
  engine_version text NOT NULL CHECK (engine_version ~ '^[0-9]{1,6}[.][0-9]{1,6}[.][0-9]{1,6}$'),
  manifest_sha256 text NOT NULL CHECK (manifest_sha256='ab481e8ab08a4000d41fc1a0969ea098f18c63f5460c994f5ab69c970e9cc954'),
  source_sha256 text NOT NULL CHECK (source_sha256 ~ '^[a-f0-9]{64}$'),
  validation_state text NOT NULL DEFAULT 'experimental' CHECK (validation_state='experimental'),
  sufficiency text NOT NULL CHECK (sufficiency IN ('available','partial','unobserved','inconsistent')),
  items jsonb NOT NULL CHECK (uscan.valid_indicator_items_v1(items)),
  provenance jsonb NOT NULL CHECK (jsonb_typeof(provenance)='object'),
  processed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  processed_by name NOT NULL DEFAULT session_user,
  reason text NOT NULL CHECK (reason IN ('validation','reprocessing')),
  UNIQUE (run_id,indicator_id,engine_version,source_sha256)
);
CREATE INDEX indicator_calculations_definition ON uscan.indicator_calculations(indicator_id);
ALTER TABLE uscan.indicator_calculations ENABLE ROW LEVEL SECURITY;
ALTER TABLE uscan.indicator_calculations FORCE ROW LEVEL SECURITY;
REVOKE ALL ON uscan.indicator_calculations FROM PUBLIC,anon,authenticated,service_role,
  uscan_indicator_backend,uscan_results,uscan_workflow;
GRANT SELECT ON uscan.indicator_calculations TO uscan_workflow;
GRANT INSERT(run_id,indicator_id,engine_version,manifest_sha256,source_sha256,
             sufficiency,items,provenance,reason)
  ON uscan.indicator_calculations TO uscan_workflow;
CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON uscan.indicator_calculations
  FOR EACH ROW EXECUTE FUNCTION uscan.protect_revision();

-- Las variables de sesión no acreditan identidad por sí solas. Solo el rol privado
-- puede invocar las funciones que consumen las declaraciones verificadas en el backend.
-- Usar una transacción READ COMMITTED con claims locales del JWT ya verificado.
-- Se rechazan el formato anterior, sesiones sin sujeto y usuarios sin vinculación.
CREATE FUNCTION uscan.indicator_allowed_v1(p_run uuid,p_indicator uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,uscan,pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM station_runs r JOIN screenings sc ON sc.id=r.screening_id
    JOIN consents c ON c.id=sc.consent_id JOIN students t ON t.id=c.student_id
    JOIN indicators i ON i.id=p_indicator AND i.station_id=r.station_id
    JOIN activities a ON a.station_id=r.station_id AND a.version=1 AND a.stimulus_count=3
      AND i.definition_ref='descriptive/0.1/'||a.spec_ref||'/ab481e8ab08a4000d41fc1a0969ea098f18c63f5460c994f5ab69c970e9cc954'
    WHERE r.id=p_run AND r.completed_at IS NOT NULL AND sc.state<>'stopped'
      AND i.version=1 AND t.user_id=request_user_id()
      AND nullif(current_setting('request.jwt.claim.sub',true),'') IS NULL
      AND nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role'='authenticated'
      AND active_consent(c.id,'screening')
  )
$$;
CREATE POLICY validation_read ON uscan.indicator_calculations FOR SELECT TO uscan_workflow
  USING (uscan.indicator_allowed_v1(run_id,indicator_id));
CREATE POLICY validation_append ON uscan.indicator_calculations FOR INSERT TO uscan_workflow
  WITH CHECK (uscan.indicator_allowed_v1(run_id,indicator_id));

-- También para una inserción privilegiada que omita RLS. Serializar la retirada con
-- la escritura y comprobar si una nueva versión entró en vigor durante la espera.
CREATE FUNCTION uscan.guard_indicator_calculation_v1() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE consent uuid; revision uuid; checked_at timestamptz;
BEGIN
  SELECT c.id,c.version_id INTO consent,revision
    FROM station_runs r JOIN screenings sc ON sc.id=r.screening_id
    JOIN consents c ON c.id=sc.consent_id
    JOIN indicators i ON i.station_id=r.station_id AND i.id=NEW.indicator_id
    WHERE r.id=NEW.run_id AND r.completed_at IS NOT NULL AND sc.state<>'stopped';
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_indicator_station' USING ERRCODE='23514'; END IF;
  PERFORM lock_consent(consent,'screening');
  checked_at:=clock_timestamp();
  IF revision IS DISTINCT FROM (SELECT id FROM consent_versions WHERE purpose='screening'
       AND effective_at<=checked_at ORDER BY effective_at DESC LIMIT 1)
    THEN RAISE EXCEPTION 'consent_inactive' USING ERRCODE='23514'; END IF;
  NEW.processed_at:=checked_at;
  NEW.processed_by:=session_user;
  RETURN NEW;
END $$;
CREATE TRIGGER validate_calculation BEFORE INSERT ON uscan.indicator_calculations
  FOR EACH ROW EXECUTE FUNCTION uscan.guard_indicator_calculation_v1();

-- El cliente no aporta identidad, huella calculada, trazas ni fechas.
-- El lector devuelve las fuentes mínimas en orden estable. La huella se calcula en PostgreSQL.
CREATE FUNCTION uscan.indicator_source_v1(p_run uuid,p_indicator uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE snapshot jsonb;
BEGIN
  IF NOT indicator_allowed_v1(p_run,p_indicator) THEN
    RAISE EXCEPTION 'indicator_unavailable' USING ERRCODE='42501';
  END IF;
  SELECT jsonb_build_object(
    'run',r.id,'indicator',i.id,'code',i.code,'definition',i.definition_ref,
    'activity',a.id,'spec',a.spec_ref,'execution',ar.id,'state',ar.state,
    'responses',coalesce((
      SELECT jsonb_agg(jsonb_build_object('id',x.id,'item',x.stimulus_no,'sequence',x.sequence_no,
        'cut',x.last_event_no,'answer',x.answer_code,'ms',x.duration_ms) ORDER BY x.sequence_no)
      FROM responses x WHERE x.run_id=r.id AND x.activity_id=a.id
    ),'[]'::jsonb),
    'events',coalesce((
      SELECT jsonb_agg(jsonb_build_object('id',e.id,'n',e.event_no,'kind',e.kind,
        'item',e.stimulus_no,'detail',CASE WHEN e.kind NOT IN ('receipt','comparison') THEN e.detail END)
        ORDER BY e.event_no)
      FROM interaction_events e WHERE e.activity_run_id=ar.id
    ),'[]'::jsonb)
  ) INTO STRICT snapshot FROM station_runs r JOIN indicators i ON i.station_id=r.station_id
    JOIN activities a ON a.station_id=r.station_id AND a.version=1
      AND i.definition_ref='descriptive/0.1/'||a.spec_ref||'/ab481e8ab08a4000d41fc1a0969ea098f18c63f5460c994f5ab69c970e9cc954'
    LEFT JOIN activity_runs ar ON ar.run_id=r.id AND ar.activity_id=a.id
    WHERE r.id=p_run AND i.id=p_indicator;
  RETURN jsonb_build_object('source',snapshot,
    'sha256',encode(sha256(convert_to(snapshot::text,'UTF8')),'hex'));
END $$;

-- El bloqueo se obtiene al guardar, después del cálculo. Comprobar de nuevo bajo el bloqueo
-- permite que una retirada confirmada durante la lectura invalide también un reintento.
CREATE FUNCTION uscan.persist_indicator_v1(
  p_run uuid,p_indicator uuid,p_engine text,p_expected_sha256 text,
  p_sufficiency text,p_items jsonb,p_reason text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,uscan,pg_temp AS $$
DECLARE
  consent uuid; snapshot jsonb; src jsonb; trace jsonb; saved indicator_calculations%ROWTYPE;
BEGIN
  IF current_setting('transaction_isolation')<>'read committed' THEN
    RAISE EXCEPTION 'indicator_isolation' USING ERRCODE='25000';
  END IF;
  IF NOT indicator_allowed_v1(p_run,p_indicator) THEN
    RAISE EXCEPTION 'indicator_unavailable' USING ERRCODE='42501';
  END IF;
  SELECT sc.consent_id INTO STRICT consent FROM station_runs r JOIN screenings sc
    ON sc.id=r.screening_id WHERE r.id=p_run;
  PERFORM lock_consent(consent,'screening');
  snapshot:=indicator_source_v1(p_run,p_indicator);
  IF snapshot->>'sha256' IS DISTINCT FROM p_expected_sha256 THEN
    RAISE EXCEPTION 'indicator_source_changed' USING ERRCODE='40001';
  END IF;
  src:=snapshot->'source';
  trace:=jsonb_build_object('activity',src->'activity','execution',src->'execution',
    'spec',src->'spec','lastEvent',src->'events'->-1->'n',
    'responses',(SELECT coalesce(jsonb_agg(x - 'answer' - 'ms' ORDER BY n),'[]'::jsonb)
      FROM jsonb_array_elements(src->'responses') WITH ORDINALITY AS a(x,n)));
  IF NOT indicator_allowed_v1(p_run,p_indicator) THEN
    RAISE EXCEPTION 'indicator_unavailable' USING ERRCODE='42501';
  END IF;
  INSERT INTO indicator_calculations(run_id,indicator_id,engine_version,manifest_sha256,
    source_sha256,sufficiency,items,provenance,reason)
  VALUES(p_run,p_indicator,p_engine,'ab481e8ab08a4000d41fc1a0969ea098f18c63f5460c994f5ab69c970e9cc954',
    p_expected_sha256,p_sufficiency,p_items,trace,p_reason)
  ON CONFLICT (run_id,indicator_id,engine_version,source_sha256) DO NOTHING
  RETURNING * INTO saved;
  IF NOT FOUND THEN
    SELECT * INTO STRICT saved FROM indicator_calculations
      WHERE run_id=p_run AND indicator_id=p_indicator AND engine_version=p_engine
        AND source_sha256=p_expected_sha256;
    IF (saved.items,saved.sufficiency,saved.provenance) IS DISTINCT FROM (p_items,p_sufficiency,trace)
      THEN RAISE EXCEPTION 'indicator_result_conflict' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN saved.id;
END $$;

REVOKE ALL ON FUNCTION uscan.valid_indicator_items_v1(jsonb),
  uscan.guard_indicator_calculation_v1(),
  uscan.indicator_allowed_v1(uuid,uuid),uscan.indicator_source_v1(uuid,uuid),
  uscan.persist_indicator_v1(uuid,uuid,text,text,text,jsonb,text)
  FROM PUBLIC,anon,authenticated,service_role,uscan_results,uscan_indicator_backend;
GRANT EXECUTE ON FUNCTION uscan.valid_indicator_items_v1(jsonb),
  uscan.indicator_allowed_v1(uuid,uuid) TO uscan_workflow;
GRANT CREATE ON SCHEMA uscan TO uscan_workflow;
ALTER FUNCTION uscan.indicator_source_v1(uuid,uuid) OWNER TO uscan_workflow;
ALTER FUNCTION uscan.persist_indicator_v1(uuid,uuid,text,text,text,jsonb,text) OWNER TO uscan_workflow;
REVOKE CREATE ON SCHEMA uscan FROM uscan_workflow;
GRANT EXECUTE ON FUNCTION uscan.indicator_source_v1(uuid,uuid),
  uscan.persist_indicator_v1(uuid,uuid,text,text,text,jsonb,text)
  TO uscan_indicator_backend;
