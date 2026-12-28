/**
 * Última revisión de lo que Ali va a mandar (20-11-2026).
 *
 * Hay promesas que no se pueden hacer aunque la ficha lo diga claro: Haiku a
 * veces junta dos datos ciertos ("Arena y Sol se entrega antes" + "los roles
 * están asignados") y escribe uno falso ("entrega inmediata, con recepción
 * final y rol propio asignado", revisión semanal del 20-11). Si el texto trae
 * una de estas afirmaciones, motor.ts le pide a Ali que reescriba una vez.
 *
 * Solo frases afirmativas: "todavía no tiene recepción final" o "no es de
 * entrega inmediata" están bien y no se marcan.
 */

interface Regla {
    patron: RegExp
    motivo: string
    /**
     * Libertad y Alegría sí está entregado (Patricio, 11-12-2026): ahí la
     * entrega inmediata, la recepción final y los roles se dicen en presente.
     * Estas reglas no se aplican al mensaje que habla de ese proyecto.
     */
    exceptoLibertad?: boolean
    /**
     * En Arena y Sol la entrega del terreno es inmediata, al firmar la promesa
     * (Marcela y Nicolás, 12-12-2026). Se acepta si el texto habla de Arena y
     * Sol y el mensaje no nombra Lomas del Mar.
     */
    exceptoArena?: boolean
}

/** El párrafo (mensaje) que contiene esa posición del texto. */
function parrafoDe(texto: string, pos: number): string {
    const desde = texto.lastIndexOf('\n\n', pos) + 1
    const hasta = texto.indexOf('\n\n', pos)
    return texto.slice(desde, hasta === -1 ? texto.length : hasta)
}

const LIBERTAD = /libertad y alegr[ií]a/i
const ARENA = /arena y sol/i
const LOMAS = /lomas del mar/i

const REGLAS: Regla[] = [
    {
        patron: /entrega inmediata|inmediata entrega/gi,
        motivo: 'Lomas del Mar no es de entrega inmediata: se entrega por etapas, la etapa 1 entre 2027 y 2028 aproximadamente. La entrega inmediata del terreno es solo de Arena y Sol (al firmar la promesa) y de Libertad y Alegría, cada uno en su propio mensaje.',
        exceptoLibertad: true,
        exceptoArena: true,
    },
    {
        patron: /listos? para (construir|edificar)|construir (de inmediato|altiro|ya mismo)/gi,
        motivo: 'Lomas del Mar y Arena y Sol no están listos para construir: en Arena y Sol falta el permiso de obra (está en tramitación, muy pronto, sin fecha; mientras tanto puede hacer cierre perimetral, reja frontal y fosa) y Lomas del Mar se entrega por etapas. El único listo para construir es Libertad y Alegría, y eso va en su propio mensaje.',
        exceptoLibertad: true,
    },
    {
        patron: /(construir|edificar)[^.!?\n]{0,60}\b50 ?%|\b50 ?%[^.!?\n]{0,40}(construir|edificar)/gi,
        motivo: 'Para construir ya no se exige tener pagado el 50% ni otro porcentaje del terreno (Marcela, 12-12-2026): se construye cuando el proyecto está apto para la entrega.',
    },
    {
        patron: /(tiene|tienen|con|cuenta con|cuentan con|ya está|ya están|obtuvo|obtuvieron)( la)? recepci[oó]n (final|municipal)/gi,
        motivo: 'Lomas del Mar y Arena y Sol no tienen recepción final todavía: la escritura se va a firmar cuando la tengan.',
        exceptoLibertad: true,
    },
    {
        patron: /(ya )?(tiene|tienen|con) (su |sus )?rol(es)? propios?( (inscritos?|asignados?))?|rol propio (inscrito|asignado)|✅\s*rol propio/gi,
        motivo: 'En Lomas del Mar y Arena y Sol el rol propio se dice siempre en futuro: "se van a entregar con rol propio".',
        exceptoLibertad: true,
    },
    {
        // Oferta de verano: "por tiempo limitado" sí se puede decir (Patricio
        // 10-12-2026, aprobado por Nicolás ese día; revierte la regla de la
        // mañana). Lo que sigue prohibido es anunciar una fecha o un plazo que
        // no existe, y "cuota fija": la cuota sube una vez al año.
        patron: /[uú]ltimos d[ií]as de la promo|la promo(ci[oó]n)? (termina|vence|se acaba)|cuotas? fijas?/gi,
        motivo: 'El Minipie no tiene una fecha de término anunciada (sí es por tiempo limitado y con cupos limitados, pero sin fecha ni cuenta regresiva) y la cuota no es fija: se ajusta una vez al año según la tabla del contrato.',
    },
    {
        // El DICOM se pide solo en el Minipie (Patricio, 10-12-2026, aprobado
        // por Nicolás): decir "en el pie normal no pedimos DICOM" o "para el
        // Minipie revisamos tu estado en DICOM" sí se puede. Lo que no se
        // puede es prometer que da lo mismo estar en DICOM.
        patron: /(sin importar|no (te |nos )?importa|da igual|no influye)[^.\n]{0,15}dicom|(sirve|funciona|puedes? comprar|igual (te )?(sirve|damos))[^.\n]{0,20}(aunque|aun(que)? est[eé]s?)[^.\n]{0,20}dicom|aunque est[eé]s? en dicom[^.\n]{0,30}(sirve|igual|no hay problema|se puede)|dicom[^.\n]{0,20}no (es|ser[aá]) (problema|impedimento)/gi,
        motivo: 'No se promete nada sobre DICOM: el DICOM se pide solo en el Minipie, en el plan de pie normal no se pide, y si la persona está en DICOM y quiere el Minipie, su situación la revisa un asesor.',
    },
    {
        patron: /(cuotas?|pies?|plazos?) m[aá]s (bajos?|bajas?|largos?) (del mercado|de la zona|del litoral)|el pie m[aá]s bajo|el plazo m[aá]s largo/gi,
        motivo: 'Sin superlativos frente a otras inmobiliarias: di lo concreto (pie desde $1.500.000, cuotas desde $550.000, sin banco ni aval).',
    },
]

