/**
 * Agenda por asesor (18-12-2026, pedido de Nico).
 *
 * Antes el calendario del equipo era una sola fila: cualquier evento ocupaba la
 * hora para todos y entraba una visita por hora. Ahora cada asesor tiene su
 * propia hora:
 *
 *   - Una visita ocupa solo al asesor que la tiene (bookings.asesor).
 *   - Lo que el equipo anota a mano en el Google Calendar compartido (lo que no
 *     es una visita de la web) sigue ocupando la hora para todos.
 *   - Una hora se ofrece si al menos un asesor la tiene libre.
 *
 * A quién le toca la visita:
 *   1. Si la persona ya es lead de un asesor y ese asesor está libre, a él.
 *      Si el CRM no lo sabe todavía, cuenta el asesor de su última reserva:
 *      quien reagienda sigue con el mismo asesor.
 *   2. Si no, la rueda de visitas entre los libres: 45% Marcela, 45% Orlando,
 *      10% Bárbara.
 *   3. Si Marcela y Orlando están ocupados a esa hora, a Bárbara (sobrecupo).
 *      El sobrecupo no cuenta para su 10%.
 *
 * La rueda no guarda estado aparte: cuenta las visitas que dio la rueda en los
 * últimos 60 días (asesor_motivo = 'rueda') y elige al libre que va más atrás
 * respecto de su peso. Así el reparto converge a 45/45/10 aunque alguien no
 * esté libre en varias horas seguidas.
 */

import { google } from 'googleapis'
import { prisma } from '@/lib/prisma'
import { SLOT_MINUTES } from '@/lib/booking-rules'

export const MARCELA_ID = 'db1e6577-01b1-4615-b35e-0d50752452f3'
export const ORLANDO_ID = 'a6ce92ca-f1a1-4dcf-a042-fda1c31ca485'
export const BARBARA_ID = '77cea468-b4a5-44e6-aaa5-0a3f376affb1'

export const ASESORES_VISITA = [MARCELA_ID, ORLANDO_ID, BARBARA_ID]

export const NOMBRE_ASESOR: Record<string, string> = {
    [MARCELA_ID]: 'Marcela',
    [ORLANDO_ID]: 'Orlando',
    [BARBARA_ID]: 'Bárbara',
}

/** Peso de cada asesor en la rueda de visitas. Peso 0 = fuera de la rueda (solo sobrecupo). */
export const PESO_RUEDA: Record<string, number> = {
    [MARCELA_ID]: 45,
    [ORLANDO_ID]: 45,
    [BARBARA_ID]: 10,
}

/** Asesores principales: Bárbara entra de sobrecupo cuando los dos están ocupados. */
const PRINCIPALES = [MARCELA_ID, ORLANDO_ID]

export type MotivoAsesor = 'dueno' | 'rueda' | 'sobrecupo' | 'crm'

export interface Intervalo {
    start: number
    end: number
}

export interface VisitaOcupada extends Intervalo {
    bookingId: string
    /** null = reserva antigua sin asesor guardado: no se sabe a quién ocupa. */
    asesor: string | null
}

export interface Ocupacion {
    /** Eventos del calendario que no son visitas de la web: ocupan a todo el equipo. */
    manual: Intervalo[]
    visitas: VisitaOcupada[]
    /** false si no se pudo leer el Google Calendar (solo cuentan las reservas). */
    liveCalendar: boolean
}

const cruza = (a: Intervalo, start: number, end: number) => a.start < end && a.end > start

/**
 * Asesores libres en [start, end). Función pura.
 *
 * Una reserva antigua sin asesor ocupa la hora entera (así funcionaba antes):
 * no sabemos a quién le tocó y preferimos no agendarle dos visitas a nadie.
 */
export function asesoresLibres(
    occ: Pick<Ocupacion, 'manual' | 'visitas'>,
    start: number,
    end: number,
    excluirBookingId?: string | null
): string[] {
    if (occ.manual.some(m => cruza(m, start, end))) return []
    const ocupados = new Set<string>()
    for (const v of occ.visitas) {
        if (v.bookingId === excluirBookingId || !cruza(v, start, end)) continue
        if (!v.asesor) return []
        ocupados.add(v.asesor)
    }
    return ASESORES_VISITA.filter(id => !ocupados.has(id))
}

