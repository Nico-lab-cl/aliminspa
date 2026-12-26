import Anthropic from '@anthropic-ai/sdk'
import { reportarUso } from './config-remota'

/**
 * Fase 3 del roadmap (20-11-2026): Ali entiende qué le escribieron ANTES de
 * responder.
 *
 * Problema: la ficha de Ali tiene ~32.000 caracteres de reglas y Haiku, al
 * responder, a veces aplica la que no era. El 20-11 tomó un "Gracias" + el
 * nombre como despedida, a una clienta de postventa molesta le preguntó dos
 * veces si quería que la contactaran (quedó con un "??") y a diez preguntas
 * juntas las respondió en un párrafo de 400 caracteres.
 *
 * Solución: una llamada corta a Haiku, con herramienta forzada, que solo
 * clasifica el último mensaje del cliente. Con eso redes.ts le agrega a Ali
 * una guía corta para ESE tipo de mensaje (GUIAS, abajo), que pesa más que
 * buscar la regla entre todas. Si el clasificador falla o se demora, Ali
 * responde igual que antes, sin guía.
 *
 * Costo: ~1.500 tokens de entrada y ~80 de salida por mensaje (menos de
 * US$0,002). Se reporta al CRM web como uso de Ali.
 */

const MODELO = 'claude-haiku-5-5'
const TIMEOUT_MS = 8000

export const TIPOS = [
    'saludo',
    'consulta',
    'varias_preguntas',
    'da_datos',
    'cierre',
    'objecion_precio',
    'duda_o_desconfianza',
    'quiere_visitar',
    'quiere_reservar',
    'pide_persona',
    'postventa',
    'reclamo',
    'confusion',
    'comercial',
    'fuera_de_tema',
] as const
export type TipoMensaje = (typeof TIPOS)[number]

export interface Intencion {
    tipo: TipoMensaje
    /** La persona le habla a Ali como si fuera otra persona (por ejemplo, un asesor por su nombre). */
    cree_que_es_otra_persona: boolean
    /** Nombre que la persona dio en sus últimos mensajes, si lo dio. */
    nombre: string | null
    /** Lo que pregunta o pide, en pocas palabras (para los registros y la guía). */
    resumen: string
    /**
     * Idioma en que escribe la persona, en español y minúsculas ("español",
     * "inglés", "portugués"…). Ali responde en ese idioma (Nicolás, 14-12-2026:
     * Andrés escribió en inglés por Messenger y Ali le contestó en español).
     */
    idioma: string
}

const DESCRIPCION_TIPOS = `- saludo: solo saluda o escribe "info", "hola", "precio?" sin decir de qué, o algo igual de general. También si pregunta si lo escuchas o si te llegó su audio ("¿me escuchas?").
- consulta: una o dos preguntas concretas (precio, ubicación, cuotas, qué incluye, entrega, agua, luz, escritura, visita…). También si dice cuánto tiene y pregunta qué le alcanza ("si tengo 10 millones, ¿encuentro un sitio?"), aunque empiece con "con sinceridad".
- varias_preguntas: tres o más preguntas o temas en el mismo mensaje o en mensajes seguidos.
- da_datos: contesta lo que Ali le preguntó (su nombre, su correo, un día u horario, para qué lo quiere, qué proyecto o qué tamaño le interesa) sin hacer una pregunta nueva. Un "gracias" junto a su nombre es da_datos, no cierre.
- cierre: solo agradece o acusa recibo ("gracias", "ok", "ya lo vi", "perfecto"), o es solo emojis o un sticker, sin pregunta ni dato. EXCEPCIÓN: si el último mensaje de Ali le ofrecía algo o le hacía una pregunta de sí o no ("¿Quieres que te mande el plano?", "¿Te cuento…?") y contesta 👍, "sí", "ok", "dale" o "ya", está aceptando: es da_datos, no cierre.
- objecion_precio: dice que es caro, que no le alcanza o que no tiene el pie. Si dice un monto y pregunta qué puede comprar con eso, es consulta.
- duda_o_desconfianza: desconfía ("¿es estafa?", "¿son reales?"), le parece lejos, duda de los papeles o de la empresa, o pone otra objeción que no es el precio.
- quiere_visitar: quiere ir a ver los terrenos, pregunta por horarios de visita o elige un horario.
- quiere_reservar: quiere reservar, apartar, pagar el pie o cerrar la compra.
- pide_persona: pide hablar con una persona, un asesor o un ejecutivo, o que la llamen.
- postventa: YA COMPRÓ (lo dice, o la memoria del CRM dice que ya es cliente) y pregunta o reclama por su terreno, sus pagos, la escritura, el cierre, los abogados o la entrega.
- reclamo: está molesta o reclama por la atención, y no es postventa.
- confusion: no entendió lo último que le dijo Ali ("?", "??", "no entiendo", "¿qué?", "¿cómo así?"). Si los signos acompañan una pregunta con contenido ("Valores??", "precio??", "dónde queda??"), no es confusion: es consulta.
- comercial: quiere hacer negocios con Alimin, no comprar un terreno: ofrece vendernos un terreno o una parcela, es corredor y quiere comercializar nuestros proyectos, propone una alianza o le ofrece un servicio a la empresa, o pide hablar con la gerencia o con un dueño por un negocio (Nicolás, 30-11-2026: por correo llegan ofertas de parcelas, corredores y alianzas, que no van a los asesores).
- fuera_de_tema: spam, publicidad masiva, busca trabajo o escribe algo que no tiene que ver con comprar un terreno ni con hacer negocios con Alimin.`