/**
 * Pie con crédito directo → total con crédito y contado, oferta de verano
 * (ficha de conocimiento.ts y src/app/verano/lomas-del-mar/planes.ts; si
 * cambia un precio, cambiarlo también aquí). El total es único por plan; el
 * contado lo comparten el Minipie y el pie normal del mismo tamaño.
 */
const TOTALES_CON_CREDITO: [pie: string, total: string, contado: string][] = [
    ['$1.500.000', '$45.890.000', '$33.000.000'], // Lomas del Mar Minipie 200 m²
    ['$3.500.000', '$54.890.000', '$41.000.000'], // Lomas del Mar Minipie 390 m² (pie desde el 09-12-2026)
    ['$5.500.000', '$38.890.000', '$33.000.000'], // Lomas del Mar pie normal 200 m²
    ['$7.500.000', '$48.890.000', '$41.000.000'], // Lomas del Mar pie normal 390 m²
    ['$18.000.000', '$47.890.000', '$38.400.000'], // Arena y Sol
]

/** Lo que va antes de la frase la deja bien: una negación o el futuro. */
const BIEN_ANTES = /\b(no|ni|sin|ninguno|ninguna|imposible|todav[ií]a no|a[uú]n no|nunca|van a|vas a|se va a|se van a|entregar[aá]n?|entregarlos?|entregar)\b[^.!?\n]{0,25}$/i

/**
 * Explicaciones de cada afirmación prohibida que trae el texto (vacío si está bien).
 * `sinPrecio`: la respuesta compara cuotas con otro pie (cuotas_segun_pie) y
 * nombra el pie del plan solo como referencia: ahí no se exige el precio completo.
 */