/**
 * Elige el asesor de una visita entre los libres. Función pura.
 *
 * `conteoRueda`: visitas que la rueda le dio a cada uno en los últimos 60 días.
 */
export function elegirAsesor(
    libres: string[],
    duenoId: string | null | undefined,
    conteoRueda: Record<string, number>,
    azar: () => number = Math.random
): { asesor: string; motivo: MotivoAsesor } | null {
    if (libres.length === 0) return null
    if (duenoId && libres.includes(duenoId)) return { asesor: duenoId, motivo: 'dueno' }

    const principalesLibres = libres.filter(id => PRINCIPALES.includes(id))
    if (principalesLibres.length === 0) {
        // Marcela y Orlando ocupados: la hora la toma quien quede (Bárbara).
        return { asesor: libres[0], motivo: 'sobrecupo' }
    }

    const candidatos = libres.filter(id => (PESO_RUEDA[id] ?? 0) > 0)
    // El que va más atrás respecto de su peso; si empatan, gana un principal y
    // entre Marcela y Orlando decide el azar.
    const atraso = (id: string) => ((conteoRueda[id] ?? 0) + 1) / PESO_RUEDA[id]
    let mejor: string[] = []
    let menor = Infinity
    for (const id of candidatos) {
        const a = atraso(id)
        if (a < menor - 1e-9) {
            menor = a
            mejor = [id]
        } else if (Math.abs(a - menor) <= 1e-9) {
            mejor.push(id)
        }
    }
    const empatePrincipal = mejor.filter(id => PRINCIPALES.includes(id))
    const pool = empatePrincipal.length ? empatePrincipal : mejor
    return { asesor: pool[Math.floor(azar() * pool.length)] ?? pool[0], motivo: 'rueda' }
}

/* ── Lectura de la ocupación ─────────────────────────────────────────── */

interface FilaReserva {
    id: string
    email: string | null
    nombre: string | null
    fecha: Date
    asesor: string | null
}

/**
 * ¿Existe ya bookings.asesor? Si el deploy llega antes del ALTER TABLE, la
 * agenda funciona como antes (toda reserva ocupa la hora entera) en vez de
 * romperse. Se revisa fuera de las transacciones: dentro de una, un error de
 * SQL la deja abortada aunque se atrape.
 */
let columnaAsesor = false
async function hayColumnaAsesor(): Promise<boolean> {
    if (columnaAsesor) return true
    try {
        const filas = await prisma.$queryRaw<{ n: number }[]>`
            SELECT 1 AS n FROM information_schema.columns
             WHERE table_name = 'bookings' AND column_name = 'asesor_motivo' LIMIT 1`
        columnaAsesor = filas.length > 0
    } catch {
        columnaAsesor = false
    }
    if (!columnaAsesor) console.warn('[agenda] Falta bookings.asesor: la agenda funciona sin asesores (una visita por hora).')
    return columnaAsesor
}

/** Reservas confirmadas que se cruzan con la ventana. */
async function reservasEnVentana(timeMin: Date, timeMax: Date, conAsesor: boolean, db: Pick<typeof prisma, '$queryRaw'> = prisma): Promise<FilaReserva[]> {
    const desde = new Date(timeMin.getTime() - SLOT_MINUTES * 60 * 1000)
    if (conAsesor) {
        return db.$queryRaw<FilaReserva[]>`
            SELECT id, email, nombre, fecha, asesor FROM bookings
             WHERE status = 'confirmed' AND fecha >= ${desde} AND fecha < ${timeMax}`
    }
    const filas = await db.$queryRaw<Omit<FilaReserva, 'asesor'>[]>`
        SELECT id, email, nombre, fecha FROM bookings
         WHERE status = 'confirmed' AND fecha >= ${desde} AND fecha < ${timeMax}`
    return filas.map(f => ({ ...f, asesor: null }))
}

