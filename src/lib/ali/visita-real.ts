import { prisma } from '@/lib/prisma'
import { SITE } from '@/lib/constants'
import { TIMEZONE } from '@/lib/booking-rules'
import { asesorDeReserva } from '@/lib/asesores-visita'
import { contactoDeAsesor } from '@/lib/whatsapp-asesores'
import type { CanalAli } from './herramientas'
import { SIN_VISITA, type EstadoVisita, type MensajeVisita, type ReservaReal } from './visita-guardia'

/**
 * La visita que la persona tiene DE VERDAD (Nicolás, 26-12-2026): se lee de la
 * tabla de reservas en cada respuesta. Ali no la deduce de la conversación.
 */

/** Una visita que partió hace poco sigue siendo la suya: puede estar en el terreno. */
const EN_CURSO_MS = 3 * 60 * 60 * 1000

/** "Visita agendada a Lomas del Mar el …" en la memoria del CRM (memoriaLead.ts). */
const EN_MEMORIA = /^Visita agendada[^\n]*/m

export async function leerEstadoVisita(p: {
    email: string | null
    telefono: string | null
    memoria?: string | null
    /** Conversación de prueba: no se busca a nadie en la agenda real. */
    prueba?: boolean
    mensajes?: MensajeVisita[]
}): Promise<EstadoVisita> {
    if (p.prueba) {
        // La visita simulada dejó el contacto del asesor en la conversación.
        const agendo = p.mensajes?.some(m => m.de === 'ali' && /\/wa\/\w+\?[^\s]*visita/.test(m.texto))
        return agendo ? { reserva: null, crm: 'Visita agendada en esta conversación de prueba', pasada: false } : { ...SIN_VISITA }
    }
    const crm = p.memoria?.match(EN_MEMORIA)?.[0].trim() ?? null
    const correo = (p.email || '').trim().toLowerCase()
    const celular = (p.telefono || '').replace(/\D/g, '').slice(-8)
    if (!correo && celular.length < 8) return { ...SIN_VISITA, crm }
    try {
        const ids = await prisma.$queryRaw<{ id: string }[]>`
            SELECT id FROM bookings
             WHERE (${correo} <> '' AND lower(trim(email)) = ${correo})
                OR (length(${celular}) = 8 AND right(regexp_replace(celular, '\\D', '', 'g'), 8) = ${celular})
             ORDER BY fecha DESC LIMIT 20`
        // Sin reservas en el sitio, vale la que un asesor anotó a mano en el CRM.
        if (!ids.length) return { ...SIN_VISITA, crm }
        const filas = await prisma.booking.findMany({
            where: { id: { in: ids.map(f => f.id) }, status: 'confirmed' },
            orderBy: { fecha: 'asc' },
        })
        const desde = Date.now() - EN_CURSO_MS
        const vigente = filas.find(b => b.fecha.getTime() > desde)
        return {
            reserva: vigente
                ? {
                      proyecto: vigente.proyecto,
                      fecha: vigente.fecha.toLocaleDateString('en-CA', { timeZone: TIMEZONE }),
                      hora: vigente.hora,
                      asesor: await asesorDeReserva(vigente.id).catch(() => null),
                  }
                : null,
            crm: null,
            pasada: filas.some(b => b.fecha.getTime() <= desde),
        }
    } catch (error) {
        console.error('[ali] No se pudo leer la agenda para saber si tiene visita:', error)
        return { ...SIN_VISITA, crm, error: true }
    }
}

/** Lo que Ali lee en cada respuesta: si la persona tiene visita o no. */
export function textoEstadoVisita(e: EstadoVisita, diaConNombre: (fecha: string) => string): string {
    if (e.reserva) {
        const a = contactoDeAsesor(e.reserva.asesor)
        return [
            `# Visita en el sistema: SÍ tiene una reserva`,
            `${e.reserva.proyecto}, ${diaConNombre(e.reserva.fecha)} (${e.reserva.fecha}) a las ${e.reserva.hora}. Es la única que existe: no confirmes otro día ni otra hora.`,
            a ? `La acompaña ${a.nombre}. Si pide su contacto, dáselo: ${a.telefono} y este enlace, que sale como botón: ${SITE.url}/wa/${a.slug}` : null,
            'Si dice que ya está en el terreno o que no encuentra a nadie, llama a derivar_a_asesor de inmediato.',
        ]
            .filter(Boolean)
            .join('\n')
    }
    if (e.crm) return `# Visita en el sistema: SÍ, la anotó un asesor\n${e.crm}`
    return [
        '# Visita en el sistema: NO TIENE NINGUNA',
        e.error ? 'No se pudo consultar la agenda: no confirmes ninguna visita.' : 'Esto manda sobre lo que se haya dicho en la conversación, aunque tú misma hayas escrito que la esperaban.',
        'No le digas que la esperan, que quedó agendada ni que un asesor la recibe. La única forma de que exista es que agendar_visita responda ok.',
        'Si cree que tiene una visita, si dice que está en el terreno o si quiere ir en menos de 24 horas, llama a derivar_a_asesor (o a agendar_visita con esa hora, que avisa sola), discúlpate si le habías confirmado y dile que ya le avisaste a un asesor.',
    ].join('\n')
}

/**
 * El contacto del asesor que la acompaña, en un mensaje aparte después de
 * agendar. El enlace sale como botón "WhatsApp con <asesor>" en el chat web,
 * Instagram, Messenger y WhatsApp.
 */
export function mensajeContactoAsesor(
    v: ReservaReal,
    dia: string,
    p: { conversacionId: string; canal: CanalAli; espanol?: boolean; prueba?: boolean }
): string | null {
    const a = contactoDeAsesor(v.asesor)
    if (!a) {
        console.error(`[ali] La visita a ${v.proyecto} del ${v.fecha} ${v.hora} quedó sin asesor: no se pudo dar su contacto.`)
        return null
    }
    // En el correo la dirección queda a la vista: va corta.
    if (p.canal === 'correo') {
        return `En la visita lo acompaña ${a.nombre}, del equipo de Alimin. Su WhatsApp es ${a.telefono}, por si necesita algo antes: ${SITE.url}/wa/${a.slug}`
    }
    const q = new URLSearchParams({
        ...(p.prueba ? {} : { c: p.conversacionId }),
        t: `Hola ${a.nombre}, tengo visita agendada a ${v.proyecto} el ${dia} a las ${v.hora}.`,
    })
    const frase =
        p.espanol === false
            ? `${a.nombre}, from the Alimin team, will be with you on your visit 😊 You can message them directly on WhatsApp.`
            : `En la visita te acompaña ${a.nombre}, del equipo de Alimin 😊 Si necesitas algo antes, puedes escribirle directo.`
    return `${frase}\n📱 WhatsApp de ${a.nombre}: ${a.telefono}\n${SITE.url}/wa/${a.slug}?${q.toString()}`
}