export function afirmacionesProhibidas(texto: string, { sinPrecio = false } = {}): string[] {
    const motivos = new Set<string>()
    for (const r of REGLAS) {
        for (const m of texto.matchAll(r.patron)) {
            const antes = texto.slice(Math.max(0, (m.index ?? 0) - 40), m.index ?? 0)
            if (BIEN_ANTES.test(antes)) continue
            if (r.exceptoLibertad && LIBERTAD.test(parrafoDe(texto, m.index ?? 0))) continue
            if (r.exceptoArena && ARENA.test(texto) && !LOMAS.test(parrafoDe(texto, m.index ?? 0))) continue
            motivos.add(`"${m[0].trim()}": ${r.motivo}`)
        }
    }
    // Precio con crédito sin el total (pendiente del 20-11: en "muy caro" Ali lo omitía).
    for (const [pie, total, contado] of sinPrecio ? [] : TOTALES_CON_CREDITO) {
        if (!texto.includes(pie)) continue
        const faltan = [!texto.includes(contado) && `"${contado} al contado"`, !texto.includes(total) && `"${total} en total con crédito"`].filter(Boolean)
        if (faltan.length) {
            motivos.add(`Diste el pie de ${pie} sin ${faltan.join(' ni ')}: cuando das un precio va completo (contado, pie, cuotas y total con crédito).`)
        }
    }
    return [...motivos]
}

/**
 * Largo y forma de la respuesta (20-11-2026). Con la ficha más larga, Haiku a
 * veces responde varias preguntas en un párrafo de 400 caracteres en vez de
 * listas con ✅ (Francisco, Facebook): se lee mal en el celular. Lo que se
 * revisa es concreto y medible, no el estilo:
 *   - ningún bloque de texto corrido (sin contar las líneas con ✅ ni los
 *     enlaces) pasa de LARGO_MAXIMO caracteres;
 *   - en redes, no más de 3 mensajes (los bloques que parten con ✅ se pegan
 *     a su título, igual que en burbujasRedes).
 */
const LARGO_MAXIMO = 230

export function problemasDeFormato(texto: string, canal: string): string[] {
    const t = texto.trim()
    if (!t || /^\[SIN_RESPUESTA\]$/i.test(t)) return []
    // Correo: un solo cuerpo, con párrafos más largos que un chat.
    if (canal === 'correo') {
        const largos = t.split(/\n\s*\n/).filter(b => b.replace(/https?:\/\/\S+/g, '').trim().length > 550)
        const problemas = largos.length ? ['Tiene párrafos muy largos: en un correo van párrafos cortos (2 a 4 frases), separados por una línea en blanco.'] : []
        if (/\*\*|^#+\s/m.test(t)) problemas.push('Usa asteriscos o títulos de markdown: en el correo va texto simple.')
        return problemas
    }
    const redes = canal !== 'web'
    const bloques = t.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean)
    const problemas: string[] = []

    const largos = bloques
        .map(b => b.split('\n').filter(l => !l.trim().startsWith('✅')).join(' ').replace(/https?:\/\/\S+/g, '').trim())
        .filter(b => b.length > LARGO_MAXIMO)
    if (largos.length) {
        problemas.push(
            redes
                ? `Tiene ${largos.length === 1 ? 'un párrafo' : 'párrafos'} de ${largos.map(b => b.length).join(' y ')} caracteres: en el celular se ve como un bloque. Cada frase suelta, máximo 2 líneas; si son 2 o más datos, van en lista (una línea corta de título y debajo un dato por línea con ✅).`
                : `Tiene ${largos.length === 1 ? 'un párrafo' : 'párrafos'} de ${largos.map(b => b.length).join(' y ')} caracteres: es un chat, 1 a 3 frases por mensaje.`
        )
    }

    if (redes) {
        let mensajes = 0
        for (const b of bloques) if (!b.startsWith('✅') || mensajes === 0) mensajes++
        // Con los dos proyectos va uno por mensaje (Patricio, 29-11-2026): ahí caben 4.
        const maximo = /lomas del mar/i.test(bloques.join(' ')) && /arena y sol/i.test(bloques.join(' ')) ? 4 : 3
        if (mensajes > maximo) {
            problemas.push(`Son ${mensajes} mensajes: el máximo es ${maximo}. Si preguntó muchas cosas, responde lo principal en listas con ✅ y ofrécele lo demás en la pregunta final.`)
        }
    }
    return problemas
}