function getCalendarClient() {
    const clientId = process.env.GOOGLE_CLIENT_ID
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET
    const refreshToken = process.env.GOOGLE_REFRESH_TOKEN
    if (clientId && clientSecret && refreshToken) {
        const oauth2Client = new google.auth.OAuth2(clientId, clientSecret)
        oauth2Client.setCredentials({ refresh_token: refreshToken })
        return google.calendar({ version: 'v3', auth: oauth2Client })
    }
    const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
    const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, '\n')
    if (!email || !privateKey) return null
    const auth = new google.auth.JWT({ email, key: privateKey, scopes: ['https://www.googleapis.com/auth/calendar'] })
    return google.calendar({ version: 'v3', auth })
}

export interface EventoCalendario {
    start: number
    end: number
    summary: string
    attendees: string[]
    bookingId: string | null
}

/** Eventos del calendario del equipo en la ventana. null si no se pudo leer. */
async function eventosEnVentana(timeMin: Date, timeMax: Date): Promise<EventoCalendario[] | null> {
    const calendar = getCalendarClient()
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'
    if (!calendar) return null
    try {
        const eventos: EventoCalendario[] = []
        let pageToken: string | undefined
        do {
            const res = await calendar.events.list({
                calendarId,
                timeMin: timeMin.toISOString(),
                timeMax: timeMax.toISOString(),
                singleEvents: true,
                maxResults: 2500,
                pageToken,
            })
            for (const ev of res.data.items || []) {
                // Igual que freebusy: lo cancelado o marcado "disponible" no ocupa.
                if (ev.status === 'cancelled' || ev.transparency === 'transparent') continue
                const ini = ev.start?.dateTime || ev.start?.date
                const fin = ev.end?.dateTime || ev.end?.date
                if (!ini || !fin) continue
                // Un evento de día completo ("2026-12-20") se toma en hora de Chile.
                const aInstante = (v: string) => new Date(v.length === 10 ? `${v}T00:00:00-03:00` : v).getTime()
                eventos.push({
                    start: aInstante(ini),
                    end: aInstante(fin),
                    summary: (ev.summary || '').trim().toLowerCase(),
                    attendees: (ev.attendees || []).map(a => (a.email || '').toLowerCase()).filter(Boolean),
                    bookingId: ev.extendedProperties?.private?.bookingId || null,
                })
            }
            pageToken = res.data.nextPageToken || undefined
        } while (pageToken)
        return eventos
    } catch (error) {
        const e = error as { message?: string; code?: unknown }
        console.error('[agenda] No se pudo leer el Google Calendar:', { message: e?.message, status: e?.code })
        return null
    }
}

/**
 * ¿El evento es el de esta reserva? Mismo inicio y, además, el id guardado en
 * el evento, la persona invitada o su nombre al final del título
 * ("Visita … — Nombre", como lo arma createCalendarEvent). Función pura.
 */
export function esEventoDeReserva(ev: EventoCalendario, r: { id: string; email: string | null; nombre: string | null; fecha: Date }): boolean {
    if (ev.bookingId) return ev.bookingId === r.id
    if (Math.abs(ev.start - r.fecha.getTime()) > 60 * 1000) return false
    const correo = (r.email || '').trim().toLowerCase()
    if (correo && ev.attendees.includes(correo)) return true
    const nombre = (r.nombre || '').trim().toLowerCase()
    return Boolean(nombre) && ev.summary.startsWith('visita') && ev.summary.endsWith(`— ${nombre}`)
}

/** Separa los eventos en visitas de la web (ya contadas por la reserva) y lo anotado a mano. Función pura. */
export function eventosManuales(eventos: EventoCalendario[], reservas: FilaReserva[]): Intervalo[] {
    return eventos
        .filter(ev => !reservas.some(r => esEventoDeReserva(ev, r)))
        .map(ev => ({ start: ev.start, end: ev.end }))
}

