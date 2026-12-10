/**
 * Planes de pago que muestra /verano/lomas-del-mar (nota 13: los planes
 * oficiales, sin calcular nada en la página).
 *
 * Fuente: "Alimin Lomas del Mar Planes de Pago.pdf", valores vigentes a
 * diciembre de 2026. Cada plan trae la tabla de su contrato agrupada por año:
 * la cuota se ajusta una vez al año y la última cuota es distinta (el saldo).
 * Un cambio de precio se hace acá y en el PDF a la vez.
 */

export interface TramoAnual {
    anio: number
    /** Números de cuota del tramo, ambos incluidos. */
    desde: number
    hasta: number
    cuota: number
}

export interface PlanVerano {
    id: 'minipie-200' | 'minipie-390' | 'normal-200' | 'normal-390'
    etiqueta: string
    m2: 200 | 390
    pie: number
    saldoFinanciar: number
    cuotaInicial: number
    cuotas: number
    cuotaFinal: number
    totalCredito: number
    contado: number
    tramos: TramoAnual[]
}

export const PLANES_VERANO: PlanVerano[] = [
    {
        id: 'minipie-200',
        etiqueta: 'Minipie 200 m²',
        m2: 200,
        pie: 1_500_000,
        saldoFinanciar: 31_500_000,
        cuotaInicial: 550_000,
        cuotas: 71,
        cuotaFinal: 890_000,
        totalCredito: 45_890_000,
        contado: 33_000_000,
        tramos: [
            { anio: 1, desde: 1, hasta: 12, cuota: 550_000 },
            { anio: 2, desde: 13, hasta: 24, cuota: 578_000 },
            { anio: 3, desde: 25, hasta: 36, cuota: 606_000 },
            { anio: 4, desde: 37, hasta: 48, cuota: 637_000 },
            { anio: 5, desde: 49, hasta: 60, cuota: 669_000 },
            { anio: 6, desde: 61, hasta: 70, cuota: 702_000 },
        ],
    },
    {
        id: 'minipie-390',
        etiqueta: 'Minipie 390 m²',
        m2: 390,
        // 09-12-2026 (Patricio): el pie del Minipie 390 sube de $2.500.000 a
        // $3.500.000. El total a crédito no cambia: queda en 81 cuotas, la
        // última de $590.000.
        pie: 3_500_000,
        saldoFinanciar: 37_500_000,
        cuotaInicial: 550_000,
        cuotas: 81,
        cuotaFinal: 590_000,
        totalCredito: 54_890_000,
        contado: 41_000_000,
        tramos: [
            { anio: 1, desde: 1, hasta: 12, cuota: 550_000 },
            { anio: 2, desde: 13, hasta: 24, cuota: 578_000 },
            { anio: 3, desde: 25, hasta: 36, cuota: 606_000 },
            { anio: 4, desde: 37, hasta: 48, cuota: 637_000 },
            { anio: 5, desde: 49, hasta: 60, cuota: 669_000 },
            { anio: 6, desde: 61, hasta: 72, cuota: 702_000 },
            { anio: 7, desde: 73, hasta: 80, cuota: 737_000 },
        ],
    },
    {
        id: 'normal-200',
        etiqueta: 'Pie normal 200 m²',
        m2: 200,
        pie: 5_500_000,
        saldoFinanciar: 27_500_000,
        cuotaInicial: 550_000,
        cuotas: 56,
        cuotaFinal: 550_000,
        totalCredito: 38_890_000,
        contado: 33_000_000,
        tramos: [
            { anio: 1, desde: 1, hasta: 12, cuota: 550_000 },
            { anio: 2, desde: 13, hasta: 24, cuota: 575_000 },
            { anio: 3, desde: 25, hasta: 36, cuota: 601_000 },
            { anio: 4, desde: 37, hasta: 48, cuota: 628_000 },
            { anio: 5, desde: 49, hasta: 55, cuota: 656_000 },
        ],
    },
    {
        id: 'normal-390',
        etiqueta: 'Pie normal 390 m²',
        m2: 390,
        pie: 7_500_000,
        saldoFinanciar: 33_500_000,
        cuotaInicial: 550_000,
        cuotas: 68,
        cuotaFinal: 475_000,
        totalCredito: 48_890_000,
        contado: 41_000_000,
        tramos: [
            { anio: 1, desde: 1, hasta: 12, cuota: 550_000 },
            { anio: 2, desde: 13, hasta: 24, cuota: 575_000 },
            { anio: 3, desde: 25, hasta: 36, cuota: 601_000 },
            { anio: 4, desde: 37, hasta: 48, cuota: 628_000 },
            { anio: 5, desde: 49, hasta: 60, cuota: 656_000 },
            { anio: 6, desde: 61, hasta: 67, cuota: 685_000 },
        ],
    },
]

export const clp = (n: number) => '$' + n.toLocaleString('es-CL')