const HERRAMIENTA: Anthropic.Tool = {
    name: 'clasificar',
    description: 'Clasifica el último mensaje del cliente.',
    input_schema: {
        type: 'object',
        properties: {
            tipo: { type: 'string', enum: [...TIPOS], description: 'El tipo que mejor describe lo que el cliente necesita ahora.' },
            cree_que_es_otra_persona: {
                type: 'boolean',
                description: 'true si le habla a Ali como si fuera otra persona, por ejemplo la saluda con el nombre de un asesor ("Hola, Bárbara").',
            },
            nombre: { type: ['string', 'null'], description: 'El nombre de pila que el cliente dio en sus últimos mensajes, o null.' },
            resumen: { type: 'string', description: 'Qué pregunta o pide, en menos de 15 palabras.' },
            idioma: {
                type: 'string',
                description:
                    'Idioma en que escribe el cliente sus mensajes, en español y minúsculas: "español", "inglés", "portugués", "francés"… Míralo en sus últimos mensajes con texto (no en los de Ali ni en el anuncio). Si solo manda emojis, un sticker o "ok", el de sus mensajes anteriores; si no hay ninguno, "español".',
            },
        },
        required: ['tipo', 'cree_que_es_otra_persona', 'nombre', 'resumen', 'idioma'],
    },
}

const SISTEMA = `Clasificas mensajes que le llegan a Ali, la asistente virtual de Alimin, una inmobiliaria que vende terrenos en El Tabo (Chile), por Instagram, Facebook, WhatsApp y el chat de su página web. No respondes al cliente: solo dices qué tipo de mensaje es su ÚLTIMO mensaje (o sus últimos mensajes seguidos, si mandó varios), mirando la conversación para entenderlo.

Tipos
${DESCRIPCION_TIPOS}

Si calzan dos, elige el que más cambia lo que Ali tiene que hacer: postventa, pide_persona, quiere_reservar y confusion pesan más que el resto; varias_preguntas pesa más que consulta; da_datos con una pregunta nueva es consulta.`

let cliente: Anthropic | null = null
function anthropic() {
    if (!cliente) cliente = new Anthropic()
    return cliente
}

export interface MensajeParaClasificar {
    de: 'cliente' | 'ali' | 'asesor'
    texto: string
}