function aVisitas(reservas: FilaReserva[]): VisitaOcupada[] {
    return reservas.map(r => ({
        bookingId: r.id,
        asesor: r.asesor && ASESORES_VISITA.includes(r.asesor) ? r.asesor : null,
        start: new Date(r.fecha).getTime(),
        end: new Date(r.fecha).getTime() + SLOT_MINUTES * 60 * 1000,
    }))
}

/** Ocupación de todo el equipo en la ventana: reservas por asesor + eventos a mano. */
export async function leerOcupacion(timeMin: Date, timeMax: Date): Promise<Ocupacion> {
    const conAsesor = await hayColumnaAsesor()
    const [reservas, eventos] = await Promise.all([reservasEnVentana(timeMin, timeMax, conAsesor), eventosEnVentana(timeMin, timeMax)])
    return {
        manual: eventos ? eventosManuales(eventos, reservas) : [],
        visitas: aVisitas(reservas),
        liveCalendar: Boolean(eventos),
    }
}

/* ── Asignación con la agenda bloqueada ──────────────────────────────── */

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]

async function conteoRueda(tx: Tx): Promise<Record<string, number>> {
    const filas = await tx.$queryRaw<{ asesor: string; n: bigint }[]>`
        SELECT asesor, COUNT(*)::bigint AS n FROM bookings
         WHERE asesor_motivo = 'rueda' AND status <> 'cancelled'
           AND created_at > now() - interval '60 days'
         GROUP BY asesor`
    return Object.fromEntries(filas.map(f => [f.asesor, Number(f.n)]))
}

/** Asesor de la última reserva de esta persona (últimos 60 días, cancelada o no). */
async function asesorAnterior(tx: Tx, correo: string): Promise<string | null> {
    const filas = await tx.$queryRaw<{ asesor: string }[]>`
        SELECT asesor FROM bookings
         WHERE lower(trim(email)) = ${correo} AND asesor IS NOT NULL
           AND created_at > now() - interval '60 days'
         ORDER BY created_at DESC LIMIT 1`
    const a = filas[0]?.asesor
    return a && ASESORES_VISITA.includes(a) ? a : null
}

/**
 * Toma la hora con la agenda bloqueada: dos personas que agendan a la misma
 * hora al mismo tiempo nunca le caen al mismo asesor. Los eventos a mano del
 * calendario se leen antes (no cambian por una reserva); las reservas se
 * vuelven a leer dentro del bloqueo.
 *
 * `guardar` crea o mueve la reserva dentro de la misma transacción y devuelve
 * su id; acá se le anota el asesor. Devuelve null si a esa hora no queda nadie
 * libre (o, con `soloAsesor`, si ese asesor no está libre).
 */
