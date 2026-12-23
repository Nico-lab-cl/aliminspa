import { NextRequest, NextResponse } from 'next/server'
import { secretoValido } from '@/lib/ali/juez'
import { parseCalendarDate, toCalendarDateInChile } from '@/lib/booking-rules'
import { cancelarVisitaCrm, disponibilidadAsesor, reprogramarVisita } from '@/lib/visita-crm'

export const dynamic = 'force-dynamic'

/**
 * Agenda de visitas para el CRM de los asesores (15-12-2026). Solo con
 * x-ia-secret = IA_SECRET: el CRM llama desde su servidor, nunca el celular.
 *
 * GET  ?desde=YYYY-MM-DD&dias=14&bookingId=…&asesorId=…&nuevoAsesorId=…  → { dias, liveCalendar, asesorId }
 * POST { accion: "reprogramar", bookingId?, nombre, email?, celular?, proyecto, lote?, fecha, hora, asesorId?, nuevoAsesorId? }
 * POST { accion: "cancelar", bookingId }
 */
export async function GET(request: NextRequest) {
    if (!secretoValido(request.headers.get('x-ia-secret'))) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }
    const p = request.nextUrl.searchParams
    const desde = p.get('desde') ? parseCalendarDate(p.get('desde')!) : toCalendarDateInChile(new Date())
    if (!desde) return NextResponse.json({ error: 'Parámetro "desde" inválido' }, { status: 400 })
    const dias = Math.min(Math.max(Math.trunc(Number(p.get('dias')) || 14), 1), 42)
    try {
        return NextResponse.json(await disponibilidadAsesor(desde, dias, p.get('bookingId'), p.get('asesorId'), p.get('nuevoAsesorId')))
    } catch (error) {
        console.error('[crm/visita] Error leyendo la agenda:', error)
        return NextResponse.json({ error: 'No se pudo leer la agenda' }, { status: 500 })
    }
}

export async function POST(request: NextRequest) {
    if (!secretoValido(request.headers.get('x-ia-secret'))) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Cuerpo inválido' }, { status: 400 })

    try {
        if (body.accion === 'reprogramar') {
            const r = await reprogramarVisita(body)
            if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
            return NextResponse.json(r)
        }
        if (body.accion === 'cancelar') {
            if (typeof body.bookingId !== 'string' || !body.bookingId) {
                return NextResponse.json({ error: 'Falta bookingId' }, { status: 400 })
            }
            const r = await cancelarVisitaCrm(body.bookingId)
            if (!r.ok) return NextResponse.json({ error: r.error }, { status: 404 })
            return NextResponse.json(r)
        }
        return NextResponse.json({ error: 'Acción desconocida' }, { status: 400 })
    } catch (error) {
        console.error('[crm/visita] Error:', error)
        return NextResponse.json({ error: 'No se pudo actualizar la visita' }, { status: 500 })
    }
}
