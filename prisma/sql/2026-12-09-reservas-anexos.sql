-- Datos del contrato e Informe de Deudas de la CMF que se piden al reservar en
-- aliminspa.cl/reservar/[proyecto] (09-12-2026). Ver lib/reservas-anexos.ts:
-- la app también crea la tabla sola la primera vez que la usa.
--
-- Aplicar con:  psql "$DATABASE_URL" -f prisma/sql/2026-12-09-reservas-anexos.sql
-- Se puede correr más de una vez sin romper nada (IF NOT EXISTS).

BEGIN;

CREATE TABLE IF NOT EXISTS "reservas_web_anexos" (
    "id"                    TEXT PRIMARY KEY,
    "proyecto"              TEXT NOT NULL,
    -- "P45" en Arena y Sol, "E2-7" en Lomas del Mar.
    "terreno"               TEXT NOT NULL,
    -- 'contado' o 'credito' (crédito directo: el informe es obligatorio).
    "forma_pago"            TEXT NOT NULL,
    -- reservas_web.id en Arena y Sol; en Lomas la reserva vive en aliminlomasdelmar.com.
    "reserva_id"            TEXT,
    "nombre"                TEXT NOT NULL,
    "rut"                   TEXT NOT NULL,
    "email"                 TEXT NOT NULL,
    -- forma_pago, estado_civil, profesion, nacionalidad, calle, numero, region, comuna.
    "datos"                 JSONB NOT NULL,
    "informe_nombre"        TEXT,
    "informe_tipo"          TEXT,
    "informe_bytes"         INTEGER,
    "informe"               BYTEA,
    "informe_autorizado_at" TIMESTAMPTZ,
    "created_at"            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Por si la tabla se creó antes de existir la columna.
ALTER TABLE "reservas_web_anexos" ADD COLUMN IF NOT EXISTS "forma_pago" TEXT;

CREATE INDEX IF NOT EXISTS "reservas_web_anexos_rut_idx" ON "reservas_web_anexos" ("rut");

COMMIT;
