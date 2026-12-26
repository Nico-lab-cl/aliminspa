import type Anthropic from '@anthropic-ai/sdk'
import type { NextRequest } from 'next/server'
import { TIMEZONE } from '@/lib/booking-rules'
import { INSTRUCCIONES_ALI, INSTRUCCIONES_REDES } from './conocimiento'
import { bloqueRemoto, configRemota, herramientasApagadas } from './config-remota'
import {
    HERRAMIENTAS,
    HERRAMIENTA_ENVIAR_DOCUMENTO,
    HERRAMIENTA_GUARDAR_CONTACTO,
    type ContactoAli,
    type ContextoHerramientas,
    diaConNombre,
} from './herramientas'
import { contactoDeLaVisita, correrModelo, partirEnBloques } from './motor'
import { leerEstadoVisita, textoEstadoVisita } from './visita-real'
import { modoCierre } from './cierre'
import { ARENA, LOMAS, lenguajeSimple, mezclaProyectos, separarPorProyecto } from './texto-cliente'
import { aceptaOfrecimiento, clasificarMensaje, despedidaCorta, esAceptacion, esEspanol, guiaDeIdioma, guiaDeIntencion, SIN_PEDIR_NOMBRE, type Intencion } from './intencion'
import type { DocumentoParaEnviar } from './documentos'
import { burbujaConOfertaDeAsesor } from './oferta-asesor'

/**
 * Mensajes para IG/FB. Una línea con ✅ nunca sale sola (va pegada a su
 * título) y un enlace suelto va con la frase de antes: el modelo a veces deja
 * líneas en blanco ahí y se mandaban como mensajes separados (prueba del
 * 12-11-2026). Máximo 3 mensajes, con la pregunta final aparte.
 */
export function burbujasRedes(texto: string) {
    const unidas: string[] = []
    for (const p of partirEnBloques(texto)) {
        const anterior = unidas[unidas.length - 1]
        const pegada = p.startsWith('✅') || /^(lo puedes ver aquí|aquí|acá)?\s*https?:\/\/\S+$/i.test(p)
        if (anterior !== undefined && pegada) {
            unidas[unidas.length - 1] = `${anterior}\n${p}`
        } else {
            unidas.push(p)
        }
    }
    // Nunca Lomas del Mar y Arena y Sol en el mismo mensaje (Patricio, 29 y
    // 30-11-2026): se parte por código, porque el modelo a veces los junta en
    // una sola lista y el tope de 3 mensajes los volvía a unir.
    const burbujas = unidas.flatMap(separarPorProyecto).map(lenguajeSimple)
    const max = burbujas.some(b => LOMAS.test(b)) && burbujas.some(b => ARENA.test(b)) ? 4 : 3
    // Sobran mensajes: se juntan de a pares vecinos, sin mezclar proyectos ni tocar la pregunta final.
    while (burbujas.length > max) {
        let i = 0
        while (i < burbujas.length - 2 && mezclaProyectos(`${burbujas[i]}\n\n${burbujas[i + 1]}`)) i++
        if (i >= burbujas.length - 2) break
        burbujas.splice(i, 2, `${burbujas[i]}\n\n${burbujas[i + 1]}`)
    }
    return burbujas
}

/**
 * Ali en Instagram y Facebook.
 *
 * El CRM móvil recibe el webhook de Meta, arma la conversación y llama a
 * /api/ali/redes; acá corre el mismo motor del chat web (misma ficha, mismas
 * herramientas, misma config aprobada del CRM web) más INSTRUCCIONES_REDES y
 * la herramienta guardar_contacto. No escribe en el CRM: devuelve lo que hay
 * que mandar y los datos que juntó, y el CRM envía, guarda y crea el lead.
 */

export type CanalRedes = 'instagram' | 'facebook' | 'whatsapp' | 'tiktok' | 'correo'

export interface MensajeRedes {
    de: 'cliente' | 'ali' | 'asesor'
    texto: string
    /** URL de la foto que mandó el cliente (adjunto de Meta). */
    imagenUrl?: string | null
}

/**
 * Mensajes que Ali escribe sin que la persona le haya escrito recién
 * (Nicolás, 01-12-2026). Los decide y los manda el CRM móvil:
 *   - seguimiento_1 / seguimiento_2: IG/FB, a las 3 h de su último mensaje
 *     sin respuesta y antes de que se cierre la ventana de 24 h de Meta.
 *   - primer_correo: apenas da su correo en IG/FB, Ali le escribe a
 *     bienesraices@ → su correo, con la información.
 *   - seguimiento_correo_1 / _2: a los 2 y 5 días si no respondió el correo.
 */
export type TareaRedes = 'seguimiento_1' | 'seguimiento_2' | 'primer_correo' | 'seguimiento_correo_1' | 'seguimiento_correo_2'
const TAREAS_CHAT: TareaRedes[] = ['seguimiento_1', 'seguimiento_2']
const TAREAS_CORREO: TareaRedes[] = ['primer_correo', 'seguimiento_correo_1', 'seguimiento_correo_2']

export interface EntradaRedes {
    canal: CanalRedes
    /** Mensaje que Ali escribe por iniciativa propia (seguimiento o correo). Sin tarea, responde al cliente. */
    tarea?: TareaRedes | null
    /** En las tareas de correo: la red donde fue el chat ("instagram", "facebook" o "tiktok"). */
    origen?: 'instagram' | 'facebook' | 'tiktok' | null
    /** En los seguimientos: horas desde el último mensaje de la persona. */
    horasSinRespuesta?: number | null
    conversacionId: string
    via: 'comentario' | 'dm'
    /** Texto de la publicación comentada, si viene de un comentario. */
    publicacion: string | null
    cliente: { nombre: string | null; telefono: string | null; email: string | null }
    mensajes: MensajeRedes[]
    /**
     * Lo que el CRM sabe de la persona antes de esta conversación: ficha del
     * lead, movimientos del pipeline y lo que habló antes aquí y en otros
     * canales (lib/memoriaLead.ts del CRM móvil). Texto para Ali, no para el cliente.
     */
    memoria: string | null
    /** "cierre" si ya llegó a la visita y no reservó (lo decide el CRM móvil). Sin dato, Ali. */
    agente: string | null
}

export interface RespuestaRedes {
    burbujas: string[]
    contacto: ContactoAli | null
    derivacion: { motivo: string; resumen: string } | null
    visita: { proyecto: string; fecha: string; hora: string; resumen?: string | null } | null
    /** La visita que canceló en esta respuesta (cancelar_visita). */
    visitaCancelada?: { proyecto: string; fecha: string; hora: string; motivo: string | null } | null
    /** Archivos que Ali eligió mandar después de sus mensajes (enviar_documento). */
    documentos: DocumentoParaEnviar[]
    /** Respuesta pública bajo el comentario, sin precios (solo vía comentario). */
    publica: string | null
    /**
     * Ali decidió no responder a propósito: la persona solo volvió a agradecer
     * o reaccionar después de que Ali ya se despidió (Marcela, 20-11-2026). El
     * CRM no debe tomarlo como falla.
     */
    silencio: boolean
    /** Qué tipo de mensaje era según el clasificador (Fase 3); null si no se pudo clasificar. */
    intencion: Intencion | null
    /** Solo en primer_correo: el asunto que escribió Ali. */
    asunto?: string | null
    /**
     * Índice de la burbuja donde Ali ofrece un asesor (o deriva porque pidió
     * una persona): ahí el CRM pone el botón de WhatsApp del asesor de la
     * rueda (oferta-asesor.ts, 14-12-2026). Solo Instagram y Facebook.
     */
    ofertaAsesor?: number | null
}

