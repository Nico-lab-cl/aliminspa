/**
 * Calculadora de cuotas de Alimin. Hasta el 28-12-2026 replicaba la planilla
 * del equipo comercial, (Valor total − Pie) / Valor dividendo, y daba más
 * cuotas que el plan publicado (60,71 en vez de 56) porque no consideraba que
 * la cuota sube una vez al año. Ahora usa la tabla de Patricio
 * (lib/planes-credito.ts), la misma que usa Ali (Nicolás, 28-12-2026).
 *
 * Lo único que la persona cambia es el pie: el valor total y la cuota son los
 * del plan que le corresponde a ese pie, y la cuota no baja por dar más pie.
 */

import { cuotasSegunPie, type CuotasSegunPie, type TerrenoCredito } from '@/lib/planes-credito'

export interface DatosCredito {
    valorTotal: number
    pie: number
    /** Cuota mensual del primer año. */
    dividendo: number
}

/** Un terreno publicado (p. ej. Lomas del Mar 200 m²) con el plan con que parte. */
export interface PlanCredito {
    /** Texto del botón y de la etiqueta del lead, p. ej. "200 m²". */
    etiqueta: string
    terreno: TerrenoCredito
    datos: DatosCredito
}

export interface Resultado extends DatosCredito {
    segunPie: CuotasSegunPie
}

export function calcular(terreno: TerrenoCredito, pie: number): Resultado {
    const segunPie = cuotasSegunPie(terreno, pie)
    return { valorTotal: segunPie.plan.totalCredito, pie, dividendo: segunPie.plan.cuotaPorAnio[0], segunPie }
}

export const formatoPesos = (n: number) => '$' + Math.round(n).toLocaleString('es-CL')

/**
 * Lo que va en la columna `proyecto` del lead. El asesor lo lee en la ficha del
 * CRM, así que lleva los cuatro datos tal cual los vio la persona, más dónde
 * usó la calculadora.
 */
export function etiquetaLead(r: Resultado, origen?: string): string {
    return [
        'Crédito' + (origen ? ` - ${origen}` : ''),
        `Terreno ${formatoPesos(r.valorTotal)}`,
        `Pie ${formatoPesos(r.pie)}`,
        `Dividendo ${formatoPesos(r.dividendo)}`,
        r.segunPie.cuotas === null ? 'sin cálculo' : `${r.segunPie.cuotas} dividendos`,
    ].join(' | ')
}
