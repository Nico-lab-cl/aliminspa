import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { PROYECTOS_RESERVA, clp, lotesLibres, numeroDeLote, refLote } from '@/lib/reservas'
import { leerLoteLomas, lotesLibresLomas, refLomas } from '@/lib/reservas-lomas'
import ReservaForm, { Tarjetas, type LoteOpcion } from './ReservaForm'
import VideoTestimonio from './VideoTestimonio'
import s from './reserva.module.css'

// Reserva en línea con Webpay (21-11-2026; rediseño 09-12-2026 para el tour
// virtual: formulario en 3 pasos que construye confianza). Fuera del grupo
// (main), como /cotizar: sin menú ni footer, el único objetivo es reservar.
// Noindex: se llega desde el enlace que manda Ali, un asesor o el tour.
//   - arena-y-sol: lotes del plano y Webpay de este sitio (lib/reservas.ts).
//   - lomas-del-mar: lotes, monto y Webpay de aliminlomasdelmar.com
//     (lib/reservas-lomas.ts).
//
// Todo lo que se promete acá sale de la ficha de Ali (lib/ali/conocimiento.ts):
// nada de recepción final, subdivisión aprobada ni entrega inmediata, y el rol
// propio siempre en futuro.

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
    title: { absolute: 'Reserva tu terreno | Alimin' },
    robots: { index: false, follow: false },
}

interface Datos {
    nombre: string
    bajada: string
    imagen: string
    lotes: LoteOpcion[]
    loteInicial: string | null
    noDisponible: string | null
    error?: string
}

async function datosArena(slug: string, lote: unknown): Promise<Datos | null> {
    const p = PROYECTOS_RESERVA[slug]
    if (!p) return null
    const libres = await lotesLibres(slug)
    const pedido = numeroDeLote(lote)
    const inicial = pedido && libres.some(l => l.n === pedido) ? refLote(p, pedido) : null
    return {
        nombre: p.nombre,
        bajada: 'Terrenos de 200 m² en El Tabo, a 8 minutos de la playa, en condominio cerrado con portón.',
        imagen: '/images/reservar/hero-arena-y-sol.webp',
        lotes: libres.map(l => ({
            ref: l.ref,
            corto: l.ref,
            etiqueta: `Terreno ${l.ref}`,
            monto: p.monto,
        })),
        loteInicial: inicial,
        noDisponible: pedido && !inicial ? refLote(p, pedido) : null,
    }
}

/**
 * Tamaño comercial del lote (200 o 390 m²). La superficie exacta del plano no
 * es la de la escritura: esa se confirma con el asesor y en la visita.
 */
function tamano(area: number | null | undefined): number | undefined {
    if (!area) return undefined
    return area < 300 ? 200 : 390
}

async function datosLomas(lote: unknown): Promise<Datos> {
    const base = {
        nombre: 'Lomas del Mar',
        bajada: 'Terrenos de 200 y 390 m² en El Tabo, a 10 minutos de la playa, rodeados de naturaleza.',
        imagen: '/images/reservar/hero-lomas-del-mar.webp',
    }
    try {
        const libres = await lotesLibresLomas()
        const pedido = leerLoteLomas(lote)
        const ref = pedido?.etapa ? refLomas(pedido.etapa, pedido.numero) : null
        const inicial = ref && libres.some(l => l.ref === ref) ? ref : null
        return {
            ...base,
            lotes: libres.map(l => ({
                ref: l.ref,
                corto: l.numero,
                etiqueta: `Etapa ${l.etapa} · Terreno ${l.numero}${tamano(l.area) ? ` (${tamano(l.area)} m²)` : ''}`,
                grupo: `Etapa ${l.etapa}`,
                area: tamano(l.area),
                monto: l.reserva,
            })),
            loteInicial: inicial,
            noDisponible: ref && !inicial ? ref.replace(/^E(\d)-/, 'Etapa $1 · Terreno ') : null,
        }
    } catch (error) {
        console.error('[reservar] No se pudieron leer los lotes de Lomas del Mar:', error)
        return {
            ...base,
            lotes: [],
            loteInicial: null,
            noDisponible: null,
            error: 'No pudimos cargar los terrenos disponibles en este momento. Intenta de nuevo en unos minutos.',
        }
    }
}

