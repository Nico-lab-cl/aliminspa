/**
 * Disponibilidad real de la agenda.
 *
 * `booking-rules.ts` responde "¿este bloque cabe en el horario de atención y
 * respeta la brecha de 24 horas?". Este módulo agrega "¿queda algún asesor
 * libre a esa hora?" (ver asesores-visita.ts): cada asesor tiene su hora, y lo
 * anotado a mano en el Google Calendar del equipo ocupa a quien nombra el título.
 */

import { asesoresLibres, leerOcupacion } from './asesores-visita'
import {
    CalendarDate,
    SLOT_MINUTES,
    formatCalendarDate,
    getBookableSlots,
    toChileInstant,
    toCalendarDateInChile,
} from './booking-rules'

export { SLOT_MINUTES }

export interface DayAvailability {
    /** "YYYY-MM-DD" */
    date: string
    /** Horas realmente agendables, ej. ["16:00", "18:00"] */
    slots: string[]
}

export interface AvailabilityResult {
    days: DayAvailability[]
    /**
     * false cuando no se pudo leer el calendario. Los bloques siguen siendo
     * válidos según las reglas de horario y las reservas por asesor, pero no
     * están contrastados contra lo anotado a mano: el front lo avisa.
     */
    liveCalendar: boolean
}

/** Suma días a una fecha de calendario sin arrastrar zonas horarias. */
export function addDays(d: CalendarDate, n: number): CalendarDate {
    const at = new Date(Date.UTC(d.year, d.month - 1, d.day + n))
    return { year: at.getUTCFullYear(), month: at.getUTCMonth() + 1, day: at.getUTCDate() }
}

/**
 * Bloques agendables por día para una ventana que arranca en `from`.
 *
 * Una sola lectura del calendario y de las reservas cubre toda la ventana.
 */
export async function getAvailability(
    from: CalendarDate,
    dayCount: number,
    now: Date = new Date()
): Promise<AvailabilityResult> {
    const candidates: DayAvailability[] = []

    for (let i = 0; i < dayCount; i++) {
        const day = addDays(from, i)
        const slots = getBookableSlots(day, now)
        if (slots.length > 0) {
            candidates.push({ date: formatCalendarDate(day), slots })
        }
    }

    if (candidates.length === 0) {
        return { days: [], liveCalendar: true }
    }

    const occ = await leerOcupacion(toChileInstant(from, 0), toChileInstant(addDays(from, dayCount), 0))

    const days = candidates
        .map(({ date, slots }) => ({
            date,
            slots: slots.filter(slot => {
                const { start, end } = bloque(date, slot)
                return asesoresLibres(occ, start, end).length > 0
            }),
        }))
        .filter(d => d.slots.length > 0)

    return { days, liveCalendar: occ.liveCalendar }
}

/** Inicio y fin (ms) del bloque de una hora que empieza en `slot`. */
export function bloque(date: string, slot: string): { start: number; end: number } {
    const [year, month, day] = date.split('-').map(Number)
    const start = toChileInstant({ year, month, day }, Number(slot.split(':')[0])).getTime()
    return { start, end: start + SLOT_MINUTES * 60 * 1000 }
}

/** Primer día con bloques realmente libres, mirando `dayCount` días hacia adelante. */
export async function firstFreeDate(
    dayCount = 21,
    now: Date = new Date()
): Promise<string | null> {
    const { days } = await getAvailability(toCalendarDateInChile(now), dayCount, now)
    return days[0]?.date ?? null
}