export async function tomarHora<T extends { id: string }>(params: {
    inicio: Date
    /** Asesor que ya atiende al lead (si es uno de los tres). */
    duenoId?: string | null
    /** Al reprogramar: la reserva que se mueve no se ocupa a sí misma. */
    excluirBookingId?: string | null
    /** Al reprogramar: solo sirve este asesor (el que la tenía o el dueño que la toma). */
    soloAsesor?: string | null
    /**
     * Correo de quien agenda. Sus propias visitas pendientes no ocupan a su
     * asesor (al reagendar se cancelan justo después) y, si el CRM no dio
     * dueño, la visita va al asesor de su última reserva. Sin esto, Jenifer
     * (18-12-2026) reagendó a la misma hora, Marcela figuró ocupada por la
     * reserva que se iba a cancelar y la rueda le pasó la visita a Orlando.
     */
    email?: string | null
    guardar: (tx: Tx) => Promise<T>
}): Promise<{ resultado: T; asesor: string | null; motivo: MotivoAsesor | null } | null> {
    const start = params.inicio.getTime()
    const end = start + SLOT_MINUTES * 60 * 1000
    const ventanaMin = new Date(start - 12 * 60 * 60 * 1000)
    const ventanaMax = new Date(end + 12 * 60 * 60 * 1000)
    const [conAsesor, eventos] = await Promise.all([hayColumnaAsesor(), eventosEnVentana(ventanaMin, ventanaMax)])

    return prisma.$transaction(
        async tx => {
            await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('agenda_visitas'))::text`
            const reservas = await reservasEnVentana(ventanaMin, ventanaMax, conAsesor, tx)
            const correo = (params.email || '').trim().toLowerCase()
            const esPropia = (r: FilaReserva) => Boolean(correo) && (r.email || '').trim().toLowerCase() === correo
            const occ = {
                // Los eventos de sus propias visitas tampoco cuentan como anotados a mano.
                manual: eventos ? eventosManuales(eventos, reservas) : [],
                visitas: aVisitas(reservas.filter(r => !esPropia(r))),
            }
            let libres = asesoresLibres(occ, start, end, params.excluirBookingId)
            let eleccion: { asesor: string; motivo: MotivoAsesor } | null
            if (params.soloAsesor) {
                libres = libres.filter(id => id === params.soloAsesor)
                eleccion = libres.length ? { asesor: params.soloAsesor, motivo: 'crm' } : null
            } else {
                const dueno = params.duenoId || (conAsesor && correo ? await asesorAnterior(tx, correo) : null)
                eleccion = elegirAsesor(libres, dueno, conAsesor ? await conteoRueda(tx) : {})
            }
            if (!eleccion) return null

            const resultado = await params.guardar(tx)
            if (!conAsesor) return { resultado, asesor: null, motivo: null }
            // Al reprogramar se conserva el motivo original (no recuenta en la rueda).
            // Si la toma otro asesor pasa a 'crm': no es una visita que le dio la rueda.
            if (params.soloAsesor) {
                await tx.$executeRaw`UPDATE bookings SET
                    asesor_motivo = CASE WHEN asesor IS NOT NULL AND asesor <> ${eleccion.asesor} THEN 'crm'
                                         ELSE COALESCE(asesor_motivo, 'crm') END,
                    asesor = ${eleccion.asesor} WHERE id = ${resultado.id}`
            } else {
                await tx.$executeRaw`UPDATE bookings SET asesor = ${eleccion.asesor},
                    asesor_motivo = ${eleccion.motivo} WHERE id = ${resultado.id}`
            }
            return { resultado, ...eleccion }
        },
        { timeout: 15_000, maxWait: 10_000 }
    )
}

/** Asesor guardado en una reserva (null si no tiene o falta la columna). */
export async function asesorDeReserva(bookingId: string | null | undefined): Promise<string | null> {
    if (!bookingId || !(await hayColumnaAsesor())) return null
    const filas = await prisma.$queryRaw<{ asesor: string | null }[]>`SELECT asesor FROM bookings WHERE id = ${bookingId}`
    const a = filas[0]?.asesor
    return a && ASESORES_VISITA.includes(a) ? a : null
}

/* ── Dueño del lead, según el CRM ────────────────────────────────────── */

/**
 * Pregunta al CRM si la persona ya es lead de Marcela, Orlando o Bárbara. Con
 * timeout corto: si el CRM no responde, la visita va a la rueda y el lead
 * sigue siendo de quien era si su asesor estaba libre. Si estaba ocupado, el
 * lead pasa a quien hace la visita (CRM: duenoConVisita, 23-12-2026).
 */
export async function duenoDelLead(email?: string | null, celular?: string | null): Promise<string | null> {
    const clave = process.env.CRM_API_KEY
    if (!clave || (!email && !celular)) return null
    const base = new URL(process.env.CRM_WEBHOOK_URL || 'https://crm.aliminlomasdelmar.com/api/leads').origin
    try {
        const res = await fetch(`${base}/api/visitas/dueno`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-crm-api-key': clave },
            body: JSON.stringify({ email: email || null, celular: celular || null }),
            signal: AbortSignal.timeout(4000),
            cache: 'no-store',
        })
        if (!res.ok) return null
        const datos = await res.json().catch(() => ({}))
        return typeof datos?.asesorId === 'string' && ASESORES_VISITA.includes(datos.asesorId) ? datos.asesorId : null
    } catch (error) {
        console.error('[agenda] El CRM no respondió quién es el dueño del lead:', error)
        return null
    }
}