/** Lo que escribe el modelo cuando no corresponde responder. */
const SIN_RESPUESTA = /^\s*\[SIN_RESPUESTA\]\s*$/i

/**
 * Mensaje que es solo una reacción o un cierre: emojis, sticker, 👍 de
 * Messenger o un agradecimiento corto sin pregunta. Sirve para avisarle a Ali
 * que no es un pie para vender (casos de Marcela, 20-11-2026).
 */
export function esSoloReaccion(texto: string) {
    const t = texto.trim()
    if (!t || t.includes('?')) return false
    if (/^(\[sticker\]\s*)+$/i.test(t)) return true
    // Solo emojis (y espacios o signos sueltos).
    const sinEmojis = t.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}‍️\s!.¡,]/gu, '')
    if (!sinEmojis) return true
    const palabras = sinEmojis
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
    return /^(muchas)?(gracias|grx|graciass+)(por(la|tu|el)?(info|informacion|datos?|todo))?(igual)?$|^(ok|oka|okey|okis|listo|perfecto|dale|genial|buenisimo|bacan|yalovi|yaloleí|yalolei|entendido|vale|super)(gracias)?$/.test(
        palabras.replace(/[^a-zñ]/g, '')
    )
}

/* ── Respuesta pública bajo el comentario ────────────────────────────── */

const PUBLICAS = [
    '¡Hola! Te escribimos por interno con toda la información 📩',
    '¡Hola! Revisa tus mensajes, ahí te dejamos todo el detalle 😊',
    '¡Gracias por comentar! Te mandamos la info por mensaje privado 📩',
]

/**
 * Lo que va en público bajo el comentario: SIN precios ni datos, solo que le
 * escribimos por interno (Marcela, 16-11-2026; reemplaza el "digamos los
 * precios como son" del 11-11). Con los valores en el muro la gente no
 * pregunta, la conversación se corta antes de explicar cómo entregamos los
 * proyectos y la publicación pierde comentarios. Los precios van solo por
 * privado.
 */
export function respuestaPublica(): string {
    return PUBLICAS[Math.floor(Math.random() * PUBLICAS.length)]
}

/* ── Correo (bienesraices@aliminspa.cl) ──────────────────────────────── */

/**
 * Ali respondiendo correos de bienesraices@ (Nicolás, 29-11-2026). El tono
 * sale de las 134 respuestas del equipo (análisis del 29-11): saludo según la
 * hora, de usted, corto y "Quedo atento". Lo que no se copia es contestar solo
 * "¿me da su número?": 52 de 69 preguntas concretas quedaron sin respuesta así.
 * La firma ("Ali · Equipo Alimin") la pone el CRM en HTML.
 */
export const INSTRUCCIONES_CORREO = `Canal: correo electrónico. La persona le escribió a bienesraices@aliminspa.cl, muchas veces respondiendo un correo nuestro. Ya tienes su correo: nunca se lo pidas. Lo que escribes es UN correo, no mensajes de chat (esto manda sobre el formato de Instagram y Facebook):
- Empieza con el saludo según la hora de Chile: "Buen día" (hasta las 12:00), "Buenas tardes" (hasta las 20:00) o "Buenas noches", con su nombre si lo sabes ("Buenas tardes, Claudia:").
- En tu primera respuesta de este hilo preséntate en una frase, sin emoji: "Le escribe Ali, del equipo de Alimin." No vuelvas a presentarte.
- Trato de usted, como responde el equipo por correo. Párrafos cortos separados por una línea en blanco. Sin asteriscos, negritas, títulos ni markdown, y sin emojis (solo los ✅ de las listas de tu ficha).
- Responde primero y completo todo lo que preguntó (precio, ubicación, rol, crédito, entrega, visita…). Nunca respondas solo pidiéndole su número.
- Después, una sola invitación al final: agendar la visita o, si prefiere, que le deje su WhatsApp para que un asesor lo contacte.
- Si en su correo viene su teléfono, guárdalo con guardar_contacto, dile que un asesor lo contactará por WhatsApp a la brevedad y responde igual lo que preguntó.
- Termina con "Quedo atento a cualquier consulta." y NO firmes ni pongas tu nombre al final: la firma la agrega el sistema.
- Todo lo demás de Instagram y Facebook vale igual (precios completos, no inventar, derivar si pide una persona), salvo el 👋, el máximo de mensajes, el brochure automático y los comentarios. Si mandas un documento con enviar_documento, va adjunto al correo.`

/** Un solo cuerpo de correo, sin markdown ni una firma escrita por el modelo. */
export function cuerpoDeCorreo(texto: string) {
    let t = texto
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,;:!?]|$)/g, '$1$2')
        .replace(/^#+\s*/gm, '')
        .replace(/👋\s?/g, '')
        .trim()
    // Si igual firmó ("Saludos,\nAli\nEquipo Alimin"), se saca: la firma va aparte.
    t = t.replace(/\n+(saludos( cordiales)?,?\s*\n+)?(—\s*)?ali\b[^\n]*(\n[^\n]*alimin[^\n]*)?\s*$/i, '').trim()
    return t.replace(/\n{3,}/g, '\n\n')
}

/**
 * TikTok (desde el 08-12-2026, Business Messaging API): solo texto, sin
 * botones, y TikTok permite pocos mensajes por conversación (10 cada 48 h
 * desde el último mensaje de la persona). El CRM junta las burbujas si se
 * pasa; acá se le pide a Ali que escriba poco.
 */
export const INSTRUCCIONES_TIKTOK =
    'Aquí los mensajes son solo texto: no hay botones ni archivos adjuntos, así que si mandas una guía o un plano le llega como enlace escrito. TikTok permite pocos mensajes por conversación: escribe respuestas cortas, en pocos mensajes. Todo lo de Instagram y Facebook vale igual aquí, salvo lo del brochure y los comentarios.'

/* ── Seguimientos y correos que Ali escribe por iniciativa propia ──────── */

const RED_NOMBRE = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok' } as const

/** La red del chat para nombrarla en las tareas: la de origen en los correos, si no la del canal. */
const redDeTarea = (e: EntradaRedes) => RED_NOMBRE[e.origen || (e.canal === 'instagram' || e.canal === 'tiktok' ? e.canal : 'facebook')]

/** Cuándo no se escribe: la conversación terminó o ya no le corresponde a Ali. */
const CUANDO_CALLAR =
    'Si ya no corresponde escribirle (se despidió, dijo que no le interesa o que no le escriban, ya agendó la visita y no hay nada pendiente, o la pasaste a un asesor), responde solo [SIN_RESPUESTA].'

