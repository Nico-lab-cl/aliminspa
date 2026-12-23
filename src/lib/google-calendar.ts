import { google } from 'googleapis'

/**
 * Creates a Google Calendar event with Google Meet for a booking.
 * 
 * Requirements:
 * 1. Create a Google Cloud project at https://console.cloud.google.com
 * 2. Enable "Google Calendar API"
 * 3. Create a Service Account and download the JSON key
 * 4. Set environment variables for OAuth2 (Recommended):
 *    - GOOGLE_CALENDAR_ID: bienesraices@aliminspa.cl
 *    - GOOGLE_CLIENT_ID: Your OAuth2 Client ID
 *    - GOOGLE_CLIENT_SECRET: Your OAuth2 Client Secret
 *    - GOOGLE_REFRESH_TOKEN: The offline refresh token
 */

function getCalendarClient() {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

    if (clientId && clientSecret && refreshToken) {
        const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
        oauth2Client.setCredentials({ refresh_token: refreshToken });
        return google.calendar({ version: 'v3', auth: oauth2Client });
    }

    // Fallback to Service Account
    const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, '\n');

    if (!email || !privateKey) {
        console.warn('Google Calendar credentials not configured. Skipping calendar event.');
        return null;
    }

    const auth = new google.auth.JWT({
        email,
        key: privateKey,
        scopes: ['https://www.googleapis.com/auth/calendar'],
    });

    return google.calendar({ version: 'v3', auth });
}

export async function createCalendarEvent(params: {
    nombre: string
    email: string
    celular: string
    proyecto: string
    fecha: string // ISO date string
    hora: string  // "16:00" format
    lote?: string | null
    modalidad?: string | null
    /** Id de la reserva: así la agenda reconoce el evento como visita (asesores-visita.ts). */
    bookingId?: string | null
    /** Asesor a cargo, para que el equipo lo vea en el calendario. */
    asesorNombre?: string | null
}): Promise<{ meetLink: string | null; eventId: string | null }> {
    const calendar = getCalendarClient()
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'

    if (!calendar) {
        return { meetLink: null, eventId: null }
    }

    const { nombre, email, celular, proyecto, fecha, hora, lote, modalidad, bookingId, asesorNombre } = params

    // Build start/end times in Chile timezone
    const [h] = hora.split(':').map(Number)
    const dateObj = new Date(fecha)
    const year = dateObj.getFullYear()
    const month = String(dateObj.getMonth() + 1).padStart(2, '0')
    const day = String(dateObj.getDate()).padStart(2, '0')
    const startTime = `${year}-${month}-${day}T${String(h).padStart(2, '0')}:00:00`
    const endTime = `${year}-${month}-${day}T${String(h + 1).padStart(2, '0')}:00:00`

    try {
        const event = await calendar.events.insert({
            calendarId,
            conferenceDataVersion: 1, // Required to create Google Meet
            sendUpdates: 'all', // Send email invitations to attendees
            requestBody: {
                // El nombre de la persona va al final: eventosDeLaVisita lo busca ahí.
                summary: `Visita ${proyecto}${lote ? ` · ${lote}` : ''}${asesorNombre ? ` (${asesorNombre})` : ''} — ${nombre}`,
                ...(bookingId ? { extendedProperties: { private: { bookingId } } } : {}),
                description: [
                    `🏡 Visita agendada al proyecto ${proyecto}`,
                    ...(lote ? [`📐 Lote elegido en el mapa 3D: ${lote}`] : []),
                    ...(modalidad ? [`🚗 Modalidad: ${modalidad}`] : []),
                    ...(asesorNombre ? [`🧑‍💼 Asesor a cargo: ${asesorNombre}`] : []),
                    ``,
                    `📋 Datos del visitante:`,
                    `• Nombre: ${nombre}`,
                    `• Email: ${email}`,
                    `• Celular: ${celular}`,
                    ``,
                    `📍 Ubicación: El Tabo, Región de Valparaíso, Chile`,
                    ``,
                    `Alimin Inmobiliaria — aliminspa.cl`,
                ].join('\n'),
                location: 'El Tabo, Región de Valparaíso, Chile',
                start: {
                    dateTime: startTime,
                    timeZone: 'America/Santiago',
                },
                end: {
                    dateTime: endTime,
                    timeZone: 'America/Santiago',
                },
                attendees: [
                    // The visitor. Una visita reagendada desde el CRM puede venir sin correo.
                    ...(email ? [{ email, displayName: nombre }] : []),
                    { email: process.env.GOOGLE_CALENDAR_ID || 'bienesraices@aliminspa.cl' }, // The business
                ],
                conferenceData: {
                    createRequest: {
                        requestId: `booking-${Date.now()}`,
                        conferenceSolutionKey: {
                            type: 'hangoutsMeet',
                        },
                    },
                },
                reminders: {
                    useDefault: false,
                    overrides: [
                        { method: 'email', minutes: 60 },    // 1 hour before
                        { method: 'popup', minutes: 30 },    // 30 min before
                        { method: 'email', minutes: 1440 },  // 1 day before
                    ],
                },
            },
        })

        const meetLink = event.data.conferenceData?.entryPoints?.find(
            (ep) => ep.entryPointType === 'video'
        )?.uri || event.data.hangoutLink || null

        return {
            meetLink,
            eventId: event.data.id || null,
        }
    } catch (error: any) {
        console.error('Error creating Google Calendar event:', {
            message: error.message,
            status: error.code,
            errors: error.errors,
        })
        return { meetLink: null, eventId: null }
    }
}