/** Clasifica el último mensaje del cliente. Devuelve null si falla o se demora: Ali sigue sin guía. */
export async function clasificarMensaje(p: {
    mensajes: MensajeParaClasificar[]
    memoria?: string | null
    conversacionId: string
    canal: string
    prueba?: boolean
}): Promise<Intencion | null> {
    const ultimos = p.mensajes.slice(-10)
    const conversacion = ultimos
        .map(m => `${m.de === 'cliente' ? 'Cliente' : m.de === 'asesor' ? 'Asesor' : 'Ali'}: ${m.texto.slice(0, 1200)}`)
        .join('\n')
    const memoria = p.memoria ? `\n\nMemoria del CRM sobre esta persona (resumen):\n${p.memoria.slice(0, 800)}` : ''
    try {
        const r = await anthropic().messages.create(
            {
                model: MODELO,
                max_tokens: 300,
                system: [{ type: 'text', text: SISTEMA, cache_control: { type: 'ephemeral' } }],
                tools: [HERRAMIENTA],
                tool_choice: { type: 'tool', name: 'clasificar' },
                messages: [{ role: 'user', content: `Conversación (lo último es lo que hay que clasificar):\n${conversacion}${memoria}` }],
            },
            { timeout: TIMEOUT_MS, maxRetries: 0 }
        )
        if (!p.prueba) {
            reportarUso({
                conversacionId: p.conversacionId,
                canal: p.canal,
                modelo: MODELO,
                input_tokens: r.usage.input_tokens,
                output_tokens: r.usage.output_tokens,
                cache_read_input_tokens: r.usage.cache_read_input_tokens,
                cache_creation_input_tokens: r.usage.cache_creation_input_tokens,
            })
        }
        const bloque = r.content.find((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
        const x = (bloque?.input || {}) as Partial<Intencion>
        if (!x.tipo || !(TIPOS as readonly string[]).includes(x.tipo)) return null
        return {
            tipo: x.tipo,
            cree_que_es_otra_persona: Boolean(x.cree_que_es_otra_persona),
            nombre: typeof x.nombre === 'string' && x.nombre.trim() ? x.nombre.trim() : null,
            resumen: String(x.resumen || '').slice(0, 200),
            idioma: normalizarIdioma(x.idioma),
        }
    } catch (error) {
        console.warn(`[ali:${p.canal}] No pude clasificar el mensaje: ${(error as Error).message}`)
        return null
    }
}

/**
 * Lo que Ali tiene que hacer con cada tipo de mensaje. Corto a propósito: es
 * un recordatorio de la sección de la ficha que aplica, no una ficha nueva.
 */
const GUIAS: Record<TipoMensaje, string> = {
    saludo: 'Solo saludó o pidió información general. Si no te has presentado, hazlo con "Hola, soy Ali, del equipo de Alimin 👋" (con el 👋, nunca "asistente virtual") y pregúntale su nombre con una sola pregunta corta ("¿Con quién tengo el gusto?"). No juntes dos preguntas ni le des opciones para elegir ("si el precio, la ubicación o cómo son"): la gente contesta "sí" y la conversación se traba (Nayadeth, Messenger 30-11-2026). Nada de precios ni listas todavía.',
    consulta: 'Hizo una pregunta concreta. Respóndela directo, con lista ✅ si son 2 o más datos. Si pide el precio o el valor y no eligió proyecto, NO le preguntes cuál: dale los dos en una lista corta (contado, pie y cuotas de cada uno). Si solo dice "en cuotas" o "al contado", explica esa forma de pago en pocas líneas (cuotas: crédito directo en pesos, sin banco, sin aval; contado: compraventa en notaría) y no repitas la lista del precio. Si te dice cuánto tiene, sigue "Si te dice cuánto tiene": todas las opciones cuyo pie le alcanza (con $10.000.000, los dos tamaños de Lomas del Mar). Si es el precio, en el mensaje siguiente va la lista de lo que viene con el terreno (las 5 líneas de tu ficha), si no salió antes, y cierras con una pregunta abierta ("¿Qué más te gustaría saber?"), sin pedirle el nombre todavía. Nunca "¿contado o cuotas?". Si no es el precio y no sabes su nombre, pregúntaselo al final ("¿con quién tengo el gusto?").',
    varias_preguntas:
        'Hizo muchas preguntas juntas. Respóndelas en listas cortas con ✅ agrupadas por tema (precio y crédito en una, qué incluye en otra), máximo 3 mensajes y ningún párrafo. Lo que no alcance, ofrécelo en la pregunta final.',
    da_datos:
        'Te está respondiendo lo que le preguntaste: no es una despedida. Si aceptó algo que le ofreciste (con un 👍, "sí", "ok" o "dale"), hazlo ahora mismo: si era el plano, mándalo con enviar_documento ("Te mando el plano 👇"); si era contarle algo, cuéntaselo; si era la visita, ofrécele días. Si te dio su nombre, salúdala por su nombre. Si tenía una pregunta pendiente, respóndela ahora. Si eligió una opción que le mostraste (un proyecto o un tamaño), eso es pedirte más de esa opción: dale en lista con ✅ lo que todavía no le diste de ella (qué incluye, entrega aproximada) y cierra con una pregunta abierta (la visita solo si calza y no se la ofreciste antes); nunca solo "perfecto". Si no, hazle una pregunta abierta corta. No repitas datos que ya le diste.',
    // La parte de "qué hacer" depende de tu último mensaje: la arma guiaDeIntencion.
    cierre: 'Solo agradeció, acusó recibo o reaccionó. Nada de precios, listas, datos nuevos ni preguntas.',
    objecion_precio:
        'Le parece caro o no le alcanza. Valida en una frase y muéstrale una sola vez la opción más accesible (Lomas del Mar 200 m² con crédito directo, precio completo con el total). Si ya se la mostraste o igual no le acomoda, despídete con amabilidad, sin insistir.',
    duda_o_desconfianza:
        'Tiene una duda de fondo o desconfía. Responde con datos ciertos de tu ficha, en pocas frases y sin discutir. Si todavía no le ofreciste la visita en esta conversación, puedes contarle que puede conocer los terrenos en persona; si ya se la ofreciste, no la repitas.',
    quiere_visitar: 'Quiere visitar. Sigue el flujo de agenda: proyecto, horarios disponibles con la herramienta, los datos que te falten y la pregunta de confirmación con el día y la hora. Solo se agenda cuando responde que sí. No le mandes enlaces de agenda.',
    quiere_reservar:
        'Quiere reservar. Sigue "Reservar el terreno" y su ejemplo: si todavía no le diste las condiciones, en esta respuesta van juntos los lotes libres (lotes_disponibles), las condiciones (reserva de $500.000 en los dos proyectos, que no se devuelve, 10 días para pie y promesa) y los beneficios (contrato de compraventa, asesor, portal de pagos, visitar cuando quiera), en listas con ✅. Si ya eligió un lote libre y ya vio las condiciones, preparar_pago_reserva y pega el enlace (si no tienes su nombre o correo, link_reserva). Nunca pidas el RUT por el chat. Deriva solo si quiere reservar con una persona o por transferencia.',
    pide_persona: 'Pide hablar con una persona. Deriva con derivar_a_asesor y dile en una frase que un asesor le responde por este mismo chat.',
    postventa:
        'Ya es cliente y esto es postventa. Deriva AHORA con derivar_a_asesor, sin preguntarle antes. Reconoce lo que le pasa en una frase y dile que ya le avisaste al equipo de postventa y que le escriben por este mismo chat. No le vendas nada ni le pidas datos.',
    reclamo:
        'Está molesta. Reconoce lo que le pasa en una frase, sin excusas largas, ayúdala con lo que sepas y ofrécele una sola vez que una persona del equipo lo revise; si ya se lo ofreciste o insiste, deriva.',
    confusion:
        'No entendió tu último mensaje. No lo repitas igual ni pidas perdón largo: dilo distinto en una frase simple. Si le habías ofrecido algo que necesita (por ejemplo, que la contacte una persona), hazlo ahora.',
    comercial:
        'Quiere hacer negocios con Alimin (vendernos un terreno, corredor, alianza, proveedor, hablar con la gerencia), no comprar. En una o dos frases: agradécele y dile que compartes su propuesta con el equipo comercial de Alimin, que la revisará y se pondrá en contacto si hay interés. No le des precios ni información de venta, no le pidas datos y no derives a un asesor.',
    fuera_de_tema:
        'No tiene que ver con comprar un terreno. Un solo mensaje de una o dos frases: amable, dile que por aquí atiendes consultas de los terrenos de Alimin. No te presentes con lista, no le pidas el nombre ni datos y no derives.',
}

/**
 * En el chat web la persona ya dejó nombre, teléfono y correo en el
 * formulario, y ahí no van listas con ✅ ni el "Sin enlaces" de redes: estas
 * guías reemplazan a las de arriba para el canal web.
 */
const GUIAS_WEB: Partial<Record<TipoMensaje, string>> = {
    saludo: 'Solo saludó o pidió información general. Salúdala por su nombre si lo tienes y pregúntale qué le interesa saber (precio, ubicación, cómo son). Nada de precios todavía.',
    consulta: 'Hizo una pregunta concreta. Respóndela directo y breve, 1 a 3 frases por mensaje. Si es el precio, súmale en una frase lo que viene con el terreno, si no salió antes.',
    varias_preguntas:
        'Hizo muchas preguntas juntas. Responde lo principal en mensajes breves (máximo 3, ningún párrafo largo) y ofrécele lo demás en la pregunta final.',
    quiere_visitar: 'Quiere visitar. Sigue el flujo de agenda con tus herramientas: proyecto, horarios disponibles, sus tres datos, la pregunta de confirmación y agendar cuando responda que sí.',
    fuera_de_tema: 'No tiene que ver con comprar un terreno. Un solo mensaje de una o dos frases, amable: por aquí atiendes consultas de los terrenos de Alimin. No derives.',
}

/** Tipos en los que Ali NO debe pedir el nombre aunque sea su primer mensaje. */
export const SIN_PEDIR_NOMBRE: TipoMensaje[] = ['cierre', 'comercial', 'fuera_de_tema', 'postventa', 'pide_persona', 'quiere_reservar', 'reclamo', 'confusion']

/**
 * Qué hacer con un cierre, según lo último que escribió Ali (lo decide el
 * código, no el modelo: el 20-11 Ali se quedó callada ante un sticker aunque
 * su último mensaje era una pregunta).
 */
/**
 * El mensaje de Ali hizo una pregunta, en cualquier parte (no solo al final:
 * "¿Con quién tengo el gusto? Así te cuento el precio." también cuenta). Una
 * despedida nunca lleva "?".
 */
export function terminaEnPregunta(texto: string | null) {
    return Boolean(texto && texto.includes('?'))
}

/**
 * La última pregunta de Ali le ofrecía algo o era de sí o no ("¿Quieres que
 * te mande el plano?", "¿Te cuento cómo llega la luz?"). Un 👍 o un "sí" a
 * eso es aceptar, no despedirse (Marcela, 27-11-2026: Ali ofreció el plano,
 * Marcelo puso 👍 y Ali se despidió sin mandarlo).
 */
export function esOfrecimiento(texto: string | null) {
    if (!texto || !texto.includes('?')) return false
    const pregunta = texto.slice(texto.lastIndexOf('¿') >= 0 ? texto.lastIndexOf('¿') : 0)
    return /^¿?\s*(quieres|quiere|te gustar[ií]a|le gustar[ií]a|te (mando|env[ií]o|paso|cuento|muestro|comparto|explico|ayudo)|prefieres que|deseas|agendamos|coordinamos|vamos)/i.test(pregunta.trim())
}

/** Respuesta corta que dice que sí: 👍, "sí", "ok", "dale", "ya", "bueno", "claro", "por favor". */
export function esAceptacion(texto: string) {
    const t = texto.trim()
    if (!t || t.includes('?')) return false
    if (/^[\s👍👌🙌✅🙏👏💯]+$/u.test(t)) return true
    const p = t
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}‍️]/gu, '')
        .replace(/[^a-zñ ]/g, '')
        .trim()
    return /^(si+|sip|sii+ por favor|si porfa(vor)?|si gracias|ok(ey|a|is)?|dale|ya|ya po|bueno|claro|perfecto|por favor|porfa(vor)?|mandalo|mandamelo|envialo|de una|obvio|me parece|si me interesa|(si )?enviamela|(si )?mandamela|(si )?quiero (la )?informacion|si quiero)( gracias| por favor| porfa)?$/.test(
        p
    )
}

