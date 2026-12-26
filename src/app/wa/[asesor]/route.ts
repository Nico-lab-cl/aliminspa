import { NextRequest, NextResponse } from 'next/server'
import { registrarClicWhatsapp } from '@/lib/web-chat'
import { WHATSAPP_ASESORES } from '@/lib/whatsapp-asesores'

export const dynamic = 'force-dynamic'

/**
 * Botón de WhatsApp del asesor (Nicolás, 14-12-2026). Cuando Ali ofrece un
 * asesor, el CRM pega un enlace aliminspa.cl/wa/<asesor>?l=<lead>&c=<chat>&t=<texto>
 * (lib/whatsappAsesor.ts del CRM). Acá se anota el clic en el CRM y se
 * redirige al WhatsApp del asesor con el mensaje ya escrito.
 *
 * Solo estos tres números: el enlace nunca lleva a un WhatsApp cualquiera
 * (lib/whatsapp-asesores.ts).
 */

const ID = /^[\w-]{10,60}$/
/** Vistas previas de enlaces (Meta, WhatsApp, buscadores): no son un clic de la persona. */
const ROBOT = /bot|crawl|spider|preview|facebookexternalhit|meta-externalagent|whatsapp|slack|telegram|discord/i

export async function GET(request: NextRequest, { params }: { params: Promise<{ asesor: string }> }) {
    const { asesor } = await params
    const slug = (asesor || '').toLowerCase()
    const numero = Object.hasOwn(WHATSAPP_ASESORES, slug) ? WHATSAPP_ASESORES[slug].numero : null
    if (!numero) return NextResponse.redirect(new URL('/asesores', request.url), 302)

    const q = request.nextUrl.searchParams
    const leadId = ID.test(q.get('l') || '') ? q.get('l') : null
    const conversationId = ID.test(q.get('c') || '') ? q.get('c') : null
    const texto = (q.get('t') || '').slice(0, 600)

    if (!ROBOT.test(request.headers.get('user-agent') || '') && (leadId || conversationId)) {
        // Como mucho 1,5 s: la persona no espera por la anotación.
        await Promise.race([
            registrarClicWhatsapp({ asesor: slug, leadId, conversationId }),
            new Promise(r => setTimeout(r, 1500)),
        ])
    }

    const destino = `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
    const res = NextResponse.redirect(destino, 302)
    res.headers.set('Cache-Control', 'no-store')
    res.headers.set('X-Robots-Tag', 'noindex')
    return res
}
