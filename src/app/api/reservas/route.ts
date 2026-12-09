import { NextRequest, NextResponse } from 'next/server'
import { randomBytes } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { SITE } from '@/lib/constants'
import { columnasConsentimiento, ipDe } from '@/lib/consent-server'
import { dentroDelLimite } from '@/lib/rate-limit'
import { webpayCrear } from '@/lib/transbank'
import {
    CORREO_VALIDO,
    MINUTOS_BLOQUEO,
    PROYECTOS_RESERVA,
    lotesLibres,
    normalizarCelular,
    normalizarRut,
    numeroDeLote,
    refLote,
} from '@/lib/reservas'
import { crearPagoLomas, leerLoteLomas, lotesLibresLomas, refLomas, type LoteLomas } from '@/lib/reservas-lomas'
import { MAX_INFORME_BYTES, guardarAnexo, leerDatosContrato, tipoInforme, type DatosContrato } from '@/lib/reservas-anexos'

type Informe = { nombre: string; tipo: string; contenido: Uint8Array } | null

/**
 * El formulario manda multipart (por el Informe de Deudas de la CMF); se acepta
 * también JSON. Los "true"/"false" del multipart pasan a booleanos.
 */
async function leerPedido(
    request: NextRequest,
): Promise<{ ok: true; body: Record<string, unknown>; informe: Informe } | { ok: false; error: string }> {
    if (!(request.headers.get('content-type') || '').includes('multipart/form-data')) {
        try {
            return { ok: true, body: await request.json(), informe: null }
        } catch {
            return { ok: false, error: 'Datos inválidos.' }
        }
    }
    let fd: FormData
    try {
        fd = await request.formData()
    } catch {
        return { ok: false, error: 'Datos inválidos.' }
    }
    const body: Record<string, unknown> = {}
    let informe: Informe = null
    for (const [k, v] of fd.entries()) {
        if (k === 'informe') {
            if (typeof v === 'string' || !v.size) continue
            if (v.size > MAX_INFORME_BYTES)
                return { ok: false, error: 'El informe pesa más de 8 MB. Súbelo en PDF o como foto más liviana.' }
            const contenido = new Uint8Array(await v.arrayBuffer())
            const tipo = tipoInforme(contenido)
            if (!tipo) return { ok: false, error: 'El informe tiene que ser un PDF o una foto (JPG, PNG o HEIC).' }
            informe = { nombre: v.name.slice(0, 120) || 'informe-cmf', tipo, contenido }
        } else if (typeof v === 'string') {
            body[k] = v === 'true' ? true : v === 'false' ? false : v
        }
    }
    if (informe && body.autoriza_informe !== true) {
        return { ok: false, error: 'Para adjuntar tu informe tienes que autorizar que lo revisemos.' }
    }
    return { ok: true, body, informe }
}

export const dynamic = 'force-dynamic'

/**
 * Lomas del Mar: el lote, el candado, la reserva y Webpay son los de
 * aliminlomasdelmar.com (ver lib/reservas-lomas.ts). Acá solo se valida lo
 * mismo que en Arena y Sol y se pide el pago a ese sitio.
 */