const RESPALDOS = [
    {
        icono: '🏡',
        titulo: 'Más de 200 familias',
        texto: 'ya tienen su terreno con Alimin en El Tabo.',
    },
    {
        icono: '✍️',
        titulo: 'Firma notarial digital',
        texto: 'Tu contrato de reserva y tu compraventa se firman con firma notarial digital.',
    },
    {
        icono: '✅',
        titulo: 'Un proyecto ya entregado',
        texto: 'Libertad y Alegría, en El Tabo, está terminado y entregado.',
        enlace: { href: '/proyectos/libertad-y-alegria', texto: 'Míralo aquí' },
    },
    {
        icono: '💧',
        titulo: 'Agua certificada',
        texto: 'Agua de pozo potabilizada y certificada por la SEREMI de Salud, sin cuenta de agua.',
    },
    {
        icono: '⚡',
        titulo: 'Luz incluida',
        texto: 'Luz con medidor incluido y el terreno se entrega limpio.',
    },
    {
        icono: '📄',
        titulo: 'Terrenos urbanos',
        texto: 'Se van a entregar con rol propio y escritura a tu nombre.',
    },
    {
        icono: '🤝',
        titulo: 'Crédito directo',
        texto: 'Pie y cuotas en pesos, sin banco y sin aval.',
    },
]

const PREGUNTAS = [
    {
        p: '¿Es seguro pagar aquí?',
        r: 'Sí. Pagas con tu tarjeta de débito o crédito a través de Transbank, en una conexión segura, y nunca vemos los datos de tu tarjeta. Además, tu contrato de reserva y tu compraventa quedan respaldados con firma notarial digital.',
    },
    {
        p: '¿Qué pasa después de pagar?',
        r: 'El terreno queda reservado a tu nombre y el equipo de postventa se pone en contacto contigo. Automáticamente recibes el contrato de reserva para firmarlo de forma digital, y después el contrato de compraventa, con el que empiezas a pagar tu terreno.',
    },
    {
        p: '¿Cuánto tiempo tengo para el pie?',
        r: 'Tienes 10 días corridos para pagar el pie y firmar la promesa de compraventa. Al firmar se pagan $350.000 de gastos operacionales, que incluyen gastos administrativos, honorarios, abogado y notaría.',
    },
    {
        p: '¿Me devuelven la reserva si me arrepiento?',
        r: 'No. La reserva no se devuelve si decides no seguir, porque durante ese tiempo el terreno queda fuera de venta para otras personas. Por eso te recomendamos reservar cuando ya lo tengas decidido.',
    },
    {
        p: '¿Puedo conocer el terreno antes o después?',
        r: 'Sí. Puedes visitar el proyecto cuando quieras, antes o después de reservar. La visita es gratis y te acompaña un asesor.',
    },
    {
        p: '¿Dónde veo mis pagos?',
        r: 'Tienes acceso a nuestro portal de pagos. Ahí ves el estado de tu terreno, tus pagos, tus documentos y las noticias del proyecto.',
    },
]