/**
 * Modismos que Ali nunca usa (Nicolás, 20-11-2026: "te respondo al tiro"
 * "nunca en la vida"). Cercana sí, coloquial no: es la voz de la empresa.
 */
const MODISMOS = /\b(al ?tiro|cach[aá]i|cach[aá]s|wena|bac[aá]n|pucha|cu[aá]tico|la raja|filete|we[oó]n|wn|po|pos|oye|ya po|sipo|nopo|hueveo|fome)\b/gi

export function modismos(texto: string): string[] {
    const vistos = new Set<string>()
    for (const m of texto.matchAll(MODISMOS)) vistos.add(m[0].toLowerCase())
    return [...vistos]
}

/**
 * El precio va siempre con el pie y las cuotas, y la primera vez con lo que
 * viene con el terreno (Marcela, 20-11-2026: "sigue solo enviando valores";
 * Ali resumía "$37.990.000 con crédito directo" y nunca mandaba la lista).
 */
export function precioIncompleto(texto: string, yaDijoLoQueViene: boolean, canal: string): string[] {
    const problemas: string[] = []
    let dioPrecio = false
    for (const [pie, total] of TOTALES_CON_CREDITO) {
        if (!texto.includes(total)) continue
        dioPrecio = true
        if (!texto.includes(pie)) {
            problemas.push(`Diste ${total} sin el pie (${pie}) ni las cuotas: el precio con crédito va siempre con pie, cuotas y total, aunque ya se lo hayas dicho antes.`)
        }
    }
    // El contado de un tamaño vale para el Minipie y el pie normal: basta uno de sus pies.
    for (const contado of new Set(TOTALES_CON_CREDITO.map(([, , c]) => c))) {
        if (!texto.includes(contado)) continue
        dioPrecio = true
        const pies = TOTALES_CON_CREDITO.filter(([, , c]) => c === contado).map(([p]) => p)
        if (!pies.some(p => texto.includes(p))) {
            problemas.push(`Diste ${contado} sin el pie (${pies.join(' o ')}) ni las cuotas: el precio con crédito va siempre con pie, cuotas y total, aunque ya se lo hayas dicho antes.`)
        }
    }
    if (dioPrecio && !yaDijoLoQueViene && !LO_QUE_VIENE.test(texto)) {
        problemas.push(
            canal === 'web'
                ? 'Diste el precio sin lo que viene con el terreno: súmalo en una frase corta (que se entrega limpio, plano en Arena y Sol o con una leve pendiente en Lomas del Mar, agua de pozo potabilizada sin cuenta de agua, luz con medidor, estacionamiento de visitas y que se va a entregar con rol propio).'
                : 'Diste el precio sin lo que viene con el terreno: después de los precios, en un mensaje aparte, va "Y viene con 😊" con las 5 líneas con ✅ de tu ficha, y al final la pregunta. Máximo 3 mensajes: si son varios precios, van todos en el primer mensaje.'
        )
    }
    return problemas
}

/** Ya salió en la conversación (o en esta respuesta) la lista de lo que viene. */
export const LO_QUE_VIENE = /limpio|leve pendiente|agua de pozo potabilizada/i

/**
 * Ali nunca pide el RUT por el chat (Nicolás, 22-11-2026: es muy personal para
 * que lo pida una IA). La persona lo escribe en el enlace de pago.
 */
export function pideRut(texto: string): string[] {
    const pide =
        /(me (das|dejas|pasas|indicas|compartes|env[ií]as)|necesito|p[aá]same|d[eé]jame|dime|ind[ií]came|cu[aá]l es)[^.?!\n]{0,60}\bRUT\b/i.test(texto) ||
        /\b(tu|su) RUT\b(?! chileno)[^.!\n]{0,40}\?/i.test(texto)
    return pide
        ? ['Le pides el RUT por el chat, y eso nunca: es un dato muy personal. El RUT lo escribe en el enlace de pago. Usa preparar_pago_reserva (o link_reserva si no tienes su nombre o correo) y pega el enlace.']
        : []
}