async function reservarLomas(body: Record<string, unknown>, contrato: DatosContrato, informe: Informe) {
    const pedido = leerLoteLomas(body.lote)
    const nombre = String(body.nombre || '')
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 120)
    const rut = normalizarRut(body.rut)
    const email = String(body.email || '')
        .trim()
        .toLowerCase()
    const celular = normalizarCelular(body.celular)

    if (!pedido?.etapa) return NextResponse.json({ error: 'Elige un terreno.' }, { status: 400 })
    if (nombre.split(' ').length < 2) return NextResponse.json({ error: 'Escribe tu nombre y apellido.' }, { status: 400 })
    if (!rut) return NextResponse.json({ error: 'El RUT no es válido.' }, { status: 400 })
    if (!CORREO_VALIDO.test(email) || email.length > 120) return NextResponse.json({ error: 'El correo no es válido.' }, { status: 400 })
    if (!celular) return NextResponse.json({ error: 'El celular no es válido.' }, { status: 400 })
    if (body.acepta_condiciones !== true || body.consentimiento_contacto !== true) {
        return NextResponse.json({ error: 'Tienes que aceptar las condiciones de la reserva.' }, { status: 400 })
    }

    let libres: LoteLomas[]
    try {
        libres = await lotesLibresLomas()
    } catch (error) {
        console.error('[reservas:lomas] No se pudieron leer los lotes:', error)
        return NextResponse.json({ error: 'No pudimos revisar los terrenos disponibles. Intenta de nuevo.' }, { status: 502 })
    }
    const lote = libres.find(l => l.etapa === pedido.etapa && l.numero === pedido.numero)
    if (!lote) {
        return NextResponse.json(
            { error: 'Ese terreno ya no está disponible. Elige otro.', lotes: libres.map(l => ({ ref: l.ref })) },
            { status: 409 },
        )
    }

    try {
        await guardarAnexo({
            proyecto: 'lomas-del-mar',
            terreno: refLomas(lote.etapa, lote.numero),
            reservaId: null,
            nombre,
            rut,
            email,
            datos: contrato,
            informe,
        })
    } catch (error) {
        console.error('[reservas:lomas] No se guardaron los datos del contrato:', error)
        return NextResponse.json({ error: 'No pudimos guardar tus datos. Intenta de nuevo.' }, { status: 500 })
    }

    const texto = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 120) : null)
    const pago = await crearPagoLomas({
        lotId: lote.id,
        sessionId: `aliminspa-${randomBytes(8).toString('hex')}`,
        name: nombre,
        email,
        phone: celular,
        rut,
        marital_status: contrato.estado_civil,
        profession: contrato.profesion,
        nationality: contrato.nacionalidad,
        address_street: contrato.calle,
        address_number: contrato.numero,
        address_commune: contrato.comuna,
        address_region: contrato.region,
        utm_source: texto(body.utm_source) || (texto(body.origen) ? 'ali' : 'aliminspa'),
        utm_medium: texto(body.utm_medium) || texto(body.origen),
        utm_campaign: texto(body.utm_campaign) || 'reserva-enlace',
    })
    if (pago.ok) return NextResponse.json({ url: pago.url, token: pago.token })
    if (pago.error === 'lot_reserved' || pago.error === 'lot_sold') {
        return NextResponse.json(
            { error: 'Alguien está pagando ese terreno en este momento. Elige otro o intenta en unos minutos.' },
            { status: 409 },
        )
    }
    console.error('[reservas:lomas] aliminlomasdelmar.com no creó el pago:', pago.status, pago.error)
    return NextResponse.json({ error: 'No pudimos conectar con Webpay. Intenta de nuevo.' }, { status: 502 })
}

/**
 * Crea la reserva y la transacción de Webpay. El lote queda apartado
 * MINUTOS_BLOQUEO minutos; el candado de la base (pg_advisory_xact_lock por
 * proyecto y lote) hace que dos personas no puedan apartar el mismo lote a la
 * vez. Devuelve la url y el token: el navegador manda el formulario a Webpay.
 */
