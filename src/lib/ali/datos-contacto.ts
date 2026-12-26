import { resolve4, resolveMx } from 'node:dns/promises'

/**
 * ¿Sirven los datos que dio la persona? (Nicolás, 26-12-2026). Una visita solo
 * se agenda con nombre, teléfono y correo válidos; si uno está malo, Ali se lo
 * dice y le pide el correcto. Verónica escribió "@gmail.vom" y la visita quedó
 * a medias.
 */

export type RevisionDato = { ok: true; valor: string } | { ok: false; problema: string; sugerencia?: string }

/** Celular chileno a +569XXXXXXXX; otros números se dejan con su + si tienen 8 a 15 dígitos. */
export function normalizarTelefono(valor: string): string | null {
    const digitos = valor.replace(/\D/g, '')
    if (/^9\d{8}$/.test(digitos)) return `+56${digitos}`
    if (/^569\d{8}$/.test(digitos)) return `+${digitos}`
    if (/^\d{8}$/.test(digitos)) return `+569${digitos}`
    // Un +56 que no es celular de 9 dígitos está incompleto o le sobra un número.
    if (valor.trim().startsWith('+') && !digitos.startsWith('56') && digitos.length >= 8 && digitos.length <= 15) return `+${digitos}`
    return null
}

export function revisarTelefono(valor: string | null | undefined, prueba = false): RevisionDato {
    const telefono = normalizarTelefono(String(valor || ''))
    if (!telefono) return { ok: false, problema: 'El teléfono no es válido: un celular chileno tiene 9 dígitos y empieza con 9.' }
    const ultimos = telefono.slice(-8)
    if (!prueba && (/^(\d)\1{7}$/.test(ultimos) || ultimos === '12345678' || ultimos === '87654321')) {
        return { ok: false, problema: 'El teléfono no parece real.' }
    }
    return { ok: true, valor: telefono }
}

const NO_ES_NOMBRE = /^(hola|cliente|visitante|usuario|usuaria|facebook user|instagram user|sin nombre|an[oó]nimo|nombre|test|prueba|si|no|ok)$/i

export function revisarNombre(valor: string | null | undefined, prueba = false): RevisionDato {
    const nombre = String(valor || '').replace(/\s+/g, ' ').trim()
    const letras = nombre.match(/\p{L}/gu)?.length ?? 0
    if (letras < 2 || /[@\d]/.test(nombre) || (!prueba && NO_ES_NOMBRE.test(nombre))) {
        return { ok: false, problema: 'Falta su nombre.' }
    }
    return { ok: true, valor: nombre }
}

const FORMATO = /^[a-z0-9](?:[a-z0-9._%+-]*[a-z0-9_+-])?@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/

/** Dominios mal escritos a la vista, con el que seguramente quiso escribir. */
const DOMINIOS_MAL: [RegExp, string][] = [
    [/^(gmial|gmai|gamil|gnail|gmal|gmil|gimail|gmaill|gemail|ggmail|gmail)\.(com|cl|con|vom|cm|co|om|cpm|xom|cim|comm|clm|es|net)$/, 'gmail.com'],
    [/^(hotmial|hotmal|hormail|hotmai|hotmil|hotmaill|hotamil|htmail|hotmail)\.(con|vom|cm|co|om|cpm|xom|cim|comm)$/, 'hotmail.com'],
    [/^(hotmial|hotmal|hormail|hotmai|hotmil|hotmaill|hotamil|htmail)\.com$/, 'hotmail.com'],
    [/^(outlok|outloo|outllok|oulook|outlook)\.(con|vom|cm|co|om|cpm|xom|cim|comm)$/, 'outlook.com'],
    [/^(outlok|outloo|outllok|oulook)\.com$/, 'outlook.com'],
    [/^(yaho|yahooo|yhaoo)\.(com|es|cl)$/, 'yahoo.com'],
]
const TERMINACION_MALA = /\.(con|vom|cpm|xom|cim|comm|clm|ocm|cmo)$/

/** Formato y errores de tipeo, sin consultar la red. */
export function revisarFormatoCorreo(valor: string | null | undefined): RevisionDato {
    const correo = String(valor || '').trim().toLowerCase().replace(/\s*@\s*/g, '@')
    if (!correo) return { ok: false, problema: 'Falta su correo.' }
    const [usuario, dominio] = correo.split('@')
    if (dominio && dominio !== 'gmail.com') {
        for (const [mal, bien] of DOMINIOS_MAL) {
            if (mal.test(dominio)) return { ok: false, problema: `El correo tiene un error en "@${dominio}".`, sugerencia: `${usuario}@${bien}` }
        }
    }
    if (TERMINACION_MALA.test(correo)) {
        return { ok: false, problema: 'El correo tiene un error en la terminación.', sugerencia: correo.replace(TERMINACION_MALA, '.com') }
    }
    if (correo.length > 120 || correo.includes('..') || !FORMATO.test(correo)) {
        return { ok: false, problema: 'El correo no es válido: está incompleto o mal escrito.' }
    }
    return { ok: true, valor: correo }
}

const ESPERA_DNS_MS = 2500
const dominiosVistos = new Map<string, boolean>()

/** ¿El dominio recibe correo? Si el DNS no contesta a tiempo, se da por bueno: una falla nuestra no puede frenar la visita. */
async function dominioExiste(dominio: string): Promise<boolean> {
    const visto = dominiosVistos.get(dominio)
    if (visto !== undefined) return visto
    const noExiste = (e: unknown) => ['ENOTFOUND', 'ENODATA'].includes((e as { code?: string })?.code || '')
    const consulta = async (): Promise<boolean | null> => {
        try {
            const mx = await resolveMx(dominio)
            // Un MX "." (RFC 7505) dice que el dominio no recibe correo.
            return mx.some(m => m.exchange && m.exchange !== '.')
        } catch (e) {
            if (!noExiste(e)) return null
        }
        try {
            return (await resolve4(dominio)).length > 0
        } catch (e) {
            return noExiste(e) ? false : null
        }
    }
    let reloj: ReturnType<typeof setTimeout> | undefined
    const r = await Promise.race([
        consulta(),
        new Promise<null>(listo => {
            reloj = setTimeout(() => listo(null), ESPERA_DNS_MS)
        }),
    ])
    clearTimeout(reloj)
    if (r === null) return true
    if (dominiosVistos.size > 500) dominiosVistos.clear()
    dominiosVistos.set(dominio, r)
    return r
}

/** Formato, errores de tipeo y que el dominio exista de verdad. */
export async function revisarCorreo(valor: string | null | undefined, prueba = false): Promise<RevisionDato> {
    const r = revisarFormatoCorreo(valor)
    if (!r.ok || prueba) return r
    const dominio = r.valor.split('@')[1]
    if (await dominioExiste(dominio)) return r
    return { ok: false, problema: `El correo no es válido: "@${dominio}" no existe o no recibe correos.` }
}
