import type { Intencion } from './intencion'

/**
 * Botón de WhatsApp del asesor (Nicolás, 14-12-2026): cuando Ali ofrece un
 * asesor, el mensaje lleva un botón para escribirle directo por WhatsApp, en
 * vez de esperar a que el asesor responda por el CRM. El asesor lo elige el
 * CRM con la rueda de tres (Marcela, Orlando y Bárbara) y el lead queda con él.
 *
 * Va en dos casos:
 * - Ali no tiene un dato y cierra ofreciendo un asesor ("Si no sabes un dato"
 *   en conocimiento.ts). Ofrecer no es derivar, así que se reconoce en el texto.
 * - La persona pide hablar con una persona y Ali deriva.
 * Las demás derivaciones (reserva, Libertad y Alegría, postventa, reclamo)
 * siguen sin botón.
 *
 * Aquí solo se decide en qué burbuja va; el botón lo arma el CRM.
 */

/** Frases que ofrecen a un asesor: "te puedo derivar con un asesor inmobiliario…". */
function ofreceAsesor(oracion: string) {
    const o = oracion.toLowerCase()
    if (!/\b(asesor|asesora|ejecutiv[oa]|advisor|agent)\b/.test(o)) return false
    // El asesor que acompaña la visita no es una oferta.
    if (/\bvisita|\bvisit\b|recorrido|\btour\b/.test(o)) return false
    // Ya derivó ("ya le avisé a un asesor"): eso es el otro caso.
    if (/\b(ya le avis|le avis[eé]|ya avis|i'?ve let|i have let|already let)/.test(o)) return false
    const ofrece =
        /\b(puedo|podemos|podr[ií]a|quieres que|te gustar[ií]a|si quieres|si prefieres|si lo prefieres|si te parece|can|could|would you like|if you'?d like|if you want)\b/.test(o)
    const conecta =
        /\b(derivar|derivarte|conectar|conectarte|contactar|contacte|comunicar|comunicarte|pasar|pasarte|poner en contacto|hable contigo|te escriba|te llame|connect|put you in touch|reach out|contact)\b/.test(o)
    return ofrece && conecta
}

function oraciones(texto: string) {
    return texto.split(/(?<=[.!?…])\s+|\n+/).filter(s => s.trim())
}

/** Derivó porque la persona pidió hablar con alguien (y no por reserva, postventa, etc.). */
function derivoPorquePidioPersona(motivo: string, intencion: Intencion | null) {
    if (intencion) return intencion.tipo === 'pide_persona'
    const m = motivo.toLowerCase()
    if (/dato que no tengo|postventa|libertad|reserv|transferencia|molest|reclam|error t[eé]cnico/.test(m)) return false
    return /persona|humano|asesor|ejecutiv|llam/.test(m)
}

/**
 * Índice de la burbuja que lleva el botón del asesor, o null si no va.
 * Con derivación por pedir una persona, la última; si no, la que ofrece.
 */
export function burbujaConOfertaDeAsesor(
    burbujas: string[],
    derivacion: { motivo: string } | null,
    intencion: Intencion | null
): number | null {
    if (!burbujas.length) return null
    if (derivacion) return derivoPorquePidioPersona(derivacion.motivo, intencion) ? burbujas.length - 1 : null
    for (let i = burbujas.length - 1; i >= 0; i--) {
        if (oraciones(burbujas[i]).some(ofreceAsesor)) return i
    }
    return null
}
