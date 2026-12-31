import { prisma } from '@/lib/prisma'
import { cancelCalendarEvent, moveCalendarEvent, createCalendarEvent } from '@/lib/google-calendar'
import { addDays, SLOT_MINUTES } from '@/lib/availability'
import { ASESORES_VISITA, NOMBRE_ASESOR, asesorDeReserva, asesoresLibres, leerOcupacion, tomarHora } from '@/lib/asesores-visita'
import {
    CalendarDate,
    esDiaSinVisitas,
    formatCalendarDate,
    getSlotsForDay,
    normalizeHora,
    parseCalendarDate,
    toChileInstant,
    weekdayOf,
} from '@/lib/booking-rules'

/**
 * Visitas movidas por los asesores desde el CRM (15-12-2026).
 *
 * El asesor ve el mismo calendario del equipo que Ali y la web, con las mismas
 * horas (9:00 a 18:00, bloques de 1 h) y los mismos días sin visitas. Lo único
 * distinto: no tiene la brecha de 24 h del cliente, puede mover una visita a
 * hoy o mañana mientras la hora no haya pasado (MARGEN_MIN de margen).
 *
 * Reprogramar edita la misma fila de `bookings` (mismo id): el CRM la sigue
 * reconociendo, la sincronización no la pisa y Ali no la ve como una visita
 * nueva. El evento de Google Calendar se edita, y Google le manda a la persona
 * la invitación actualizada.
 *
 * Agenda por asesor (18-12-2026): la visita no cambia de manos al moverla. El
 * calendario muestra libres solo las horas en que su asesor (bookings.asesor,
 * o el dueño del lead si la reserva es antigua) está libre.
 *
 * Excepción (23-12-2026): si la visita le tocó a otro porque el dueño del lead
 * estaba ocupado, el dueño puede tomarla al reprogramar. El CRM manda
 * nuevoAsesorId y entonces mandan las horas de ese asesor.
 */

/** Minutos mínimos entre ahora y el inicio de la visita para el asesor. */
export const MARGEN_MIN = 30

export type EstadoBloque = 'libre' | 'ocupado' | 'pasado' | 'actual'

export interface DiaAsesor {
    fecha: string
    /** Día sin visitas (24, 25 y 31 de diciembre, 1 de enero). */
    cerrado: boolean
    bloques: Array<{ hora: string; estado: EstadoBloque }>
}

const asesorValido = (id: unknown) => (typeof id === 'string' && ASESORES_VISITA.includes(id) ? id : null)

export async function disponibilidadAsesor(
    desde: CalendarDate,
    dias: number,
    bookingId?: string | null,
    asesorId?: string | null,
    nuevoAsesorId?: string | null,
    ahora: Date = new Date()
): Promise<{ dias: DiaAsesor[]; liveCalendar: boolean; asesorId: string | null }> {
    const actual = bookingId
        ? await prisma.booking.findUnique({ where: { id: bookingId }, select: { fecha: true, status: true } })
        : null
    const inicioActual = actual?.status === 'confirmed' ? actual.fecha.getTime() : null
    const asesor = asesorValido(nuevoAsesorId) || (await asesorDeReserva(bookingId)) || asesorValido(asesorId)

    const occ = await leerOcupacion(toChileInstant(desde, 0), toChileInstant(addDays(desde, dias), 0))
    const limite = ahora.getTime() + MARGEN_MIN * 60 * 1000

    const resultado: DiaAsesor[] = []
    for (let i = 0; i < dias; i++) {
        const dia = addDays(desde, i)
        const cerrado = esDiaSinVisitas(dia)
        const bloques = cerrado
            ? []
            : getSlotsForDay(weekdayOf(dia)).map(hora => {
                  const inicio = toChileInstant(dia, Number(hora.split(':')[0])).getTime()
                  const fin = inicio + SLOT_MINUTES * 60 * 1000
                  const libres = asesoresLibres(occ, inicio, fin, bookingId)
                  let estado: EstadoBloque = 'libre'
                  if (inicioActual !== null && inicioActual === inicio) estado = 'actual'
                  else if (inicio < limite) estado = 'pasado'
                  else if (asesor ? !libres.includes(asesor) : libres.length === 0) estado = 'ocupado'
                  return { hora, estado }
              })
        resultado.push({ fecha: formatCalendarDate(dia), cerrado, bloques })
    }
    return { dias: resultado, liveCalendar: occ.liveCalendar, asesorId: asesor }
}

export interface DatosReprogramar {
    bookingId?: string | null
    nombre: string
    email?: string | null
    celular?: string | null
    proyecto: string
    lote?: string | null
    /** "YYYY-MM-DD", día en Chile. */
    fecha: string
    hora: string
    /** Asesor del lead en el CRM: el de la visita si la reserva no lo tiene guardado. */
    asesorId?: string | null
    /** Asesor que toma la visita al moverla. Sin esto, la visita sigue con quien la tenía. */
    nuevoAsesorId?: string | null
}

export type Resultado =
    | { ok: true; bookingId: string; fecha: string; hora: string; calendario: boolean; creada: boolean }
    | { ok: false; status: number; error: string }

