/**
 * Una visita existe solo si hay una reserva hecha (Nicolás, 26-12-2026).
 *
 * Verónica (Facebook) eligió el sábado 26 a las 14:00, la reserva nunca se
 * creó y Ali le escribió "Te esperamos mañana a las 14:00". Llegó al terreno y
 * no había nadie. Acá va lo que no puede depender del modelo:
 *   - reconocer un mensaje que da por hecha una visita que no existe, o que
 *     nombra otra hora que la reservada;
 *   - comprobar que la persona aceptó ese día y esa hora antes de agendar.
 *
 * Sin base de datos ni red: se prueba con scripts/probar-visita.mts.
 */

export interface ReservaReal {
    proyecto: string
    /** YYYY-MM-DD, en Chile. */
    fecha: string
    /** HH:00 */
    hora: string
    /** Id del asesor que la acompaña. */
    asesor: string | null
}

export interface EstadoVisita {
    reserva: ReservaReal | null
    /** Visita que un asesor anotó en el CRM y no está en la agenda del sitio. */
    crm: string | null
    /** Tuvo una visita antes. */
    pasada: boolean
    /** No se pudo consultar la agenda: no se confirma nada. */
    error?: boolean
}

export const SIN_VISITA: EstadoVisita = { reserva: null, crm: null, pasada: false }

export interface MensajeVisita {
    de: string
    texto: string
}