/**
 * Bloques ocupados del calendario del equipo entre dos instantes.
 *
 * Se usa para que el calendario de la web no ofrezca horas en las que el
 * asesor ya tiene algo agendado — venga de la web o lo haya puesto a mano.
 *
 * Devuelve null cuando el calendario no está configurado o la consulta falla.
 * Ese null significa "no sé", y quien llama debe decidir: preferimos mostrar
 * la hora y que el asesor reagende, antes que dejar la agenda en blanco por
 * una caída de Google.
 */
export async function getBusyIntervals(
    timeMin: Date,
    timeMax: Date
): Promise<Array<{ start: number; end: number }> | null> {
    const calendar = getCalendarClient()
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'
    if (!calendar) return null

    try {
        const res = await calendar.freebusy.query({
            requestBody: {
                timeMin: timeMin.toISOString(),
                timeMax: timeMax.toISOString(),
                timeZone: 'America/Santiago',
                items: [{ id: calendarId }],
            },
        })

        const busy = res.data.calendars?.[calendarId]?.busy
        if (!busy) return null

        return busy
            .map(b => ({
                start: b.start ? new Date(b.start).getTime() : NaN,
                end: b.end ? new Date(b.end).getTime() : NaN,
            }))
            .filter(b => Number.isFinite(b.start) && Number.isFinite(b.end))
    } catch (error: any) {
        console.error('Error consultando freebusy de Google Calendar:', {
            message: error.message,
            status: error.code,
        })
        return null
    }
}

/**
 * Borra del calendario del equipo la visita de esta persona a esa hora, para
 * que el bloque vuelva a quedar libre cuando cancela o reagenda (30-11-2026).
 * La reserva no guarda el id del evento: se busca el evento de esa hora que
 * tenga a la persona como invitada. Google le avisa la cancelación por correo.
 * Nunca lanza: si falla, el bloque queda ocupado y el asesor lo libera a mano.
 */
export async function cancelCalendarEvent(email: string, inicio: Date, nombre?: string | null, bookingId?: string | null): Promise<number> {
    const calendar = getCalendarClient()
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'
    if (!calendar) return 0

    try {
        const suyos = await eventosDeLaVisita(calendar, calendarId, email, inicio, nombre, bookingId)
        for (const ev of suyos) {
            if (ev.id) await calendar.events.delete({ calendarId, eventId: ev.id, sendUpdates: 'all' })
        }
        return suyos.length
    } catch (error: any) {
        console.error('Error borrando la visita del Google Calendar:', { message: error.message, status: error.code })
        return 0
    }
}

/**
 * Título y descripción del evento con el asesor a cargo al día (23-12-2026: el
 * dueño del lead puede tomar la visita al reprogramar). Conserva el resto del
 * texto, por si el equipo anotó algo a mano. Función pura.
 */
export function textosConAsesor(
    ev: { summary?: string | null; description?: string | null },
    asesorNombre: string,
    nombres: string[]
): { summary?: string; description?: string } {
    const cambios: { summary?: string; description?: string } = {}
    const titulo = ev.summary || ''
    const corte = titulo.lastIndexOf(' — ')
    if (corte > 0) {
        let inicio = titulo.slice(0, corte)
        for (const n of nombres) if (inicio.endsWith(` (${n})`)) inicio = inicio.slice(0, -` (${n})`.length)
        const nuevo = `${inicio} (${asesorNombre})${titulo.slice(corte)}`
        if (nuevo !== titulo) cambios.summary = nuevo
    }
    const texto = ev.description || ''
    const nuevoTexto = texto.replace(/(Asesor a cargo: )[^\n<]*/, (_t, etiqueta: string) => `${etiqueta}${asesorNombre}`)
    if (nuevoTexto !== texto) cambios.description = nuevoTexto
    return cambios
}

