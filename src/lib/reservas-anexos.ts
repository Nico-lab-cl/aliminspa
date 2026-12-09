import { randomBytes } from 'node:crypto'
import { prisma } from '@/lib/prisma'

/**
 * Datos del contrato y el Informe de Deudas de la CMF que se piden al reservar
 * (09-12-2026). Son los mismos datos que pide aliminlomasdelmar.com (estado
 * civil, profesión, nacionalidad y domicilio) más el informe, que es el
 * requisito del crédito directo.
 *
 * Se guardan en la tabla reservas_web_anexos (prisma/sql/2026-12-09-reservas-anexos.sql)
 * con SQL directo, sin modelo de Prisma. El informe es información financiera
 * personal (Ley 21.719): solo se guarda si la persona lo autoriza, y se lee
 * únicamente con la clave RESERVAS_ANEXOS_CLAVE (/api/reservas/anexos/[id]).
 */

export const ESTADOS_CIVILES = ['Soltero/a', 'Casado/a', 'Viudo/a', 'Divorciado/a'] as const
/** Cómo piensa pagar el terreno: al contado o con crédito directo (este pide el Informe de Deudas). */
export const FORMAS_PAGO = ['contado', 'credito'] as const
export type FormaPago = (typeof FORMAS_PAGO)[number]

export interface DatosContrato {
    forma_pago: FormaPago
    estado_civil: string
    profesion: string
    nacionalidad: string
    calle: string
    numero: string
    region: string
    comuna: string
}

export const MAX_INFORME_BYTES = 8 * 1024 * 1024

/** Tipo del archivo según sus primeros bytes: no se confía en el nombre ni en el tipo que manda el navegador. */
export function tipoInforme(b: Uint8Array): 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/heic' | null {
    if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'application/pdf'
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png'
    const ftyp = String.fromCharCode(...b.slice(4, 12))
    if (ftyp.startsWith('ftyp') && /heic|heix|mif1|msf1/.test(ftyp)) return 'image/heic'
    return null
}

/** Lee y valida los datos del contrato. Devuelve el error para mostrar, si falta algo. */
export function leerDatosContrato(body: Record<string, unknown>): { ok: true; datos: DatosContrato } | { ok: false; error: string } {
    const t = (k: string, max = 80) =>
        String(body[k] ?? '')
            .trim()
            .replace(/\s+/g, ' ')
            .slice(0, max)
    const datos: DatosContrato = {
        forma_pago: t('forma_pago') as FormaPago,
        estado_civil: t('estado_civil'),
        profesion: t('profesion'),
        nacionalidad: t('nacionalidad') || 'Chilena',
        calle: t('calle', 120),
        numero: t('numero', 20),
        region: t('region'),
        comuna: t('comuna'),
    }
    if (!(FORMAS_PAGO as readonly string[]).includes(datos.forma_pago))
        return { ok: false, error: 'Cuéntanos si vas a pagar al contado o con crédito directo.' }
    if (!(ESTADOS_CIVILES as readonly string[]).includes(datos.estado_civil)) return { ok: false, error: 'Elige tu estado civil.' }
    if (!datos.profesion) return { ok: false, error: 'Escribe tu profesión u oficio.' }
    if (!datos.calle || !datos.numero) return { ok: false, error: 'Escribe la calle y el número de tu domicilio.' }
    if (!datos.region || !datos.comuna) return { ok: false, error: 'Elige la región y la comuna de tu domicilio.' }
    return { ok: true, datos }
}

let tablaLista: Promise<unknown> | null = null

/**
 * Crea la tabla si no existe (lo mismo que el .sql). Corre al arrancar el sitio
 * (src/instrumentation.ts) y antes de cada lectura o escritura.
 */
export function asegurarTabla() {
    tablaLista ||= prisma
        .$executeRawUnsafe(
            `CREATE TABLE IF NOT EXISTS "reservas_web_anexos" (
                "id" TEXT PRIMARY KEY,
                "proyecto" TEXT NOT NULL,
                "terreno" TEXT NOT NULL,
                "forma_pago" TEXT NOT NULL,
                "reserva_id" TEXT,
                "nombre" TEXT NOT NULL,
                "rut" TEXT NOT NULL,
                "email" TEXT NOT NULL,
                "datos" JSONB NOT NULL,
                "informe_nombre" TEXT,
                "informe_tipo" TEXT,
                "informe_bytes" INTEGER,
                "informe" BYTEA,
                "informe_autorizado_at" TIMESTAMPTZ,
                "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
            )`,
        )
        .then(() => prisma.$executeRawUnsafe(`ALTER TABLE "reservas_web_anexos" ADD COLUMN IF NOT EXISTS "forma_pago" TEXT`))
        .then(() => prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "reservas_web_anexos_rut_idx" ON "reservas_web_anexos" ("rut")`))
        .catch(error => {
            tablaLista = null
            throw error
        })
    return tablaLista
}

export async function guardarAnexo(a: {
    proyecto: string
    terreno: string
    reservaId: string | null
    nombre: string
    rut: string
    email: string
    datos: DatosContrato
    informe: { nombre: string; tipo: string; contenido: Uint8Array } | null
}): Promise<string> {
    await asegurarTabla()
    const id = `anx_${randomBytes(10).toString('hex')}`
    const inf = a.informe
    await prisma.$executeRaw`
        INSERT INTO "reservas_web_anexos"
            ("id", "proyecto", "terreno", "forma_pago", "reserva_id", "nombre", "rut", "email", "datos",
             "informe_nombre", "informe_tipo", "informe_bytes", "informe", "informe_autorizado_at")
        VALUES
            (${id}, ${a.proyecto}, ${a.terreno}, ${a.datos.forma_pago}, ${a.reservaId}, ${a.nombre}, ${a.rut}, ${a.email}, ${JSON.stringify(a.datos)}::jsonb,
             ${inf?.nombre ?? null}, ${inf?.tipo ?? null}, ${inf ? inf.contenido.byteLength : null},
             ${inf ? Buffer.from(inf.contenido) : null}, ${inf ? new Date() : null})`
    return id
}

export async function leerInforme(id: string): Promise<{ nombre: string; tipo: string; contenido: Buffer } | null> {
    await asegurarTabla()
    const filas = await prisma.$queryRaw<{ informe_nombre: string | null; informe_tipo: string | null; informe: Buffer | null }[]>`
        SELECT "informe_nombre", "informe_tipo", "informe" FROM "reservas_web_anexos" WHERE "id" = ${id} LIMIT 1`
    const f = filas[0]
    if (!f?.informe || !f.informe_tipo) return null
    return { nombre: f.informe_nombre || 'informe-cmf', tipo: f.informe_tipo, contenido: Buffer.from(f.informe) }
}
