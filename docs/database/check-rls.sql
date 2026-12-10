-- Inventario de solo lectura de tablas del proyecto sin RLS.
SELECT n.nspname AS schema_name, c.relname AS table_name
FROM pg_catalog.pg_class AS c
JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public', 'uscan')
  AND c.relkind IN ('r', 'p')
  AND NOT c.relrowsecurity
ORDER BY n.nspname, c.relname;