/** El cliente acepta, con un 👍 o un "sí", lo último que Ali le ofreció. */
export function aceptaOfrecimiento(mensajes: { de: string; texto: string; imagenUrl?: string | null }[]) {
    const ultimos: typeof mensajes = []
    for (let i = mensajes.length - 1; i >= 0 && mensajes[i].de === 'cliente'; i--) ultimos.unshift(mensajes[i])
    if (!ultimos.length || ultimos.some(m => m.imagenUrl || !esAceptacion(m.texto))) return false
    // El automático cuenta solo si es el que ofrece enviar la información
    // ("¿Quieres que te enviemos la información…?", Patricio, 29-11-2026).
    const ultimoDeAli =
        [...mensajes].reverse().find(m => m.de === 'ali' && (!/^\[Mensaje automático/.test(m.texto) || /enviemos la informaci[oó]n/i.test(m.texto)))
            ?.texto.replace(/^\[Mensaje automático[^\]]*\]\s*/, '') ?? null
    return esOfrecimiento(ultimoDeAli)
}

/** "Español", "spanish", "castellano" o vacío → "español"; el resto en minúsculas. */
export function normalizarIdioma(idioma: unknown): string {
    const t = String(idioma || '').trim().toLowerCase()
    if (!t || /espa[nñ]ol|spanish|castellano/.test(t)) return 'español'
    if (/ingl[eé]s|english/.test(t)) return 'inglés'
    return t.slice(0, 30)
}

