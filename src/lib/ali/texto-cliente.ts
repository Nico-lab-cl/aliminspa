/**
 * Arreglos de texto que se aplican a todo mensaje de Ali antes de mandarlo
 * (Patricio, 29 y 30-11-2026). Sin imports: se prueba suelto con node.
 */

export const LOMAS = /lomas del mar/i
export const ARENA = /arena y sol/i

/** Proyecto que nombra una línea: null si no nombra ninguno o nombra los dos ("los dos proyectos…"). */
function proyectoDeLinea(linea: string): 'lomas' | 'arena' | null {
    const l = LOMAS.test(linea)
    const a = ARENA.test(linea)
    return l === a ? null : l ? 'lomas' : 'arena'
}

export function mezclaProyectos(texto: string) {
    const p = new Set(texto.split('\n').map(proyectoDeLinea).filter(Boolean))
    return p.size > 1
}

/**
 * Parte un mensaje que habla de los dos proyectos en uno por proyecto. Las
 * líneas sin proyecto (un título como "Precios 🌊", o "✅ O pie de…") quedan
 * con el proyecto de la línea anterior; las de antes del primero, con el primero.
 */
export function separarPorProyecto(burbuja: string): string[] {
    if (!mezclaProyectos(burbuja)) return [burbuja]
    const grupos: { proyecto: string | null; lineas: string[] }[] = []
    for (const linea of burbuja.split('\n')) {
        const p = proyectoDeLinea(linea)
        const actual = grupos[grupos.length - 1]
        if (!actual || (p && actual.proyecto && p !== actual.proyecto)) grupos.push({ proyecto: p, lineas: [linea] })
        else {
            actual.lineas.push(linea)
            if (!actual.proyecto && p) actual.proyecto = p
        }
    }
    return grupos.map(g => g.lineas.join('\n').trim()).filter(Boolean)
}

/**
 * Palabras que entiende cualquiera, también una persona mayor (Patricio,
 * 30-11-2026): "guía" en vez de "brochure", y nunca "¿cuál te llama más?".
 */
export function lenguajeSimple(texto: string) {
    return texto
        .replace(/\blos (dos|2) brochures\b/gi, m => (m[0] === 'L' ? 'Las' : 'las') + ' dos guías')
        .replace(/\b(el|los|del|un|unos)\s+brochures?\b/gi, (m, art: string) => {
            const a = art.toLowerCase()
            const plural = /s$/i.test(m)
            const nuevo = a === 'el' ? (plural ? 'las guías' : 'la guía') : a === 'los' ? 'las guías' : a === 'del' ? 'de la guía' : a === 'un' ? 'una guía' : 'unas guías'
            return art[0] === art[0].toUpperCase() ? nuevo[0].toUpperCase() + nuevo.slice(1) : nuevo
        })
        .replace(/\bbrochures\b/gi, 'guías')
        .replace(/\bbrochure\b/gi, 'guía')
        .replace(/te llama m[aá]s( la atenci[oó]n)?/gi, 'te interesa más')
}
