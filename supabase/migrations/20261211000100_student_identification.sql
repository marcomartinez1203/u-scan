-- Una declaración personal nunca concede el permiso de estudiante.
CREATE TABLE uscan.student_declarations (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES uscan.programs(id),
  entry_period_id uuid NOT NULL REFERENCES uscan.academic_periods(id)
);
CREATE INDEX ON uscan.student_declarations(program_id);
CREATE INDEX ON uscan.student_declarations(entry_period_id);
ALTER TABLE uscan.student_declarations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON uscan.student_declarations FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT (program_id,entry_period_id), UPDATE (program_id,entry_period_id)
  ON uscan.student_declarations TO authenticated;
CREATE POLICY own_pending ON uscan.student_declarations TO authenticated
  USING (user_id = (SELECT auth.uid()) AND NOT EXISTS (SELECT 1 FROM uscan.students WHERE user_id = (SELECT auth.uid())))
  WITH CHECK (user_id = (SELECT auth.uid()) AND NOT EXISTS (SELECT 1 FROM uscan.students WHERE user_id = (SELECT auth.uid()))
    AND coalesce((SELECT auth.jwt())->>'email','') <> ''
    AND coalesce((SELECT auth.jwt())->>'is_anonymous','false') = 'false');

CREATE FUNCTION public.uscan_programs() RETURNS TABLE(id uuid, code text, name text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, pg_temp AS $$
  SELECT p.id,p.code::text,p.name::text FROM uscan.programs p ORDER BY p.name,p.code
$$;
CREATE FUNCTION public.uscan_entry_periods() RETURNS TABLE(id uuid, code text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, pg_temp AS $$
  SELECT p.id,p.code::text FROM uscan.academic_periods p ORDER BY p.starts_on DESC,p.code
$$;
CREATE FUNCTION public.uscan_student_identification()
RETURNS TABLE(linked boolean,program_id uuid,program_name text,entry_period_id uuid,period_code text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, pg_temp AS $$
  SELECT s.linked,p.id,p.name::text,t.id,t.code::text
  FROM (SELECT true AS linked, program_id,entry_period_id FROM uscan.students WHERE user_id=auth.uid()
        UNION ALL
        SELECT false,program_id,entry_period_id FROM uscan.student_declarations WHERE user_id=auth.uid()) s
  JOIN uscan.programs p ON p.id=s.program_id JOIN uscan.academic_periods t ON t.id=s.entry_period_id
  ORDER BY s.linked DESC LIMIT 1
$$;
CREATE FUNCTION public.uscan_save_declaration(p_program uuid,p_period uuid,p_create boolean)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM uscan.students WHERE user_id=auth.uid()) THEN
    RAISE EXCEPTION 'institutional_profile' USING ERRCODE='42501';
  END IF;
  IF p_create THEN
    INSERT INTO uscan.student_declarations(program_id,entry_period_id) VALUES(p_program,p_period);
  ELSE
    UPDATE uscan.student_declarations SET program_id=p_program,entry_period_id=p_period WHERE user_id=auth.uid();
    IF NOT FOUND THEN RAISE EXCEPTION 'missing_declaration' USING ERRCODE='P0002'; END IF;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.uscan_programs(),public.uscan_entry_periods(),public.uscan_student_identification(),
  public.uscan_save_declaration(uuid,uuid,boolean) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.uscan_programs(),public.uscan_entry_periods(),public.uscan_student_identification(),
  public.uscan_save_declaration(uuid,uuid,boolean) TO authenticated;
NOTIFY pgrst, 'reload schema';