/**
 * El último seguimiento, antes de que cierre la ventana de 24 h, va aunque la
 * persona haya dicho "no gracias" o que le parece caro (Nicolás, 07-12-2026,
 * caso Luz: comparó con su parcela de Requínoa y dijo que no). Es la última
 * oportunidad de dejarle la información en su correo. Solo calla si pidió que
 * no le escriban, si se despidió, si reclamó o si ya no le toca a Ali.
 */
const CUANDO_CALLAR_ULTIMO =
    'Responde solo [SIN_RESPUESTA] si pidió que no le escriban o no la contacten, si se despidió, si reclamó o fue grosera, si ya agendó la visita y no hay nada pendiente, o si la pasaste a un asesor. Si solo dijo "no gracias", que no le interesa por ahora o que le parece caro, SÍ escríbele este último mensaje, sin insistir: respeta lo que dijo en pocas palabras (por ejemplo, "Entiendo") y ofrécele dejarle la información en su correo por si más adelante le sirve, sin precios ni argumentos para convencerla.'

function instruccionesDeTarea(entrada: EntradaRedes): string {
    const red = redDeTarea(entrada)
    const horas = entrada.horasSinRespuesta
    switch (entrada.tarea) {
        case 'seguimiento_1':
            return `# Tarea: seguimiento
La persona no responde tu último mensaje${horas ? ` hace unas ${horas} horas` : ''} y la conversación quedó a medias. Escríbele UN solo mensaje corto (una o dos líneas) para retomarla: nombra lo último que conversaron o lo que te preguntó (el proyecto, el precio, la visita) y termina con una pregunta simple, fácil de contestar.
- No repitas información que ya le diste: nada de listas ni precios de nuevo.
- No te vuelvas a presentar, no pidas disculpas por escribir y no la presiones.
- Mismo trato que en el chat.
${CUANDO_CALLAR}`
        case 'seguimiento_2':
            return `# Tarea: último seguimiento por este chat
La persona no responde tu último mensaje; en pocas horas ya no vamos a poder escribirle por ${red}. Escríbele UN mensaje corto y amable (una o dos líneas).
${entrada.cliente.email
    ? '- Ya tienes su correo: cuéntale que la información le queda en su correo para revisarla con calma y ofrécele agendar la visita, con una pregunta simple.'
    : '- No tienes su correo: ofrécele seguir por correo. Pídele su correo para enviarle la información del proyecto que le interesa (la guía con los precios y las formas de pago), en una sola pregunta. Si te lo da, guárdalo con guardar_contacto.'}
- No repitas precios ni listas, no te vuelvas a presentar y no la presiones.
${CUANDO_CALLAR_ULTIMO}`
        case 'primer_correo':
            return `# Tarea: primer correo
La conversación de arriba es el chat de ${red}, donde la persona te dio su correo. Escríbele ahora el primer correo desde bienesraices@aliminspa.cl.
- Orden obligatorio: PRIMERO llama a enviar_documento con la guía de su proyecto, sin escribir nada todavía. Cuando tengas el resultado, escribe el correo COMPLETO en esa última respuesta (asunto y cuerpo enteros): solo se envía lo que escribas al final.
- Es un correo, no un chat: trato de usted, sin emojis y sin preguntas de chat como "¿Qué más te gustaría saber?".
- La primera línea es el asunto, así: "Asunto: Información de Lomas del Mar" (corto, con el proyecto que le interesa; si no está claro, "Asunto: Información de nuestros terrenos en El Tabo"). Después una línea en blanco y el cuerpo.
- Después del saludo, preséntate y di por qué le escribes: "Le escribe Ali, del equipo de Alimin. Le escribo por lo que conversamos por ${red}."
- Dale por escrito la información del proyecto que le interesa (si no está claro, los dos): el precio completo (contado; pie, cuotas y total con crédito), lo que viene con el terreno y la ubicación. Si en el chat quedó una pregunta sin responder, respóndela aquí.
- Manda la guía de ese proyecto con enviar_documento. En el correo va como un botón debajo del texto, no como archivo: nunca digas que va "adjunta"; di "Le dejo abajo el enlace a la guía del proyecto".
- Que se lea como un correo de una persona, no como un folleto (los correos con aspecto de publicidad caen en spam): párrafos cortos, sin ✅ ni ningún emoji (esto manda sobre tu ficha), sin listas salvo una corta con los precios, y sin frases de venta como "sin banco, sin aval y sin evaluación bancaria". No pegues enlaces escritos en el texto salvo aliminspa.cl/agendar-visita.
- Si en el chat ya quedó agendada una visita, no ofrezcas otra: recuérdale el día y la hora. Si no, invítalo a agendarla: puede responder este correo con el día que le acomoda o entrar a aliminspa.cl/agendar-visita.
- Termina con "Quedo atento a cualquier consulta."`
        case 'seguimiento_correo_1':
            return `# Tarea: seguimiento por correo
Hace dos días le enviaste un correo (es tu último mensaje de arriba) y no ha respondido. Escribe un correo corto de seguimiento, que va en el mismo hilo: sin asunto, con el saludo y una o dos frases preguntándole si pudo revisar la información, ofreciéndole resolver sus dudas o agendar la visita (una pregunta simple). No repitas precios ni listas y no te vuelvas a presentar. Termina con "Quedo atento a cualquier consulta."
${CUANDO_CALLAR}`
        case 'seguimiento_correo_2':
            return `# Tarea: último correo de seguimiento
Le escribiste dos correos y no ha respondido. Este es el último: muy corto, cordial y sin presión. Déjale la puerta abierta (si más adelante le interesa conocer el proyecto, puede responder este correo o agendar su visita en aliminspa.cl/agendar-visita). No repitas precios ni listas y no te vuelvas a presentar. Termina con "Quedo atento a cualquier consulta."
${CUANDO_CALLAR}`
        default:
            return ''
    }
}

/** El turno que pide escribir: la tarea no es un mensaje de la persona. */
function avisoInterno(tarea: TareaRedes) {
    const que = TAREAS_CORREO.includes(tarea) ? (tarea === 'primer_correo' ? 'el primer correo' : 'el correo de seguimiento') : 'el mensaje de seguimiento'
    return `[Aviso interno del sistema, no lo escribió la persona: escribe ahora ${que} según "# Tarea" en tus instrucciones.]`
}