const plano = (t: string) =>
    t
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[’`]/g, "'")

const oraciones = (texto: string) => texto.split(/(?<=[.!?…])\s+|\n+|(?=[¿¡])/).filter(s => s.trim())

const DIA = '(?:hoy|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)'

/** Frases que dan una visita por hecha (texto sin tildes y en minúsculas). */
const CONFIRMA: RegExp[] = [
    /\b(te|los|las|le|les) (esperamos|espero|esperaremos|estaremos esperando|estamos esperando|vamos a esperar|va a estar esperando|estara esperando)\b/,
    /\bnos vemos\b/,
    /\b(visita|cita|recorrido)\b[^.?!]{0,70}\b(quedo|queda|esta|sigue)\b[^.?!]{0,25}\b(agendad[oa]|confirmad[oa]|reservad[oa]|programad[oa]|coordinad[oa]|anotad[oa]|list[oa]|en pie)\b/,
    /\b(quedo|queda|quedaste|quedas|quedamos|estas|tienes|tenemos)\b[^.?!]{0,30}\b(agendad|confirmad|programad|coordinad|anotad)[oa]s?\b/,
    /\b(ya )?(te|le) (la |lo )?(agende|programe|anote|deje (agendad|anotad|confirmad|programad)[oa])\b/,
    /\b(agende|programe|confirme) (tu|su|la) (visita|cita)\b/,
    new RegExp(`\\b(te|le) (confirmo|confirmamos)\\b[^.?!]{0,50}\\b(visita|cita|a las|${DIA})\\b`),
    /(?<!\b(con|sin|solo|previa|una) )\b(visita|cita) (agendada|confirmada|programada)\b/,
    /\basesora?\b[^.?!]{0,30}\b(te|le|los|las) (recibe|recibira|va a recibir|espera|esta esperando|estara esperando|acompanara|va a acompanar)\b/,
    new RegExp(`\\b(tu|su|la) (visita|cita)\\b[^.?!]{0,30}\\b(es|sera)\\b (el |este |a las |para )?(${DIA}|\\d)`),
    new RegExp(`\\b(tu|su) (visita|cita) (de|del|para el|para) (${DIA}|\\d)`),
    /\b(visit|appointment|tour)\b[^.?!]{0,40}\b(is|has been|is all)\b[^.?!]{0,15}\b(booked|scheduled|confirmed|set)\b/,
    /\b(see you (on|tomorrow|today|at|there|then)|we('ll| will) be (waiting|expecting)|look forward to (seeing|meeting|welcoming) you|i('ve| have) (booked|scheduled))\b/,
    /\bvisita\b[^.?!]{0,30}\b(ficou|esta) (agendada|marcada|confirmada)\b/,
    /\b(vizit|randevou)\b[^.?!]{0,40}\b(konfime|pwograme)\b/,
]
const YA_PASO = /\b(visita|cita)\b[^.?!]{0,50}\bya paso\b/

/** Lo que va antes de la frase y la deja como algo que todavía no pasa. */
const PENDIENTE_ANTES =
    /\b(para (dejar|que|agendar|coordinar|confirmar|poder)|cuando|apenas|si|una vez|en cuanto|despues de|antes de|todavia no|aun no|no|falta|pendiente|necesito|once|when|if|not|to)\b[^,;]*$/
const PENDIENTE_DESPUES = /^[^,.;]{0,14}\b(cuando|apenas|una vez que|en cuanto|solo si|once|when)\b/
/** El mensaje completo ofrece horas o pide algo que falta: no está confirmando. */
const EN_CAMINO =
    /\?|\b(horas? libres?|horarios?|disponibles?|opciones|me (pasas|dejas|das|confirmas|compartes|falta)|(todavia|aun) no (esta|quedo|queda)|no (esta|quedo) agendad)/
const CONTEXTO_VISITA = /\b(perfecto|listo|genial|excelente|entonces|visita|cita|terreno|lomas|arena|agend|anotad)|✅|👍|📅/

/** Las horas "14:00" que nombra, sin los rangos de atención ("de 9:00 a 19:00"). */
function horasDe(texto: string): number[] {
    const sinRangos = texto.replace(/\b\d{1,2}[:.]\d{2}\s*(hrs?\.?)?\s*(a|y|hasta)\s*(las )?\d{1,2}[:.]\d{2}\b/g, ' ')
    return [...new Set([...sinRangos.matchAll(/(?<![\d.$])\b(\d{1,2})[:.](\d{2})\b(?!\.?\d)/g)].map(m => Number(m[1])).filter(h => h < 24))]
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

/** ¿Nombra un día y hora distintos de los reservados? */
function contradice(oracion: string, r: ReservaReal): boolean {
    const horas = horasDe(oracion)
    if (horas.length && !horas.includes(Number(r.hora.split(':')[0]))) return true
    const [, mes, dia] = r.fecha.split('-').map(Number)
    const fechas = [...oracion.matchAll(new RegExp(`\\b(\\d{1,2}) de (${MESES.join('|')})\\b`, 'g'))]
    return fechas.length > 0 && !fechas.some(f => Number(f[1]) === dia && MESES.indexOf(f[2]) === mes - 1)
}

function afirma(oracion: string, pasada: boolean): boolean {
    if (oracion.includes('?')) return false
    // "La reserva queda confirmada cuando pagas" es de la reserva del lote.
    if (/\b(reserva|pago|pagas|webpay)\b/.test(oracion) && !/\b(visita|cita|esperamos)\b/.test(oracion)) return false
    for (const patron of pasada ? CONFIRMA : [...CONFIRMA, YA_PASO]) {
        const m = patron.exec(oracion)
        if (!m) continue
        const antes = oracion.slice(0, m.index)
        const despues = oracion.slice(m.index + m[0].length)
        // "La visita todavía no está agendada": la negación va dentro de la frase.
        if (/\b(no|sin|not)\b/.test(m[0]) || PENDIENTE_ANTES.test(antes) || PENDIENTE_DESPUES.test(despues)) continue
        // Invitación abierta, sin día ni hora: "Cuando quieras conocerlo, te esperamos".
        if (/^\W*(cuando|si|apenas)\b/.test(antes) && !horasDe(oracion).length && !new RegExp(`\\b${DIA}\\b`).test(oracion)) continue
        return true
    }
    return false
}

const conDiaYHora = (o: string) =>
    CONTEXTO_VISITA.test(o) && horasDe(o).length > 0 && (new RegExp(`\\b${DIA}\\b`).test(o) || /\b\d{1,2} de [a-z]+\b/.test(o))

/** Oraciones del mensaje que dan por hecha una visita que no existe (o a otra hora). */
export function confirmacionesFalsas(texto: string, estado: EstadoVisita, opciones: { derivada?: boolean } = {}): string[] {
    if (!texto.trim() || estado.crm) return []
    const enCamino = EN_CAMINO.test(plano(texto))
    return oraciones(texto).filter(original => {
        const o = plano(original)
        // Red amplia: "Perfecto, el sábado 26 a las 14:00 😊", sin nada pendiente, se lee como confirmado.
        const pareceHecha = afirma(o, estado.pasada) || (!enCamino && !opciones.derivada && conDiaYHora(o))
        if (!pareceHecha) return false
        return estado.reserva ? contradice(o, estado.reserva) : true
    })
}

/** Lo que se le pide al modelo cuando su borrador confirma algo que no existe. */
export function correccionDeVisita(falsas: string[], estado: EstadoVisita): string {
    const citas = falsas.map(f => `"${f.trim()}"`).join(' y ')
    if (estado.reserva) {
        return `Das por hecha una visita que no es la reservada (${citas}). La única reserva que existe es ${estado.reserva.proyecto}, ${estado.reserva.fecha} a las ${estado.reserva.hora}. Nombra esa, o dile que el cambio todavía no está hecho.`
    }
    return `Le das por hecha una visita que NO EXISTE (${citas}): no hay ninguna reserva a su nombre y si va, no la espera nadie. No le digas que la esperan, que quedó agendada ni que un asesor la recibe. Si ya eligió día y hora y tienes sus tres datos válidos, hazle la pregunta de confirmación ("¿Te confirmo la visita a … el … a las …?"). Si te falta un dato, pídeselo y dile que la visita todavía no está agendada. Si es en menos de 24 horas, si cree que ya tiene una visita o si dice que está en el terreno, llama a derivar_a_asesor y dile que avisaste a un asesor.`
}

/** Último recurso: saca las oraciones falsas y dice la verdad. */
export function sinConfirmacionFalsa(texto: string, falsas: string[], cierre: string): string {
    let limpio = texto
    for (const f of falsas) limpio = limpio.replace(f, '')
    limpio = limpio
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    // Si solo quedan emojis o signos, no se manda.
    if (!/\p{L}{3,}/u.test(limpio)) limpio = ''
    return [limpio, cierre].filter(Boolean).join('\n\n')
}

/* ── Aceptación ──────────────────────────────────────────────────────── */

const ACEPTA =
    /\b(si+|sip|ok(ey|a|is|i)?|dale|perfecto|confirm\w*|listo|ya|bueno|claro|de acuerdo|genial|super|excelente|vamos|ahi (estare|estaremos|nos vemos|voy)|me (acomoda|sirve|parece|tinca)|por supuesto|correcto|exacto|esta bien|agendala|agendame|agenda|yes|yeah|sure|sounds good|sim|oui|wi)\b|👍|👌|✅|🙌|💯/u
const NO_ACEPTA =
    /\b(no(?! hay problema| tengo problema| tengo dudas)|cancel\w*|mejor (otro|el|en|a las|despues|mas)|otro dia|otra (hora|fecha)|mas adelante|despues te|te aviso|lo (veo|voy a ver|voy a pensar|pienso|consulto|converso)|tal ?vez|quizas?|depende|a lo mejor|si (puedo|pudiera|alcanzo|llego|me dan)|dejame ver|let me (see|check)|maybe|not)\b/

/** Horas que nombra la persona: "14:00", "a las 2", "14 hrs", "3 pm". */
function horasDelCliente(t: string): number[] {
    const horas = new Set(horasDe(t))
    for (const m of t.matchAll(/\b(?:a las|tipo) (\d{1,2})\b(?![:.]\d)/g)) horas.add(Number(m[1]))
    for (const m of t.matchAll(/\b(\d{1,2}) ?(?:hrs?|horas|pm|am|p\.m|a\.m)\b/g)) horas.add(Number(m[1]))
    return [...horas]
}
const mismaHora = (a: number, b: number) => a === b || a + 12 === b || a === b + 12

export type Aceptacion = { ok: true } | { ok: false; error: string }

/**
 * ¿La persona aceptó ESTE día y ESTA hora? Hace falta que Ali le haya
 * preguntado por una sola hora con su día ("¿Te confirmo la visita a Lomas del
 * Mar el sábado 26 de diciembre a las 14:00?") y que la respuesta sea un sí.
 * `cita` es la frase con que aceptó, copiada por el modelo: tiene que estar en
 * esa respuesta, para que no se la invente.
 */
export function revisarAceptacion(mensajes: MensajeVisita[], fecha: string, hora: number, cita: string): Aceptacion {
    const dia = Number(fecha.split('-')[2])
    const falta = {
        ok: false as const,
        error: 'NO se agendó: la persona todavía no acepta este día y esta hora. Hazle UNA pregunta de confirmación con el proyecto, el día (con su número), la hora como HH:00 y su correo, y espera su respuesta. No digas que la visita quedó agendada.',
    }
    const nombraDia = (t: string) => new RegExp(`(?<![\\d:.$])${dia}(?!\\d|[:.]\\d)`).test(t)
    // Turnos: lo que dijo el equipo y lo que contestó la persona justo después.
    let i = mensajes.length
    while (i > 0) {
        const fin = i
        while (i > 0 && mensajes[i - 1].de === 'cliente') i--
        const respuesta = mensajes.slice(i, fin).map(m => plano(m.texto))
        const finAli = i
        while (i > 0 && mensajes[i - 1].de !== 'cliente') i--
        const pregunta = plano(mensajes.slice(i, finAli).map(m => m.texto).join('\n')).replace(/\S+@\S+|https?:\S+/g, ' ')

        const horas = horasDe(pregunta)
        const pregunto = pregunta.includes('?') && horas.length === 1 && horas[0] === hora && nombraDia(pregunta)
        const junta = respuesta.join('\n')

        // Un "no", una duda u otra hora, dichos en este turno o en uno posterior, anulan el sí.
        if (NO_ACEPTA.test(junta)) return falta
        const otras = horasDelCliente(junta)
        if (otras.length && !otras.some(h => mismaHora(h, hora))) return falta

        if (!pregunto) {
            // Después del sí, Ali solo le pidió un dato que faltaba nombrando la
            // misma hora ("me falta tu nombre, con eso la confirmo el sábado 2 a
            // las 11:00"): el sí sigue valiendo (Janina, 30-12-2026: dijo 👍, dio
            // su nombre, Ali le volvió a preguntar y la visita nunca se creó).
            const mismaCita = horas.length === 1 && horas[0] === hora && nombraDia(pregunta)
            if (horas.length && !mismaCita) return falta // Lo último que le propuso era otra cosa.
            continue
        }
        const citada = plano(cita).trim()
        if (!respuesta.length || !citada || !junta.includes(citada) || !ACEPTA.test(junta)) return falta
        return { ok: true }
    }
    return falta
}