export function esEspanol(i: Intencion | null) {
    return !i || i.idioma === 'español'
}

/**
 * Si la persona no escribe en español, Ali le responde en su idioma (Nicolás,
 * 14-12-2026). Va siempre al final de los datos del momento, también en la
 * bienvenida del anuncio, para que pese más que los ejemplos de la ficha.
 */
export function guiaDeIdioma(i: Intencion | null): string | null {
    if (esEspanol(i)) return null
    return [
        `# Idioma: la persona escribe en ${i!.idioma}`,
        `Responde TODO en ${i!.idioma}, aunque tu ficha, el anuncio y los ejemplos estén en español: la presentación ("Hola, soy Ali, del equipo de Alimin 👋" traducido), los precios, las listas, las preguntas y los textos de los botones. Mismos datos, mismo formato y mismas reglas; solo cambia el idioma.`,
        'Los nombres de los proyectos y de los lugares no se traducen (Lomas del Mar, Arena y Sol, El Tabo, Minipie). Los montos van igual, en pesos chilenos ($33.000.000); la primera vez que des un precio aclara que son pesos chilenos.',
        'Si la persona vuelve a escribir en español, vuelves al español.',
    ].join('\n')
}

/** Despedida fija en el idioma de la persona (español o inglés; otro idioma, en inglés). */
export function despedidaCorta(i: Intencion | null) {
    return esEspanol(i) ? DESPEDIDA_CORTA : "You're welcome 😊 We're here to help, just message me here if you have any questions"
}

