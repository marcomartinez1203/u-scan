# Migraciones de U-Scan

Las migraciones tienen nombres `YYYYMMDDHHMMSS_descripcion.sql` y se revisan en orden. La primera migración aplicada es `20261209000000_relational_model.sql`. Se registra en `supabase_migrations.schema_migrations` en la misma transacción que el DDL. Para cambiar el esquema, añadir una nueva versión. [Procedimiento y verificación](../../docs/database/phase-7.md)

Al proponer una tabla en un esquema expuesto, incluir en la misma transacción los privilegios mínimos y `ALTER TABLE … ENABLE ROW LEVEL SECURITY`. Documentar qué operación, rol y filas autoriza cada política. Para filas propiedad de un usuario autenticado, revisar tanto `USING` como `WITH CHECK` y probar acceso propio, ajeno y anónimo. Las claves administrativas y los roles con BYPASSRLS requieren un circuito separado de los clientes de usuario. [RLS en Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security)