/** Ya le dio en la conversación las condiciones de la reserva. */
export const CONDICIONES_RESERVA = /reserva[^\n]{0,40}\$5[05]0\.000|\$5[05]0\.000[^\n]{0,60}reserva/i

/**
 * Cuando Ali ofrece reservar (lotes P45… y "reserv") sin el enlace todavía y
 * sin haber dado antes las condiciones, en esa respuesta van las condiciones y
 * lo bueno (Nicolás, 21-11-2026: en el banco de pruebas mostraba los lotes y
 * dejaba las condiciones para después, o se saltaba el contrato y el portal).
 */
export function reservaIncompleta(texto: string, yaDioCondiciones: boolean): string[] {
    if (yaDioCondiciones || /\/reservar\/|\/pagar\//.test(texto)) return []
    if (!/\bP\d{1,2}\b|\bLote \d{1,3}\b|\bEtapa \d\b/i.test(texto) || !/reserv/i.test(texto)) return []
    const faltan = [
        !/\$5[05]0\.000/.test(texto) && 'el monto de la reserva ($500.000 en los dos proyectos) y que no se devuelve si decide no seguir',
        !/10 d[ií]as/i.test(texto) && 'que tiene 10 días corridos para pagar el pie y firmar la promesa',
        !/contrato/i.test(texto) && 'que después de la reserva procesamos su contrato de compraventa y lo contacta un asesor',
        !/portal/i.test(texto) && 'que le creamos acceso al portal de pagos para ver su terreno, sus pagos, sus documentos y los avances',
    ].filter(Boolean) as string[]
    if (!faltan.length) return []
    return [
        `Le ofreces reservar, pero falta ${faltan.join('; ')}. Van en esta misma respuesta, como en el ejemplo de "Reservar el terreno": una lista con los lotes, otra "Para reservar" con las condiciones y lo bueno (máximo 5 líneas con ✅), y la pregunta de qué lote quiere. Si saludas, el saludo va en el título de la primera lista.`,
    ]
}

/** Último recurso si después de reescribir todavía queda alguno. */
export function sinModismos(texto: string): string {
    return texto
        .replace(/\bal ?tiro\b/gi, 'de inmediato')
        .replace(/[,\s]+\b(po|pos)\b(?=[\s.,!?😊🙌🌊👋]|$)/gi, '')
        .replace(/\b(oye|pucha),?\s+/gi, '')
        .replace(/\bbac[aá]n\b/gi, 'genial')
        .replace(/\bfome\b/gi, 'aburrido')
        .replace(/\bcu[aá]tico\b/gi, 'impresionante')
}

/**
 * Ali le habla a la revisión interna en vez de al cliente (Cristian, Instagram
 * 20-12-2026: "Ya le di el precio… Si la revisión no los ve, avísenme… no los
 * voy a volver a enviar al cliente"). Pasa cuando una reescritura la confunde:
 * ve su borrador anterior en el historial y cree que ya se mandó. Ese texto
 * nunca puede llegar al cliente.
 */
const HABLA_CON_LA_REVISION =
    /\b(la revisi[oó]n|revisi[oó]n interna|av[ií]senme|volver a envi[a-z]*|mensajes anteriores|borrador)\b|\b(al|el|del) cliente\b|\bya (te|le|se) (lo|la|los|las) (di|dije|mand[eé]|envi[eé]|compart[ií])(?![a-záéíóúñ])|\bya (te|le) (di|mand[eé]|envi[eé]|compart[ií]) (el|la|los|las) (precio|precios|lista|plano|planos|gu[ií]a|informaci[oó]n)|\b(te|le) (lo|la|los|las) (mand[eé]|envi[eé]|compart[ií]) (m[aá]s )?(arriba|antes)/i

export function hablaConLaRevision(texto: string): boolean {
    return HABLA_CON_LA_REVISION.test(texto)
}
