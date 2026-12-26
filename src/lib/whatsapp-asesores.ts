/**
 * WhatsApp de cada asesor. Lo usan el enlace aliminspa.cl/wa/<asesor> y el
 * contacto que Ali entrega al agendar una visita. Solo estos tres números.
 * El CRM móvil tiene su copia en lib/whatsappAsesor.ts.
 */
export const WHATSAPP_ASESORES: Record<string, { id: string; nombre: string; numero: string }> = {
    marcela: { id: 'db1e6577-01b1-4615-b35e-0d50752452f3', nombre: 'Marcela', numero: '56956654833' },
    orlando: { id: 'a6ce92ca-f1a1-4dcf-a042-fda1c31ca485', nombre: 'Orlando', numero: '56973077128' },
    barbara: { id: '77cea468-b4a5-44e6-aaa5-0a3f376affb1', nombre: 'Bárbara', numero: '56948775227' },
}

/** "56948775227" → "+56 9 4877 5227". */
const aLaVista = (n: string) => n.replace(/^56(9)(\d{4})(\d{4})$/, '+56 $1 $2 $3')

export function contactoDeAsesor(asesorId: string | null | undefined) {
    const slug = Object.keys(WHATSAPP_ASESORES).find(s => WHATSAPP_ASESORES[s].id === asesorId)
    if (!slug) return null
    const a = WHATSAPP_ASESORES[slug]
    return { slug, nombre: a.nombre, telefono: aLaVista(a.numero) }
}