type ClienteCalendario = NonNullable<ReturnType<typeof getCalendarClient>>

/**
 * Eventos del calendario del equipo que son la visita de esta persona a esa
 * hora. Se reconoce por el correo de la persona invitada; si la reserva no
 * tiene correo (visita registrada a mano desde el CRM), por el nombre en el
 * título "Visita … — Nombre".
 *
 * Con `bookingId`, un evento que guarda el id de otra reserva no es de esta
 * visita: Jenifer (18-12-2026) reagendó a la misma hora y, al cancelar la
 * reserva vieja, se borró también el evento de la nueva (mismo correo, misma
 * hora) y Google le avisó que la visita se había cancelado.
 */
async function eventosDeLaVisita(
    calendar: ClienteCalendario,
    calendarId: string,
    email: string,
    inicio: Date,
    nombre?: string | null,
    bookingId?: string | null
) {
    const res = await calendar.events.list({
        calendarId,
        timeMin: new Date(inicio.getTime() - 60 * 1000).toISOString(),
        timeMax: new Date(inicio.getTime() + 60 * 60 * 1000).toISOString(),
        singleEvents: true,
        maxResults: 20,
    })
    const correo = (email || '').trim().toLowerCase()
    const titulo = (nombre || '').trim().toLowerCase()
    return (res.data.items || []).filter(ev => {
        const idEvento = ev.extendedProperties?.private?.bookingId
        if (bookingId && idEvento) return idEvento === bookingId
        if (correo) return (ev.attendees || []).some(a => (a.email || '').toLowerCase() === correo)
        return Boolean(titulo) && (ev.summary || '').toLowerCase().endsWith(`— ${titulo}`)
    })
}

/**
 * Mueve la visita de esta persona a otro día y hora (reagendada por el asesor
 * desde el CRM, 15-12-2026). Edita el evento existente para que a la persona
 * le llegue "invitación actualizada" y no una cancelación más una invitación
 * nueva. Si no encuentra el evento, crea uno.
 * Nunca lanza: devuelve false si no pudo dejar el calendario al día.
 */
export async function moveCalendarEvent(params: {
    nombre: string
    email: string
    celular: string
    proyecto: string
    lote?: string | null
    modalidad?: string | null
    inicioAnterior: Date | null
    /** Reserva que se mueve: así no se toma el evento de otra reserva de la misma persona. */
    bookingId?: string | null
    /** Nuevo instante, en ISO. */
    fecha: string
    /** Día en Chile "YYYY-MM-DD". */
    fechaLocal: string
    hora: string
    /** Quién hace la visita: se actualiza en el título y la descripción. */
    asesorNombre?: string | null
}): Promise<boolean> {
    const calendar = getCalendarClient()
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary'
    if (!calendar) return false

    const h = Number(params.hora.split(':')[0])
    const inicio = `${params.fechaLocal}T${String(h).padStart(2, '0')}:00:00`
    const fin = `${params.fechaLocal}T${String(h + 1).padStart(2, '0')}:00:00`

    try {
        const eventos = params.inicioAnterior
            ? await eventosDeLaVisita(calendar, calendarId, params.email, params.inicioAnterior, params.nombre, params.bookingId)
            : []
        if (eventos[0]?.id) {
            await calendar.events.patch({
                calendarId,
                eventId: eventos[0].id,
                sendUpdates: 'all',
                requestBody: {
                    ...(params.asesorNombre ? textosConAsesor(eventos[0], params.asesorNombre, ['Marcela', 'Orlando', 'Bárbara']) : {}),
                    start: { dateTime: inicio, timeZone: 'America/Santiago' },
                    end: { dateTime: fin, timeZone: 'America/Santiago' },
                },
            })
            // Si había duplicados de la misma visita, que no sigan ocupando la hora vieja.
            for (const ev of eventos.slice(1)) {
                if (ev.id) await calendar.events.delete({ calendarId, eventId: ev.id, sendUpdates: 'none' })
            }
            return true
        }
        const creado = await createCalendarEvent({
            nombre: params.nombre,
            email: params.email,
            celular: params.celular,
            proyecto: params.proyecto,
            fecha: params.fecha,
            hora: params.hora,
            lote: params.lote,
            modalidad: params.modalidad,
            bookingId: params.bookingId,
            asesorNombre: params.asesorNombre,
        })
        return Boolean(creado.eventId)
    } catch (error: any) {
        console.error('Error moviendo la visita en Google Calendar:', { message: error.message, status: error.code })
        return false
    }
}