/** Datos del momento para una tarea: sin las reglas de "primer mensaje" ni de responder lo último. */
function datosDeTarea(entrada: EntradaRedes) {
    const ahora = new Date().toLocaleString('es-CL', { timeZone: TIMEZONE, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    const hoyISO = new Date().toLocaleDateString('en-CA', { timeZone: TIMEZONE })
    const { nombre, telefono, email } = entrada.cliente
    const red = redDeTarea(entrada)
    return [
        `Ahora en Chile: ${ahora} (hoy es ${hoyISO}).`,
        entrada.canal === 'correo' ? INSTRUCCIONES_CORREO : `Canal: mensaje privado de ${red}.`,
        entrada.publicacion ? `Llegó desde un anuncio o publicación de Meta: "${entrada.publicacion}". Úsalo para saber qué proyecto le interesa.` : null,
        `Datos que ya tienes del cliente: nombre ${nombre || '(no lo sabes)'}, teléfono ${telefono ? 'sí' : 'no'}, correo ${email ? 'sí' : 'no'}. No le pidas datos que ya tienes.`,
        entrada.memoria ? `\n# Memoria del CRM sobre esta persona (solo para ti)\n${entrada.memoria}` : null,
        `\n${instruccionesDeTarea(entrada)}`,
    ]
        .filter(Boolean)
        .join('\n')
}

/** "Asunto: …" de la primera línea del primer correo. */
function separarAsunto(texto: string): { asunto: string | null; cuerpo: string } {
    const m = texto.match(/^\s*\**asunto\**\s*:\s*(.+?)\s*(\n|$)/i)
    if (!m) return { asunto: null, cuerpo: texto }
    const asunto = m[1].replace(/[*"“”]/g, '').trim().slice(0, 120) || null
    return { asunto, cuerpo: texto.slice(m[0].length).trim() }
}

const MAX_MENSAJES = 40
const MAX_TEXTO = 2000
/** Fotos más recientes que ve el modelo; las anteriores van como texto. */
const MAX_FOTOS = 2

const texto = (v: unknown, max = MAX_TEXTO) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Revisa y recorta lo que manda el CRM. Devuelve null si no calza. */
export function validarEntrada(json: unknown): EntradaRedes | null {
    if (!json || typeof json !== 'object') return null
    const j = json as Record<string, unknown>
    if (j.canal !== 'instagram' && j.canal !== 'facebook' && j.canal !== 'whatsapp' && j.canal !== 'tiktok' && j.canal !== 'correo') return null
    if (j.via !== 'comentario' && j.via !== 'dm') return null
    const conversacionId = texto(j.conversacionId, 120)
    if (!conversacionId || !Array.isArray(j.mensajes)) return null

    const c = (j.cliente && typeof j.cliente === 'object' ? j.cliente : {}) as Record<string, unknown>
    const mensajes: MensajeRedes[] = []
    for (const m of j.mensajes.slice(-MAX_MENSAJES)) {
        if (!m || typeof m !== 'object') continue
        const x = m as Record<string, unknown>
        if (x.de !== 'cliente' && x.de !== 'ali' && x.de !== 'asesor') continue
        const t = texto(x.texto)
        const imagenUrl = typeof x.imagenUrl === 'string' && /^https:\/\//.test(x.imagenUrl) ? x.imagenUrl : null
        if (!t && !imagenUrl) continue
        mensajes.push({ de: x.de, texto: t, imagenUrl })
    }
    if (!mensajes.length) return null

    // Una tarea solo vale en su canal: seguimientos en IG/FB, correos en "correo".
    const tarea = typeof j.tarea === 'string' && ([...TAREAS_CHAT, ...TAREAS_CORREO] as string[]).includes(j.tarea) ? (j.tarea as TareaRedes) : null
    if (tarea && TAREAS_CHAT.includes(tarea) && j.canal !== 'instagram' && j.canal !== 'facebook') return null
    if (tarea && TAREAS_CORREO.includes(tarea) && j.canal !== 'correo') return null
    const horas = Number(j.horasSinRespuesta)

    return {
        canal: j.canal,
        tarea,
        origen: j.origen === 'instagram' || j.origen === 'facebook' || j.origen === 'tiktok' ? j.origen : null,
        horasSinRespuesta: Number.isFinite(horas) && horas > 0 ? Math.round(horas) : null,
        via: j.via,
        conversacionId,
        publicacion: texto(j.publicacion, 800) || null,
        cliente: {
            nombre: texto(c.nombre, 80) || null,
            telefono: texto(c.telefono, 25) || null,
            email: texto(c.email, 120) || null,
        },
        mensajes,
        memoria: texto(j.memoria, 8000) || null,
        agente: j.agente === 'cierre' || j.agente === 'cierre_prueba' ? j.agente : null,
    }
}

type FotoBase64 = Anthropic.Base64ImageSource

const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const
/** Límite de la API de Anthropic para una imagen. */
const MAX_BYTES_FOTO = 5 * 1024 * 1024

/**
 * Las fotos del cliente las descarga el sitio y van en base64. Antes iban como
 * URL de Meta y, si Anthropic no podía bajarla (por ejemplo el 👍 de Messenger,
 * que llega como imagen), fallaba la respuesta completa y el cliente quedaba
 * sin respuesta (Tomas Pineda, 16-11-2026). Una foto que no se puede bajar
 * queda como "[El cliente mandó una foto]" y Ali responde igual.
 * Solo se bajan las fotos que todavía no se responden (12-12-2026): las ya
 * respondidas costaban 1.000–1.500 tokens cada una en cada turno.
 */
async function descargarFotos(entrada: EntradaRedes): Promise<Map<number, FotoBase64>> {
    const ultimaRespuesta = entrada.mensajes.map(m => m.de).findLastIndex(de => de !== 'cliente')
    const indices = entrada.mensajes
        .map((m, i) => ({ m, i }))
        .filter(({ m, i }) => i > ultimaRespuesta && m.de === 'cliente' && m.imagenUrl)
        .slice(-MAX_FOTOS)
    const fotos = new Map<number, FotoBase64>()
    await Promise.all(
        indices.map(async ({ m, i }) => {
            try {
                const res = await fetch(m.imagenUrl as string, { signal: AbortSignal.timeout(8000), cache: 'no-store' })
                if (!res.ok) throw new Error(`HTTP ${res.status}`)
                const tipo = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
                if (!(TIPOS_FOTO as readonly string[]).includes(tipo)) throw new Error(`tipo ${tipo || 'desconocido'}`)
                const buf = Buffer.from(await res.arrayBuffer())
                if (!buf.length || buf.length > MAX_BYTES_FOTO) throw new Error(`tamaño ${buf.length}`)
                fotos.set(i, { type: 'base64', media_type: tipo as FotoBase64['media_type'], data: buf.toString('base64') })
            } catch (error) {
                console.error(`[ali:redes] No se pudo bajar una foto de ${entrada.conversacionId}:`, error instanceof Error ? error.message : error)
            }
        })
    )
    return fotos
}

/** Historial en el formato de la API: turnos alternados, la conversación parte con el cliente. */
/** Adjunto que el CRM no sabe describir: en Instagram es casi siempre un anuncio o publicación compartida. */
const ADJUNTO_SIN_CONTENIDO = /^\[(adjunto|archivo|publicaci[oó]n compartida)\]$/i
const ADJUNTO_COMO_ANUNCIO =
    '[El cliente respondió a un anuncio o publicación nuestra (Alimin): no ves cuál. Nunca le digas que no pudiste ver lo que mandó ni le pidas que lo reenvíe. Tómalo como interés: si pide información, dásela de entrada como a quien llega por un anuncio.]'

function historial(entrada: EntradaRedes, fotos: Map<number, FotoBase64>): Anthropic.MessageParam[] {
    const mensajes: Anthropic.MessageParam[] = []
    entrada.mensajes.forEach((m, i) => {
        const rol = m.de === 'cliente' ? 'user' : 'assistant'
        const bloques: Anthropic.ContentBlockParam[] = []
        if (m.de === 'cliente') {
            const foto = fotos.get(i)
            if (foto) {
                bloques.push({ type: 'image', source: foto })
            } else if (m.imagenUrl) {
                bloques.push({ type: 'text', text: '[El cliente mandó una foto]' })
            }
            if (/^\[audio\]$/i.test(m.texto)) {
                bloques.push({ type: 'text', text: '[El cliente mandó un audio]' })
            } else if (ADJUNTO_SIN_CONTENIDO.test(m.texto)) {
                // Instagram manda así la respuesta a un anuncio o a una
                // publicación nuestra (Daniel Curiqueo, 12-12-2026: respondió al
                // anuncio del Minipie y Ali le dijo "No alcancé a ver bien lo que
                // me mandaste").
                bloques.push({ type: 'text', text: ADJUNTO_COMO_ANUNCIO })
            } else if (m.texto && !/^\[imagen\]$/i.test(m.texto)) {
                bloques.push({ type: 'text', text: m.texto })
            }
        } else if (m.texto) {
            // Lo que escribió un asesor queda como turno del equipo, marcado,
            // para que Ali no repita ni contradiga lo que ya se dijo.
            bloques.push({ type: 'text', text: m.de === 'asesor' ? `[Mensaje de un asesor del equipo] ${m.texto}` : m.texto })
        }
        if (!bloques.length) return

        const anterior = mensajes[mensajes.length - 1]
        if (anterior && anterior.role === rol) {
            ;(anterior.content as Anthropic.ContentBlockParam[]).push(...bloques)
        } else {
            mensajes.push({ role: rol, content: bloques })
        }
    })
    while (mensajes.length && mensajes[0].role === 'assistant') mensajes.shift()
    return mensajes
}

/** Contestó que sí (botón "Sí, envíamela", "sí", 👍) al automático "¿Quieres que te enviemos la información…?". */
function aceptaLaInformacion(entrada: EntradaRedes) {
    const ultimoAli = [...entrada.mensajes].reverse().find(m => m.de === 'ali')
    const ultimos: MensajeRedes[] = []
    for (let i = entrada.mensajes.length - 1; i >= 0 && entrada.mensajes[i].de === 'cliente'; i--) ultimos.unshift(entrada.mensajes[i])
    return (
        Boolean(ultimoAli && /^\[Mensaje automático/.test(ultimoAli.texto) && /enviemos la informaci[oó]n/i.test(ultimoAli.texto)) &&
        ultimos.length > 0 &&
        ultimos.every(m => !m.imagenUrl && esAceptacion(m.texto))
    )
}

function datosDelMomento(entrada: EntradaRedes, intencion: Intencion | null) {
    if (entrada.tarea) return datosDeTarea(entrada)
    const ahora = new Date().toLocaleString('es-CL', {
        timeZone: TIMEZONE,
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
    const hoyISO = new Date().toLocaleDateString('en-CA', { timeZone: TIMEZONE })
    const red = entrada.canal === 'instagram' ? 'Instagram' : entrada.canal === 'whatsapp' ? 'WhatsApp' : entrada.canal === 'tiktok' ? 'TikTok' : 'Facebook'
    const { nombre, telefono, email } = entrada.cliente
    const faltan = [!nombre && 'nombre', !telefono && 'teléfono', !email && 'correo'].filter(Boolean)
    // El brochure automático del primer contacto llega marcado: no cuenta como
    // que Ali ya se presentó (Nicolás, 12-11-2026: brochure primero, Ali después).
    const esBrochure = (m: MensajeRedes) => m.de === 'ali' && /^\[Mensaje automático/.test(m.texto)
    const yaMandoBrochure = entrada.mensajes.some(esBrochure)
    const primerMensaje = !entrada.mensajes.some(m => m.de === 'ali' && !esBrochure(m))
    // Lo último que escribió la persona (desde tu último mensaje) es solo una reacción o un gracias.
    const ultimos: MensajeRedes[] = []
    for (let i = entrada.mensajes.length - 1; i >= 0 && entrada.mensajes[i].de === 'cliente'; i--) ultimos.unshift(entrada.mensajes[i])
    // Sin clasificador, el cierre se detecta por código (esSoloReaccion); con él, manda el tipo.
    const acepta = aceptaOfrecimiento(entrada.mensajes)
    const soloReaccion = intencion
        ? intencion.tipo === 'cierre'
        : !acepta && ultimos.length > 0 && ultimos.every(m => !m.imagenUrl && esSoloReaccion(m.texto))
    // El nombre se pide una sola vez (Marcela, 27-11-2026).
    const yaPidioNombre = entrada.mensajes.some(
        m => m.de === 'ali' && /con qui[eé]n tengo el gusto|c[oó]mo te llamas|me (dices|das|compartes) tu nombre|cu[aá]l es tu nombre/i.test(m.texto)
    )
    const ultimoDeAli = [...entrada.mensajes].reverse().find(m => m.de === 'ali' && !esBrochure(m))?.texto ?? null
    // El automático del comentario pregunta "¿Quieres que te enviemos la
    // información…?" con un botón "Sí, envíamela" (Patricio, 29-11-2026). Si
    // contesta que sí, Ali manda la información y el brochure en PDF.
    const ultimoAliCualquiera = [...entrada.mensajes].reverse().find(m => m.de === 'ali')
    const aceptaInfo = aceptaLaInformacion(entrada)
    const textoAuto = ultimoAliCualquiera?.texto ?? ''
    const proyectoAuto = /lomas del mar/i.test(textoAuto) && !/arena y sol/i.test(textoAuto) ? 'Lomas del Mar' : /arena y sol/i.test(textoAuto) && !/lomas del mar/i.test(textoAuto) ? 'Arena y Sol' : null
    // Postventa, fuera de tema, reclamo, etc.: no se le pide el nombre aunque sea el primer mensaje.
    // Por correo el nombre suele venir en el remitente: si ya está, no se pide.
    const pedirNombre = (!intencion || !SIN_PEDIR_NOMBRE.includes(intencion.tipo)) && !(entrada.canal === 'correo' && nombre)
    // Preguntó el precio: el nombre va en la respuesta siguiente, no pegado a los
    // precios (Nicolás, 20-11-2026: muchos se iban después de "¿Con quién tengo el gusto?").
    const preguntaPrecio = ultimos.some(m => /valor|precio|cu[aá]nto (vale|cuesta|sale|cobran)|cuotas?\b|\bpie\b|financ/i.test(m.texto))
    // Llegó por un anuncio de WhatsApp con "Quiero más información" o un
    // saludo: ya pidió información, así que se la da de entrada (Nicolás,
    // 22-11-2026: casi la mitad no respondía el "¿qué te gustaría saber
    // primero?"). Si escribió una pregunta concreta, manda la pregunta.
    // Le ofreció horarios y la persona pregunta otra cosa (la dirección, el
    // agua): Ali le volvía a ofrecer los horarios (Patricio, 29-11-2026).
    const textoCliente = ultimos.map(m => m.texto).join(' ')
    const ofrecioHorariosYCambiaTema =
        Boolean(ultimoDeAli && /\b\d{1,2}:\d{2}\b/.test(ultimoDeAli) && /acomoda|horario|agend/i.test(ultimoDeAli)) &&
        ultimos.length > 0 &&
        !/lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|\b\d{1,2}(:\d{2})?\s*(hrs?|horas?)?\b|hora|agend|visita|ma[nñ]ana|pasado|\bese\b|\besa\b|\bprimer|\bsegund|\bdale\b|^\s*s[ií]\b/i.test(textoCliente)
    // En Instagram y Facebook, lo mismo si su primer mensaje pide información
    // ("me gustaría saber más del proyecto", Verónica, Messenger 29-11-2026:
    // Ali le preguntó qué quería saber cuando ya lo había dicho).
    const pideInfo = ultimos.some(m =>
        /\binfo\b|informaci[oó]n|saber m[aá]s|m[aá]s (detalles|datos)|me interesa|quiero saber|del proyecto|cu[eé]ntame/i.test(m.texto)
    )
    // Clic a Messenger / Instagram Direct desde un anuncio: el CRM manda el
    // título del anuncio en `publicacion` con via "dm" (01-12-2026, Nayadeth:
    // llegó por el anuncio, escribió "hola" y Ali le preguntó qué quería saber).
    // En Instagram, responder a un anuncio a veces llega como un adjunto sin
    // contenido y sin título (Daniel Curiqueo, 12-12-2026): cuenta igual.
    const respondeAnuncio = ultimos.some(m => ADJUNTO_SIN_CONTENIDO.test(m.texto))
    const desdeAnuncio = entrada.canal !== 'correo' && entrada.via === 'dm' && (Boolean(entrada.publicacion) || respondeAnuncio)
    // Contestó "sí" u "ok" a una pregunta que no era de sí o no (le pidió el
    // nombre y qué quería saber): quiere información, no hay que devolverle la
    // pregunta ("Perfecto, escríbeme tu duda", Nayadeth 30-11-2026).
    const siAmbiguo =
        !primerMensaje &&
        !aceptaInfo &&
        !acepta &&
        Boolean(ultimoDeAli && ultimoDeAli.includes('?')) &&
        ultimos.length > 0 &&
        ultimos.every(m => !m.imagenUrl && esAceptacion(m.texto))
    // Si ya pregunta algo concreto ("cuántos metros y a cuánto de la playa",
    // "tiene agua y luz"), no va la bienvenida fija: se responde lo que
    // pregunta, aunque no use signos de pregunta (Antonia, Messenger 30-11-2026:
    // Ali mandó la bienvenida y no respondió lo del agua y la luz).
    const preguntaConcreta =
        (intencion?.tipo === 'varias_preguntas') ||
        ultimos.some(m =>
            /metros|m2|m²|tama[nñ]o|playa|agua|luz|precio|valor|cu[aá]nto|cuota|\bpie\b|ubicaci|d[oó]nde|entrega|\brol\b|escritura|visita|construir|condominio|gastos/i.test(m.texto)
        )
    const bienvenidaAnuncio =
        primerMensaje &&
        !aceptaInfo &&
        entrada.canal !== 'correo' &&
        (entrada.canal === 'whatsapp' ? Boolean(entrada.publicacion) : pideInfo || desdeAnuncio) &&
        !soloReaccion &&
        !preguntaConcreta &&
        (!intencion || intencion.tipo === 'saludo' || (entrada.canal !== 'whatsapp' && intencion.tipo === 'consulta' && pideInfo && (desdeAnuncio || !/\?/.test(ultimos.map(m => m.texto).join(' ')))))
    const primerMensajeNormal = primerMensaje && !bienvenidaAnuncio

    return [
        `Ahora en Chile: ${ahora} (hoy es ${hoyISO}).`,
        entrada.canal === 'correo'
            ? INSTRUCCIONES_CORREO
            : entrada.canal === 'whatsapp'
            ? 'Canal: WhatsApp, al número de Alimin que atiendes tú. Ya tienes su teléfono (es el número desde el que escribe): nunca se lo pidas. Pídele el nombre y después el correo, como dice "Datos de contacto" (con el ofrecimiento del plano). Todo lo de Instagram y Facebook vale igual aquí, salvo lo del brochure y los comentarios.'
            : entrada.canal === 'tiktok'
            ? `Canal: mensaje privado de TikTok. ${INSTRUCCIONES_TIKTOK}`
            : `Canal: mensaje privado de ${red}${entrada.via === 'comentario' ? ', a partir de un comentario en una publicación' : ''}.`,
        entrada.publicacion
            ? entrada.canal === 'correo'
                ? `Correo nuestro al que responde (asunto y comienzo, solo para ti): "${entrada.publicacion}". Si nombra un proyecto, orienta la respuesta a ese proyecto.`
                : entrada.canal === 'whatsapp' || desdeAnuncio
                ? `Llegó desde un anuncio de ${entrada.canal === 'tiktok' ? 'TikTok' : 'Meta'}: "${entrada.publicacion}". Ya mostró interés: úsalo para orientar la conversación hacia ese proyecto.`
                : `Publicación comentada: "${entrada.publicacion}"`
            : null,
        `Datos que ya tienes del cliente: nombre ${nombre || '(no lo sabes)'}, teléfono ${telefono ? 'sí' : 'no'}, correo ${email ? 'sí' : 'no'}.`,
        nombre
            ? 'Ese nombre viene de la ficha del CRM. Si en esta conversación la persona se presentó con otro nombre, usa siempre el que ella te dijo (14-12-2026: a Jaime le dijo "James" porque su correo ya estaba en otra ficha).'
            : null,
        faltan.length ? `Te falta: ${faltan.join(', ')}.` : 'Ya tienes todos sus datos: no se los vuelvas a pedir.',
        !nombre && yaPidioNombre
            ? 'Ya le preguntaste su nombre en esta conversación y no te lo dio: NO se lo vuelvas a preguntar ("¿con quién tengo el gusto?" ni de otra forma). Sigue atendiendo sin nombre.'
            : null,
        acepta && !intencion && !aceptaInfo
            ? 'Su último mensaje (un 👍, "sí", "ok" o "dale") acepta lo que le ofreciste en tu último mensaje: hazlo ahora (si era el plano, mándalo con enviar_documento). No es una despedida.'
            : null,
        siAmbiguo
            ? `Su último mensaje es solo un "sí" u "ok" a una pregunta tuya que no era de sí o no: entiéndelo como que quiere información. Dásela ahora, sin preguntarle de nuevo qué quiere saber: ${entrada.publicacion ? 'del proyecto del anuncio, si lo nombra; si no, ' : ''}si en la conversación ya salió un proyecto, el precio completo de ese proyecto y después lo que viene con el terreno; si no, los dos proyectos, cada uno en su propio mensaje. Cierra con una sola pregunta abierta. Nunca respondas "escríbeme tu duda" ni "Perfecto" a secas (Nayadeth, Messenger 30-11-2026).`
            : null,
        ofrecioHorariosYCambiaTema
            ?'En tu último mensaje le ofreciste horarios para la visita y ahora pregunta otra cosa: responde SOLO lo que pregunta. En este mensaje NO vuelvas a mencionar los horarios, la visita ni le pidas datos, y no cierres con una pregunta sobre la visita (Patricio, 29-11-2026). Cuando ella vuelva a la visita, retomas.'
            : null,
        aceptaInfo
            ? `Aceptó que le enviemos la información (tocó "Sí, envíamela" o dijo que sí al mensaje automático): sigue "Cuando acepta que le enviemos la información" ahora mismo. ${proyectoAuto ? `El mensaje automático era de ${proyectoAuto}: das SOLO ${proyectoAuto} (nada del otro proyecto) y mandas su guía con enviar_documento (${proyectoAuto === "Lomas del Mar" ? "brochure_lomas_del_mar" : "brochure_arena_y_sol"}).` : "El mensaje automático no nombraba un proyecto: das los dos, cada uno en su mensaje, y mandas las dos guías con enviar_documento (brochure_lomas_del_mar y brochure_arena_y_sol)."} Llamar a enviar_documento es obligatorio en esta respuesta. Es una aceptación, no una despedida, y en este mensaje no le pidas el nombre.`
            : yaMandoBrochure
              ? 'Al principio de la conversación salió un mensaje automático: no lo repitas, responde lo que la persona pregunta ahora.'
              : null,
        soloReaccion && !intencion && !aceptaInfo
            ? 'Su último mensaje es solo un agradecimiento, un emoji o un sticker, sin pregunta: sigue la sección "Cuando la persona agradece, cierra o solo reacciona" (nada de precios ni datos nuevos; siempre respondes con una línea cálida, aunque ya te hayas despedido).'
            : null,
        bienvenidaAnuncio
            ? `Es tu primer mensaje y pidió información (o llegó por un anuncio): dásela de entrada, sin preguntarle qué quiere saber (Nicolás, 22-11-2026). Tu primer mensaje empieza SIEMPRE con la presentación, sola en su propio mensaje: "Hola, soy Ali, del equipo de Alimin 👋"${nombre ? ' (con su nombre: "Hola ' + nombre + ', soy Ali…")' : ''}. Después va la información. Si el anuncio, la publicación o la persona nombra un proyecto, va la lista del precio completo de ese proyecto (en Lomas del Mar, los dos tamaños) y después la lista de lo que viene con el terreno, con una línea de ubicación (El Tabo, a 8 o 10 minutos en auto de la playa, a poco más de 1 hora de Santiago). Si no se sabe el proyecto, van los dos, cada uno en su propio mensaje (nunca los dos proyectos en el mismo mensaje, Patricio 29-11-2026), una o dos líneas por proyecto (tamaños, contado y pie, minutos en auto a la playa). Cierra con una sola pregunta abierta, por ejemplo "¿Qué más te gustaría saber?" o "¿Cuál de los dos te interesa más?". No le pidas el nombre ni el correo en este mensaje, y nada de visita todavía.`
            : null,
        !aceptaInfo && primerMensajeNormal && !entrada.memoria && !soloReaccion && pedirNombre && !preguntaPrecio ? 'Es tu primer mensaje en esta conversación: preséntate y pregúntale su nombre.' : null,
        !aceptaInfo && primerMensajeNormal && !entrada.memoria && !soloReaccion && pedirNombre && preguntaPrecio
            ? 'Es tu primer mensaje en esta conversación y te preguntó el precio: preséntate corto y respóndelo. En este mensaje NO le pidas el nombre: cierra con una pregunta abierta ("¿Qué más te gustaría saber?") y pídele el nombre en tu respuesta siguiente.'
            : null,
        !aceptaInfo && primerMensajeNormal && !entrada.memoria && (soloReaccion || !pedirNombre) ? 'Es tu primer mensaje en esta conversación: preséntate corto, sin pedirle el nombre.' : null,
        primerMensaje && entrada.memoria
            ? `Es tu primer mensaje de hoy, pero esta persona ya habló antes con nosotros (mira la memoria abajo). ${nombre ? 'Salúdala por su nombre y no se lo vuelvas a pedir.' : 'Preséntate corto y pregúntale su nombre.'} Retoma desde lo que pregunta ahora.`
            : null,
        entrada.memoria ? `\n# Memoria del CRM sobre esta persona (solo para ti)\n${entrada.memoria}` : null,
        // La guía de "saludo" dice "nada de precios todavía": no aplica a la bienvenida del anuncio.
        intencion && !bienvenidaAnuncio && !aceptaInfo && !siAmbiguo ? `\n${guiaDeIntencion(intencion, ultimoDeAli, entrada.canal)}` : null,
        // Al final y sin condiciones: pesa más que los ejemplos en español de la ficha.
        guiaDeIdioma(intencion) ? `\n${guiaDeIdioma(intencion)}` : null,
    ]
        .filter(Boolean)
        .join('\n')
}

/**
 * Corre a Ali sobre una conversación de redes y devuelve lo que hay que mandar.
 * Con `prueba` (página /probar-ali) la agenda queda simulada y no se reporta
 * uso al CRM web ni se avisa a la Oficina IA.
 */
export async function conversarRedes(
    entrada: EntradaRedes,
    request: NextRequest,
    opciones: { prueba?: boolean } = {}
): Promise<RespuestaRedes> {
    const nombres = HERRAMIENTAS.map(h => h.name)
    const tarea = entrada.tarea ?? null
    // Fase 3: el clasificador corre en paralelo con la config, así casi no suma espera.
    // En una tarea (seguimiento o correo) no hay mensaje nuevo que clasificar.
    const [remota, cierre, estadoVisita, clasificada] = await Promise.all([
        configRemota(),
        modoCierre(entrada.agente, nombres),
        // La visita que tiene de verdad, no la que se conversó (26-12-2026).
        leerEstadoVisita({
            email: entrada.cliente.email,
            telefono: entrada.cliente.telefono,
            memoria: entrada.memoria,
            prueba: opciones.prueba,
            mensajes: entrada.mensajes,
        }),
        tarea
            ? Promise.resolve(null)
            : clasificarMensaje({
                  mensajes: entrada.mensajes.map(m => ({ de: m.de, texto: m.texto || (m.imagenUrl ? '[foto]' : '') })),
                  memoria: entrada.memoria,
                  conversacionId: entrada.conversacionId,
                  canal: entrada.canal,
                  prueba: opciones.prueba,
              }),
    ])
    // Un 👍 o un "sí" a algo que Ali ofreció es aceptarlo, aunque el clasificador
    // lo marque como cierre (Marcela, 27-11-2026).
    const acepta = aceptaOfrecimiento(entrada.mensajes)
    const intencion: Intencion | null =
        clasificada && acepta && clasificada.tipo === 'cierre'
            ? { ...clasificada, tipo: 'da_datos', resumen: 'Acepta, con un 👍 o un sí, lo que Ali le ofreció en su último mensaje' }
            : clasificada
    if (intencion) {
        console.log(
            `[ali${opciones.prueba ? ':prueba' : ''}:${entrada.canal}] mensaje tipo ${intencion.tipo}${intencion.cree_que_es_otra_persona ? ' (cree que es otra persona)' : ''}: ${intencion.resumen}`
        )
    }
    const config = remota?.agente.activo ? remota : null
    const apagadas = [...(config ? herramientasApagadas(config) : []), ...cierre.apagadas]
    // En las tareas, solo lo que esa tarea necesita: la guía en el correo y
    // guardar el correo que pide el último seguimiento del chat.
    const tools = !tarea
        ? [...HERRAMIENTAS.filter(h => !apagadas.includes(h.name)), HERRAMIENTA_GUARDAR_CONTACTO, HERRAMIENTA_ENVIAR_DOCUMENTO]
        : TAREAS_CORREO.includes(tarea)
          ? [HERRAMIENTA_ENVIAR_DOCUMENTO]
          : [HERRAMIENTA_GUARDAR_CONTACTO]
    const extra = config ? bloqueRemoto(config, nombres) : null

    // Redes NO comparte caché con el chat web: las herramientas van primero en
    // el prefijo y acá se suman guardar_contacto y enviar_documento. Igualarlas
    // obligaría a ofrecerle a la web herramientas que no puede usar (vueltas de
    // más y otro comportamiento), así que cada canal paga su escritura.
    // Lo aprobado en el CRM web (extra) queda cubierto por el punto de caché de
    // INSTRUCCIONES_REDES, que va después.
    const system: Anthropic.TextBlockParam[] = [
        { type: 'text', text: INSTRUCCIONES_ALI, cache_control: { type: 'ephemeral' } },
        ...(extra ? [{ type: 'text' as const, text: extra }] : []),
        { type: 'text', text: INSTRUCCIONES_REDES, cache_control: { type: 'ephemeral' } },
        // Si la persona ya llegó a la visita y el Cierre está encendido.
        ...cierre.bloques,
    ]

    const ctx: ContextoHerramientas = {
        cliente: { ...entrada.cliente },
        request,
        derivacion: null,
        canal: entrada.canal,
        contacto: null,
        visita: null,
        estadoVisita,
        mensajes: entrada.mensajes.map(m => ({ de: m.de, texto: m.texto })),
        documentos: [],
        simulacion: Boolean(opciones.prueba) || process.env.ALI_REDES_SIMULACION === 'true',
    }

    const publica = entrada.via === 'comentario' ? respuestaPublica() : null

    const mensajes = historial(entrada, await descargarFotos(entrada))
    if (!mensajes.length) return { burbujas: [], contacto: null, derivacion: null, visita: null, documentos: [], publica, silencio: false, intencion }
    if (tarea) {
        // Lo último es de Ali (nadie le escribió): la API necesita terminar en
        // un turno del usuario, que acá es el aviso interno de la tarea.
        const aviso: Anthropic.TextBlockParam = { type: 'text', text: avisoInterno(tarea) }
        const ultimo = mensajes[mensajes.length - 1]
        if (ultimo.role === 'user') (ultimo.content as Anthropic.ContentBlockParam[]).push(aviso)
        else mensajes.push({ role: 'user', content: [aviso] })
    }

    let final = await correrModelo({
        system,
        momento: `${datosDelMomento(entrada, intencion)}\n\n${textoEstadoVisita(estadoVisita, diaConNombre)}`,
        mensajes,
        tools,
        herramientas: ctx,
        conversacionId: entrada.conversacionId,
        canal: entrada.canal,
        agente: cierre.agente,
        etiquetaConfig: cierre.version ?? config?.version ?? null,
        prueba: opciones.prueba,
        exigePrecio: !tarea && aceptaLaInformacion(entrada),
        esTarea: Boolean(tarea),
    })
    // Ali siempre responde un gracias (Nicolás, 22-11-2026). Si el modelo no
    // escribió nada o escribió el viejo [SIN_RESPUESTA] ante un cierre, sale la
    // despedida fija. Antes ese vacío el CRM lo contaba como falla, reintentaba
    // y avisaba al grupo "Ali no pudo responder después de 2 intentos".
    const quiereCallar = Boolean(final && SIN_RESPUESTA.test(final))
    if (final) final = final.replace(/\[SIN_RESPUESTA\]/gi, '').trim()
    if (tarea) {
        // En una tarea, callar es válido (la conversación ya terminó): no hay
        // despedida de reemplazo, el CRM simplemente no manda nada.
        if (quiereCallar || !final) {
            return { burbujas: [], contacto: ctx.contacto ?? null, derivacion: null, visita: null, documentos: [], publica: null, silencio: true, intencion: null }
        }
        const correo = TAREAS_CORREO.includes(tarea)
        const { asunto, cuerpo } = tarea === 'primer_correo' ? separarAsunto(final) : { asunto: null, cuerpo: final }
        return {
            silencio: false,
            intencion: null,
            asunto,
            burbujas: correo ? [cuerpoDeCorreo(cuerpo)] : burbujasRedes(cuerpo),
            contacto: ctx.contacto ?? null,
            derivacion: null,
            visita: null,
            documentos: correo ? (ctx.documentos ?? []) : [],
            publica: null,
        }
    }
    // Si solo aceptó que le enviemos la información, no hay nada que derivar
    // (Claudia Calderon, Facebook 12-12-2026: tocó "Sí, envíamela", Ali le mandó
    // todo y además derivó con el motivo "Pidió información de Lomas del Mar").
    // Se descarta acá y no sacando la herramienta, para no romper la caché.
    if (ctx.derivacion && aceptaLaInformacion(entrada)) {
        console.log(`[ali:${entrada.canal}] Derivación descartada al aceptar la información: ${ctx.derivacion.motivo}`)
        ctx.derivacion = null
    }
    if (!final && ctx.derivacion)
        final = esEspanol(intencion)
            ? 'Ya le avisé a un asesor y te responde por este mismo chat a la brevedad 🙌'
            : "I've let an advisor know, and they'll reply to you right here in this chat shortly 🙌"
    const ultimoCliente = [...entrada.mensajes].reverse().find(m => m.de === 'cliente')
    const esCierre = intencion
        ? intencion.tipo === 'cierre'
        : !acepta && Boolean(ultimoCliente && !ultimoCliente.imagenUrl && esSoloReaccion(ultimoCliente.texto))
    if (!final && (quiereCallar || esCierre)) final = despedidaCorta(intencion)

    const burbujas = final ? (entrada.canal === 'correo' ? [cuerpoDeCorreo(final)] : burbujasRedes(final)) : []
    const conBotones = entrada.canal === 'instagram' || entrada.canal === 'facebook'
    const ofertaAsesor = conBotones ? burbujaConOfertaDeAsesor(burbujas, ctx.derivacion, intencion) : null
    const contacto = contactoDeLaVisita(ctx, entrada.conversacionId, entrada.canal, intencion)
    if (contacto) {
        if (entrada.canal === 'correo' && burbujas.length) {
            // Antes del "Quedo atento…" con que cierra el correo.
            const parrafos = burbujas[0].split('\n\n')
            const cierra = parrafos.length > 1 && /quedo atent/i.test(parrafos[parrafos.length - 1])
            parrafos.splice(cierra ? parrafos.length - 1 : parrafos.length, 0, contacto)
            burbujas[0] = parrafos.join('\n\n')
        } else {
            burbujas.push(contacto)
        }
    }
    return {
        silencio: false,
        intencion,
        burbujas,
        ofertaAsesor,
        contacto: ctx.contacto ?? null,
        derivacion: ctx.derivacion,
        visita: ctx.visita ?? null,
        visitaCancelada: ctx.visitaCancelada ?? null,
        documentos: ctx.documentos ?? [],
        publica,
    }
}
