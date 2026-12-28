/**
 * Cuotas según el pie (Patricio, 28-12-2026, documento "Preguntas que Ali no
 * supo responder 12-26 dic").
 *
 * Es la única cuenta de cuotas del sitio: la usan Ali (cuotas_segun_pie) y la
 * calculadora de /credito, la portada y las páginas de proyecto, para que los
 * dos den siempre el mismo número.
 *
 * Saldo = valor total a crédito − pie. Al saldo se le descuentan 12 cuotas del
 * año 1, luego 12 del año 2, y así. Lo que queda se divide por la cuota del año
 * en curso y se redondea al entero más cercano; la última cuota ajusta la
 * diferencia. El valor total a crédito no cambia cuando la persona da más pie.
 *
 * Valores de diciembre de 2026. Si cambia un precio, cambiarlo también en
 * conocimiento.ts, guardia.ts (TOTALES_CON_CREDITO) y
 * src/app/verano/lomas-del-mar/planes.ts.
 */

export interface PlanPie {
    nombre: 'Minipie' | 'Pie normal'
    /** Rango de pie en que vale el plan, ambos montos incluidos. */
    pieMin: number
    pieMax: number
    /** Pie + cuotas. */
    totalCredito: number
    /** Cuota mensual de cada año. */
    cuotaPorAnio: number[]
}

export interface TerrenoCredito {
    proyecto: 'Lomas del Mar' | 'Arena y Sol'
    m2: 200 | 390
    contado: number
    /** De menor a mayor pie, sin huecos entre uno y otro. */
    planes: PlanPie[]
}

export const TERRENOS_CREDITO: TerrenoCredito[] = [
    {
        proyecto: 'Lomas del Mar',
        m2: 200,
        contado: 33_000_000,
        planes: [
            { nombre: 'Minipie', pieMin: 1_500_000, pieMax: 5_499_999, totalCredito: 45_890_000, cuotaPorAnio: [550_000, 578_000, 606_000, 637_000, 669_000, 702_000] },
            { nombre: 'Pie normal', pieMin: 5_500_000, pieMax: 20_000_000, totalCredito: 38_890_000, cuotaPorAnio: [550_000, 575_000, 601_000, 628_000, 656_000] },
        ],
    },
    {
        proyecto: 'Lomas del Mar',
        m2: 390,
        contado: 41_000_000,
        planes: [
            { nombre: 'Minipie', pieMin: 3_500_000, pieMax: 7_499_999, totalCredito: 54_890_000, cuotaPorAnio: [550_000, 578_000, 606_000, 637_000, 669_000, 702_000, 737_000] },
            { nombre: 'Pie normal', pieMin: 7_500_000, pieMax: 25_000_000, totalCredito: 48_890_000, cuotaPorAnio: [550_000, 575_000, 601_000, 628_000, 656_000, 685_000] },
        ],
    },
    {
        proyecto: 'Arena y Sol',
        m2: 200,
        contado: 38_400_000,
        planes: [
            { nombre: 'Pie normal', pieMin: 18_000_000, pieMax: 30_000_000, totalCredito: 47_890_000, cuotaPorAnio: [500_000, 523_000, 546_000, 571_000, 596_000] },
        ],
    },
]

export function terrenoCredito(proyecto: string, m2: number): TerrenoCredito | undefined {
    return TERRENOS_CREDITO.find(t => t.proyecto === proyecto && t.m2 === m2)
}

/** Número de cuotas de un plan con ese pie. */
export function numeroDeCuotas(plan: PlanPie, pie: number): number {
    let saldo = plan.totalCredito - pie
    let cuotas = 0
    const ultimo = plan.cuotaPorAnio.length - 1
    for (const [i, cuota] of plan.cuotaPorAnio.entries()) {
        if (i === ultimo || saldo <= 12 * cuota) return cuotas + Math.round(saldo / cuota)
        saldo -= 12 * cuota
        cuotas += 12
    }
    return cuotas
}

export type CuotasSegunPie =
    | { estado: 'ok'; plan: PlanPie; cuotas: number }
    /** Menos que el pie mínimo, o más que el último monto de la tabla: ahí no se da una cifra. */
    | { estado: 'bajo' | 'alto'; plan: PlanPie; cuotas: null }

export function cuotasSegunPie(terreno: TerrenoCredito, pie: number): CuotasSegunPie {
    const { planes } = terreno
    const primero = planes[0]
    const ultimo = planes[planes.length - 1]
    if (!(pie >= primero.pieMin)) return { estado: 'bajo', plan: primero, cuotas: null }
    if (pie > ultimo.pieMax) return { estado: 'alto', plan: ultimo, cuotas: null }
    // Los montos son enteros, así que entre pieMax y el pieMin siguiente no cabe ninguno.
    const plan = planes.find(p => pie <= p.pieMax) ?? ultimo
    return { estado: 'ok', plan, cuotas: numeroDeCuotas(plan, pie) }
}
