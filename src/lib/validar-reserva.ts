/**
 * Validaciones de la reserva, sin dependencias de servidor: las usan la API
 * (/api/reservas) y el formulario, para avisar antes de mandar.
 */

/** RUT chileno con dígito verificador válido → "12.345.678-5". */
export function normalizarRut(valor: unknown): string | null {
    const limpio = String(valor ?? '').replace(/[^0-9kK]/g, '').toUpperCase()
    if (limpio.length < 8 || limpio.length > 9) return null
    const cuerpo = limpio.slice(0, -1)
    const dv = limpio.slice(-1)
    let suma = 0
    let factor = 2
    for (let i = cuerpo.length - 1; i >= 0; i--) {
        suma += Number(cuerpo[i]) * factor
        factor = factor === 7 ? 2 : factor + 1
    }
    const resto = 11 - (suma % 11)
    const esperado = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto)
    if (dv !== esperado) return null
    return `${Number(cuerpo).toLocaleString('es-CL')}-${dv}`
}

/** Celular chileno a +569XXXXXXXX. */
export function normalizarCelular(valor: unknown): string | null {
    const d = String(valor ?? '').replace(/\D/g, '')
    if (/^9\d{8}$/.test(d)) return `+56${d}`
    if (/^569\d{8}$/.test(d)) return `+${d}`
    if (/^\d{8}$/.test(d)) return `+569${d}`
    return null
}

export const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Formatea el RUT mientras se escribe: "123456785" → "12.345.678-5". */
export function formatearRut(valor: string): string {
    const limpio = valor.replace(/[^0-9kK]/g, '').toUpperCase().slice(0, 9)
    if (limpio.length < 2) return limpio
    const cuerpo = limpio.slice(0, -1)
    const dv = limpio.slice(-1)
    return `${cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}-${dv}`
}
