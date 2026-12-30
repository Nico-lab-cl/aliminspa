import { prisma } from '@/lib/prisma'

/**
 * UTM de las visitas agendadas (30-12-2026): de qué correo, anuncio o botón
 * vino cada reserva de la agenda.
 *
 * Las columnas van fuera del modelo Booking a propósito, igual que
 * bookings.asesor: si estuvieran en schema.prisma, cualquier lectura de visitas
 * fallaría mientras no se corra prisma/sql/2026-12-30-utm-visitas.sql. Así, si
 * el deploy llega antes que el SQL, la visita se agenda igual y solo queda sin
 * este dato.
 */

const CAMPOS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const

export type UtmVisita = Record<(typeof CAMPOS)[number], string | null>

/** Vienen de la URL, o sea que cualquiera puede escribirlos: se acotan. */
const LARGO_MAXIMO = 200

/** Los UTM del cuerpo del formulario, o null si no trae ninguno. */
export function utmDelCuerpo(cuerpo: Record<string, unknown> | null | undefined): UtmVisita | null {
    const utm = {} as UtmVisita
    for (const campo of CAMPOS) {
        const valor = cuerpo?.[campo]
        // Postgres rechaza el carácter nulo dentro de un texto.
        const limpio = typeof valor === 'string' ? valor.replace(/\0/g, '').trim().slice(0, LARGO_MAXIMO) : ''
        utm[campo] = limpio || null
    }
    return CAMPOS.some(c => utm[c]) ? utm : null
}

let columnasUtm = false
async function hayColumnasUtm(): Promise<boolean> {
    if (columnasUtm) return true
    const filas = await prisma.$queryRaw<{ n: number }[]>`
        SELECT 1 AS n FROM information_schema.columns
         WHERE table_name = 'bookings' AND column_name = 'utm_term' LIMIT 1`
    columnasUtm = filas.length > 0
    if (!columnasUtm) console.warn('[agenda] Faltan las columnas utm_* en bookings: la visita queda sin su origen.')
    return columnasUtm
}

/** Anota el origen en una visita ya guardada. Nunca lanza: la visita vale más que el dato. */
export async function guardarUtmDeVisita(bookingId: string, utm: UtmVisita | null | undefined): Promise<void> {
    if (!utm) return
    try {
        if (!(await hayColumnasUtm())) return
        await prisma.$executeRaw`UPDATE bookings SET
            utm_source = ${utm.utm_source}, utm_medium = ${utm.utm_medium}, utm_campaign = ${utm.utm_campaign},
            utm_content = ${utm.utm_content}, utm_term = ${utm.utm_term} WHERE id = ${bookingId}`
    } catch (error) {
        console.error('[agenda] No se pudieron guardar los UTM de la visita:', error)
    }
}