/** Valida que el asesor pueda tomar ese bloque (sin la brecha de 24 h). */
async function validarBloque(dia: CalendarDate | null, hora: string): Promise<string | null> {
    if (!dia || !hora) return 'Fecha u hora inválida.'
    if (esDiaSinVisitas(dia)) return 'Ese día no hay visitas al terreno.'
    if (!getSlotsForDay(weekdayOf(dia)).includes(hora)) return 'Esa hora está fuera del horario de visitas (la primera parte a las 9:00 y la última a las 18:00).'
    const inicio = toChileInstant(dia, Number(hora.split(':')[0]))
    if (inicio.getTime() < Date.now() + MARGEN_MIN * 60 * 1000) return 'Esa hora ya pasó o es demasiado pronto.'
    return null
}

export async function reprogramarVisita(d: DatosReprogramar): Promise<Resultado> {
    const dia = parseCalendarDate(d.fecha)
    const hora = normalizeHora(d.hora)
    const email = (d.email || '').trim().toLowerCase()
    const celular = (d.celular || '').trim()
    const nombre = (d.nombre || '').trim() || 'Cliente'
    if (!d.proyecto) return { ok: false, status: 400, error: 'Falta el proyecto de la visita.' }

    const previa = d.bookingId ? await prisma.booking.findUnique({ where: { id: d.bookingId } }) : null
    const vigente = previa && previa.status === 'confirmed' ? previa : null

    if (dia && vigente) {
        const nuevo = toChileInstant(dia, Number(hora.split(':')[0])).getTime()
        if (vigente.fecha.getTime() === nuevo) {
            return { ok: false, status: 400, error: 'La visita ya está agendada a esa hora.' }
        }
    }
    const problema = await validarBloque(dia, hora)
    if (problema) return { ok: false, status: 409, error: problema }

    const fechaLocal = formatCalendarDate(dia!)
    const instante = toChileInstant(dia!, Number(hora.split(':')[0]))
    const ocupada = (asesor: string | null) =>
        ({
            ok: false as const,
            status: 409,
            error: asesor
                ? `${NOMBRE_ASESOR[asesor]} ya tiene una visita a esa hora. Elige otra.`
                : 'Esa hora ya está ocupada en la agenda. Elige otra.',
        })

    if (vigente) {
        const asesor = asesorValido(d.nuevoAsesorId) || (await asesorDeReserva(vigente.id)) || asesorValido(d.asesorId)
        const toma = await tomarHora({
            inicio: instante,
            excluirBookingId: vigente.id,
            soloAsesor: asesor,
            guardar: tx => tx.booking.update({ where: { id: vigente.id }, data: { fecha: instante, hora } }),
        })
        if (!toma) return ocupada(asesor)
        const calendario = await moveCalendarEvent({
            nombre: vigente.nombre,
            email: vigente.email,
            celular: vigente.celular,
            proyecto: vigente.proyecto,
            lote: vigente.lote,
            modalidad: vigente.modalidad,
            inicioAnterior: vigente.fecha,
            bookingId: vigente.id,
            fecha: instante.toISOString(),
            fechaLocal,
            hora,
            asesorNombre: toma.asesor ? NOMBRE_ASESOR[toma.asesor] : null,
        })
        return { ok: true, bookingId: vigente.id, fecha: fechaLocal, hora, calendario, creada: false }
    }

    // La visita no estaba en el sitio (la registró el asesor a mano) o la
    // reserva ya se había cancelado: se crea una para que bloquee la hora, a
    // nombre del asesor del lead.
    const asesor = asesorValido(d.nuevoAsesorId) || asesorValido(d.asesorId)
    const toma = await tomarHora({
        inicio: instante,
        soloAsesor: asesor,
        guardar: tx =>
            tx.booking.create({
                data: {
                    nombre,
                    email,
                    celular,
                    proyecto: d.proyecto,
                    fecha: instante,
                    hora,
                    lote: d.lote?.trim() || null,
                    modalidad: 'Visita en terreno, El Tabo',
                    status: 'confirmed',
                },
            }),
    })
    if (!toma) return ocupada(asesor)
    const nueva = toma.resultado
    const evento = await createCalendarEvent({
        nombre,
        email,
        celular,
        proyecto: d.proyecto,
        fecha: instante.toISOString(),
        hora,
        lote: nueva.lote,
        modalidad: nueva.modalidad,
        bookingId: nueva.id,
        asesorNombre: toma.asesor ? NOMBRE_ASESOR[toma.asesor] : null,
    })
    return { ok: true, bookingId: nueva.id, fecha: fechaLocal, hora, calendario: Boolean(evento.eventId), creada: true }
}

/** Cancela la visita: la reserva queda "cancelled" y se libera la hora del calendario. */
export async function cancelarVisitaCrm(bookingId: string): Promise<{ ok: boolean; calendario: boolean; error?: string }> {
    const b = await prisma.booking.findUnique({ where: { id: bookingId } })
    if (!b) return { ok: false, calendario: false, error: 'La reserva no existe en el sitio.' }
    if (b.status !== 'confirmed') return { ok: true, calendario: true }
    await prisma.booking.update({ where: { id: b.id }, data: { status: 'cancelled' } })
    const borrados = await cancelCalendarEvent(b.email, b.fecha, b.nombre, b.id)
    return { ok: true, calendario: borrados > 0 }
}