export async function POST(request: NextRequest) {
    if (!dentroDelLimite(`reserva:${ipDe(request)}`, 6, 10 * 60 * 1000)) {
        return NextResponse.json({ error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 })
    }

    const pedido = await leerPedido(request)
    if (!pedido.ok) return NextResponse.json({ error: pedido.error }, { status: 400 })
    const { body, informe } = pedido
    const contrato = leerDatosContrato(body)
    if (!contrato.ok) return NextResponse.json({ error: contrato.error }, { status: 400 })
    if (contrato.datos.forma_pago === 'credito' && !informe) {
        return NextResponse.json({ error: 'Para comprar con crédito directo adjunta tu Informe de Deudas de la CMF.' }, { status: 400 })
    }
    // Quien compra al contado no manda el informe aunque lo haya adjuntado antes de cambiar de opción.
    const informeFinal = contrato.datos.forma_pago === 'credito' ? informe : null

    const slug = String(body.proyecto || '')
    if (slug === 'lomas-del-mar') return reservarLomas(body, contrato.datos, informeFinal)
    const proyecto = PROYECTOS_RESERVA[slug]
    if (!proyecto) return NextResponse.json({ error: 'Proyecto no disponible para reserva en línea.' }, { status: 400 })

    const lote = numeroDeLote(body.lote)
    const nombre = String(body.nombre || '')
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 120)
    const rut = normalizarRut(body.rut)
    const email = String(body.email || '')
        .trim()
        .toLowerCase()
    const celular = normalizarCelular(body.celular)

    if (!lote) return NextResponse.json({ error: 'Elige un terreno.' }, { status: 400 })
    if (nombre.split(' ').length < 2) return NextResponse.json({ error: 'Escribe tu nombre y apellido.' }, { status: 400 })
    if (!rut) return NextResponse.json({ error: 'El RUT no es válido.' }, { status: 400 })
    if (!CORREO_VALIDO.test(email) || email.length > 120) return NextResponse.json({ error: 'El correo no es válido.' }, { status: 400 })
    if (!celular) return NextResponse.json({ error: 'El celular no es válido.' }, { status: 400 })
    if (body.acepta_condiciones !== true || body.consentimiento_contacto !== true) {
        return NextResponse.json({ error: 'Tienes que aceptar las condiciones de la reserva.' }, { status: 400 })
    }

    const libres = await lotesLibres(slug)
    if (!libres.some(l => l.n === lote)) {
        return NextResponse.json({ error: 'Ese terreno ya no está disponible. Elige otro.', lotes: libres }, { status: 409 })
    }

    const ahora = new Date()
    const expira = new Date(ahora.getTime() + MINUTOS_BLOQUEO * 60 * 1000)
    // buy_order de Transbank: máximo 26 caracteres.
    const sufijo = randomBytes(4).toString('hex').toUpperCase()
    const buyOrder = `AYS${lote}-${Date.now().toString(36).toUpperCase()}${sufijo.slice(0, 3)}`.slice(0, 26)
    const folio = `RES-${sufijo}`
    const texto = (v: unknown, max = 120) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)

    let reservaId: string
    try {
        reservaId = await prisma.$transaction(async tx => {
            // ::text porque Prisma no sabe leer la columna void que devuelve la función.
            await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`${slug}:${lote}`}))::text`
            const tomada = await tx.reservaWeb.findFirst({
                where: {
                    proyecto: slug,
                    lote,
                    OR: [{ estado: 'pagada' }, { estado: 'conflicto' }, { estado: 'pendiente', expira_en: { gt: ahora } }],
                },
            })
            if (tomada) {
                // La misma persona que vuelve a intentar: se anula su intento anterior.
                if (tomada.estado === 'pendiente' && tomada.email === email) {
                    await tx.reservaWeb.update({ where: { id: tomada.id }, data: { estado: 'anulada' } })
                } else {
                    throw new Error('lote_tomado')
                }
            }
            const r = await tx.reservaWeb.create({
                data: {
                    folio,
                    proyecto: slug,
                    lote,
                    nombre,
                    rut,
                    email,
                    celular,
                    monto: proyecto.monto,
                    buy_order: buyOrder,
                    expira_en: expira,
                    origen: texto(body.origen, 40) || 'web',
                    utm_source: texto(body.utm_source),
                    utm_medium: texto(body.utm_medium),
                    utm_campaign: texto(body.utm_campaign),
                    ...columnasConsentimiento(body, request),
                },
            })
            return r.id
        })
    } catch (error) {
        if (error instanceof Error && error.message === 'lote_tomado') {
            return NextResponse.json(
                { error: 'Alguien está pagando ese terreno en este momento. Elige otro o intenta en unos minutos.' },
                { status: 409 },
            )
        }
        console.error('[reservas] No se pudo crear la reserva:', error)
        return NextResponse.json({ error: 'No pudimos iniciar la reserva. Intenta de nuevo.' }, { status: 500 })
    }

    try {
        await guardarAnexo({
            proyecto: slug,
            terreno: refLote(proyecto, lote),
            reservaId,
            nombre,
            rut,
            email,
            datos: contrato.datos,
            informe: informeFinal,
        })
    } catch (error) {
        console.error('[reservas] No se guardaron los datos del contrato:', error)
        await prisma.reservaWeb.update({ where: { id: reservaId }, data: { estado: 'anulada' } }).catch(() => {})
        return NextResponse.json({ error: 'No pudimos guardar tus datos. Intenta de nuevo.' }, { status: 500 })
    }

    try {
        const base = (process.env.RESERVA_BASE_URL || SITE.url).replace(/\/$/, '')
        const { token, url } = await webpayCrear({
            buyOrder,
            sessionId: reservaId,
            monto: proyecto.monto,
            returnUrl: `${base}/api/reservas/commit`,
        })
        await prisma.reservaWeb.update({ where: { id: reservaId }, data: { token } })
        return NextResponse.json({ url, token })
    } catch (error) {
        console.error('[reservas] Webpay no creó la transacción:', error)
        await prisma.reservaWeb.update({ where: { id: reservaId }, data: { estado: 'fallida' } }).catch(() => {})
        return NextResponse.json({ error: 'No pudimos conectar con Webpay. Intenta de nuevo.' }, { status: 502 })
    }
}
