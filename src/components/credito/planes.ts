import { TERRENOS_CREDITO, type TerrenoCredito } from '@/lib/planes-credito'
import type { PlanCredito } from './calculo'

/**
 * Terrenos de cada proyecto para la calculadora: la home, las páginas de
 * proyecto y el selector de /credito. Los precios y las cuotas viven en
 * lib/planes-credito.ts. Cada uno parte con el plan de pie normal, como antes.
 */

const planCredito = (terreno: TerrenoCredito): PlanCredito => {
    const normal = terreno.planes[terreno.planes.length - 1]
    return {
        etiqueta: `${terreno.m2} m²`,
        terreno,
        datos: { valorTotal: normal.totalCredito, pie: normal.pieMin, dividendo: normal.cuotaPorAnio[0] },
    }
}

const delProyecto = (proyecto: TerrenoCredito['proyecto']) => TERRENOS_CREDITO.filter(t => t.proyecto === proyecto).map(planCredito)

export const PLANES_LOMAS_DEL_MAR: PlanCredito[] = delProyecto('Lomas del Mar')

export const PLANES_ARENA_Y_SOL: PlanCredito[] = delProyecto('Arena y Sol')

/** Proyectos que se pueden elegir en /credito, en el orden de los botones. */
export const PROYECTOS_CREDITO: { nombre: string; planes: PlanCredito[] }[] = [
    { nombre: 'Lomas del Mar', planes: PLANES_LOMAS_DEL_MAR },
    { nombre: 'Arena y Sol', planes: PLANES_ARENA_Y_SOL },
]