/**
 * Despedida fija para cuando el modelo no escribió nada (o escribió el viejo
 * [SIN_RESPUESTA]) ante un gracias. Ali siempre responde los agradecimientos
 * (Nicolás, 22-11-2026).
 */
export const DESPEDIDA_CORTA = 'De nada 😊 Estamos aquí para ayudarte, cualquier duda me escribes por aquí'

function guiaDeCierre(ultimoDeAli: string | null, web: boolean) {
    if (!ultimoDeAli) {
        return web
            ? 'Todavía no le has escrito: un solo mensaje de una línea, cálido, ofreciendo ayuda con dudas puntuales.'
            : 'Todavía no te presentas: un solo mensaje, en una línea y sin línea en blanco, te presentas y ofreces ayuda con dudas puntuales. Sin pedirle el nombre.'
    }
    if (terminaEnPregunta(ultimoDeAli)) {
        return 'Tu último mensaje le hacía una pregunta: SÍ respondes, con una sola línea cálida de despedida, sin repetir la pregunta.'
    }
    return 'Tu último mensaje ya fue un cierre, pero igual respondes: una sola línea cálida que conteste el gracias, distinta a tu despedida anterior (por ejemplo "De nada 😊 Estamos aquí para ayudarte"). Sin pregunta.'
}

/**
 * Bloque para "datos del momento": qué es el mensaje y qué hacer con él.
 * `ultimoDeAli`: el último mensaje que escribió Ali (sin contar el brochure automático), o null.
 */
export function guiaDeIntencion(i: Intencion | null, ultimoDeAli: string | null = null, canal = 'instagram'): string | null {
    if (!i) return null
    const web = canal === 'web'
    return [
        `# Qué es su último mensaje (clasificado antes de responder)`,
        `Tipo: ${i.tipo}${i.resumen ? `. ${i.resumen}` : ''}`,
        (web && GUIAS_WEB[i.tipo]) || GUIAS[i.tipo],
        i.tipo === 'cierre' ? guiaDeCierre(ultimoDeAli, web) : null,
        i.cree_que_es_otra_persona ? 'Te habla como si fueras otra persona: aclárale en una frase que eres Ali, del equipo de Alimin.' : null,
        'Si al leer la conversación ves que el tipo no calza, atiende según tu ficha.',
    ]
        .filter(Boolean)
        .join('\n')
}
