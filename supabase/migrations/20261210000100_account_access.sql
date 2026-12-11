-- Los tres indicadores se calculan en el contexto del JWT del solicitante.
CREATE FUNCTION public.uscan_my_access()
RETURNS TABLE(student boolean, advisor boolean, coordinator boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM uscan.students WHERE user_id = (SELECT auth.uid())),
         EXISTS (SELECT 1 FROM uscan.staff_roles WHERE user_id = (SELECT auth.uid()) AND role = 'advisor'),
         EXISTS (SELECT 1 FROM uscan.staff_roles WHERE user_id = (SELECT auth.uid()) AND role = 'coordinator')
$$;
REVOKE ALL ON FUNCTION public.uscan_my_access() FROM PUBLIC, anon, service_role, authenticated;
GRANT EXECUTE ON FUNCTION public.uscan_my_access() TO authenticated;
NOTIFY pgrst, 'reload schema';