export default async function ReservarPage({
    params,
    searchParams,
}: {
    params: Promise<{ proyecto: string }>
    searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
    const { proyecto: slug } = await params
    const q = await searchParams
    const d = slug === 'lomas-del-mar' ? await datosLomas(q.lote) : await datosArena(slug, q.lote)
    if (!d) notFound()

    const texto = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)
    const montos = [...new Set(d.lotes.map(l => l.monto))]
    const monto = montos.length === 1 ? clp(montos[0]) : null

    return (
        <main className={s.pagina}>
            <header className={s.hero}>
                <Image src={d.imagen} alt={`Terrenos de ${d.nombre} en El Tabo`} fill priority sizes="100vw" className={s.heroFoto} />
                <div className={s.heroVelo} />
                <Image src="/images/logo-alimin.webp" alt="Alimin" width={192} height={108} className={s.logo} />
                <div className={s.heroContenido}>
                    <p className={s.antetitulo}>Reserva en línea</p>
                    <h1 className={s.titulo}>Reserva tu terreno en {d.nombre}</h1>
                    <p className={s.bajada}>{d.bajada}</p>
                    <ul className={s.sellos}>
                        <li>Pago seguro con débito o crédito</li>
                        <li>Más de 200 familias con su terreno</li>
                        <li>Contratos con firma notarial digital</li>
                    </ul>
                </div>
            </header>

            <div className={s.contenedor}>
                {q.cancelada ? <p className={s.aviso}>Anulaste el pago. El terreno quedó libre y puedes intentarlo de nuevo.</p> : null}
                {d.noDisponible ? <p className={s.aviso}>{d.noDisponible} ya no está disponible. Elige otro de la lista.</p> : null}
                {d.error ? <p className={s.aviso}>{d.error}</p> : null}

                <div className={s.columnas}>
                    <section className={s.tarjetaForm} aria-label="Formulario de reserva">
                        {d.error ? (
                            <p className={s.ayuda}>Mientras tanto, puedes revisar el respaldo del proyecto y las preguntas frecuentes.</p>
                        ) : (
                            <ReservaForm
                                proyecto={{ slug, nombre: d.nombre }}
                                lotes={d.lotes}
                                loteInicial={d.loteInicial}
                                origen={texto(q.origen) || null}
                                utm={{
                                    utm_source: texto(q.utm_source) || null,
                                    utm_medium: texto(q.utm_medium) || null,
                                    utm_campaign: texto(q.utm_campaign) || null,
                                }}
                            />
                        )}
                    </section>

                    <aside className={s.lateral}>
                        <div className={s.tarjeta}>
                            <h2 className={s.subtitulo}>Tu terreno está respaldado</h2>
                            <ul className={s.respaldos}>
                                {RESPALDOS.map(r => (
                                    <li key={r.titulo}>
                                        <span className={s.respaldoIcono} aria-hidden="true">
                                            {r.icono}
                                        </span>
                                        <span>
                                            <b>{r.titulo}</b> {r.texto}{' '}
                                            {r.enlace ? (
                                                <a href={r.enlace.href} target="_blank" rel="noopener" className={s.enlace}>
                                                    {r.enlace.texto}
                                                </a>
                                            ) : null}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className={s.tarjeta}>
                            <h2 className={s.subtitulo}>Medios de pago</h2>
                            <p className={s.ayuda}>
                                Pagas la reserva con tarjeta de débito o crédito, en una conexión segura de Transbank.
                            </p>
                            <Tarjetas />
                        </div>
                    </aside>
                </div>

                <section className={s.bloqueSigue} aria-label="Así sigue tu compra">
                    <div className={`${s.tarjeta} ${s.sigue}`}>
                        <h2 className={s.subtitulo}>Así sigue tu compra</h2>
                        <ol className={s.linea}>
                            <li>
                                <b>Pagas la reserva</b>{' '}
                                {monto ? (
                                    <>
                                        de <b>{monto}</b>{' '}
                                    </>
                                ) : null}
                                y el equipo de postventa se pone en contacto contigo.
                            </li>
                            <li>
                                <b>Recibes el contrato de reserva</b> automáticamente, para firmarlo con firma notarial digital.
                            </li>
                            <li>
                                <b>Dentro de 10 días</b> pagas el pie y firmas la promesa de compraventa, también con firma notarial
                                digital. Al firmar se pagan $350.000 de gastos operacionales y empiezas a pagar tu terreno.
                            </li>
                            <li>
                                <b>Entras a tu portal de pagos</b>, donde ves el estado de tu terreno, tus pagos, documentos y noticias.
                            </li>
                        </ol>
                    </div>
                </section>

                <section className={s.bloque} aria-label="Lo que dicen nuestros clientes">
                    <h2 className={s.tituloBloque}>Familias que ya dieron el paso</h2>
                    <div className={s.testimonios}>
                        <VideoTestimonio />
                        <figure className={s.resena}>
                            <div className={s.estrellas} aria-label="5 estrellas">
                                ★★★★★
                            </div>
                            <blockquote>
                                “Excelente lugar, amo mi terreno aquí en El Tabo. Desde que invertí con ustedes mi vida mejoró. Me costó
                                confiar pero me atreví a dar el primer paso y ahora estoy feliz.”
                            </blockquote>
                            <figcaption>Sebastián Ullbrish · reseña en Google</figcaption>
                        </figure>
                        <a className={s.entregado} href="/proyectos/libertad-y-alegria" target="_blank" rel="noopener">
                            <Image
                                src="/assets/proyectos/libertad-y-alegria.webp"
                                alt="Proyecto Libertad y Alegría, terminado y entregado"
                                fill
                                sizes="(max-width: 820px) 100vw, 33vw"
                            />
                            <span className={s.entregadoTexto}>
                                <b>Libertad y Alegría</b>
                                Terminado y entregado en El Tabo. Ver proyecto →
                            </span>
                        </a>
                    </div>
                </section>

                <section className={s.bloque} aria-label="Preguntas frecuentes">
                    <h2 className={s.tituloBloque}>Antes de reservar</h2>
                    <div className={s.preguntas}>
                        {PREGUNTAS.map(x => (
                            <details key={x.p} className={s.pregunta}>
                                <summary>{x.p}</summary>
                                <p>{x.r}</p>
                            </details>
                        ))}
                    </div>
                    <p className={s.visita}>
                        ¿Prefieres conocerlo primero?{' '}
                        <a href="/agendar-visita" className={s.enlace}>
                            Agenda una visita gratis
                        </a>
                    </p>
                </section>
            </div>
        </main>
    )
}
