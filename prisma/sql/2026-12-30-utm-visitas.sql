-- Origen (UTM) de cada visita agendada en la web.
--
-- Solo agrega columnas vacías: no toca las visitas que ya existen y se puede
-- correr más de una vez. Se corre en la base del sitio (la que tiene la tabla
-- bookings). Las columnas van fuera de schema.prisma, igual que
-- bookings.asesor (ver src/lib/utm-visita.ts).

ALTER TABLE "bookings"
    ADD COLUMN IF NOT EXISTS "utm_source"   TEXT,
    ADD COLUMN IF NOT EXISTS "utm_medium"   TEXT,
    ADD COLUMN IF NOT EXISTS "utm_campaign" TEXT,
    ADD COLUMN IF NOT EXISTS "utm_content"  TEXT,
    ADD COLUMN IF NOT EXISTS "utm_term"     TEXT;

-- Para ver cuántas visitas trajo cada campaña y cada botón (solo lee):
--
-- SELECT utm_campaign AS campana, utm_content AS boton, proyecto,
--        COUNT(*)                                       AS visitas_agendadas,
--        COUNT(DISTINCT LOWER(email))                   AS personas,
--        COUNT(*) FILTER (WHERE status = 'cancelled')   AS canceladas
--   FROM bookings
--  WHERE utm_campaign IS NOT NULL
--  GROUP BY 1, 2, 3
--  ORDER BY visitas_agendadas DESC;
