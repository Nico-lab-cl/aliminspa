import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { leerInforme } from '@/lib/reservas-anexos'

export const dynamic = 'force-dynamic'

/**
 * Descarga el Informe de Deudas de la CMF que la persona adjuntó al reservar.
 * Solo con la clave RESERVAS_ANEXOS_CLAVE (?clave=…), para postventa y los
 * asesores. Sin la variable configurada no se entrega nada.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const esperada = process.env.RESERVAS_ANEXOS_CLAVE || ''
    const clave = request.nextUrl.searchParams.get('clave') || ''
    const ok = esperada.length >= 16 && clave.length === esperada.length && timingSafeEqual(Buffer.from(clave), Buffer.from(esperada))
    if (!ok) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const { id } = await params
    const informe = await leerInforme(id).catch(() => null)
    if (!informe) return NextResponse.json({ error: 'No encontrado' }, { status: 404 })

    return new NextResponse(new Uint8Array(informe.contenido), {
        headers: {
            'Content-Type': informe.tipo,
            'Content-Disposition': `inline; filename="${encodeURIComponent(informe.nombre)}"`,
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
        },
    })
}
