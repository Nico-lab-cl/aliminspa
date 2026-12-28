'use client'

import { useState, FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { getUtmParams, newEventId, trackGoogleAdsLead } from '@/lib/track'
import ConsentimientoFormulario, { useConsentimiento } from '@/components/consent/ConsentimientoFormulario'
import { calcular, etiquetaLead, formatoPesos, type PlanCredito } from './calculo'
import styles from './CalculadoraCredito.module.css'
import { BTN_NAVIDAD } from '@/components/navidad/Navidad'

// Nombre fijo para el Pixel y la CAPI. Va aparte de la etiqueta del lead, que
// cambia con cada cálculo: si el content_name llevara los montos, los reportes
// de Ads quedarían partidos en un evento distinto por persona.
const NOMBRE_PAGINA = 'Calculadora Crédito'

type TrackingWindow = Window & {
    fbq?: (action: string, event: string, data: Record<string, string>, opts: { eventID: string }) => void
    AliminCRM?: { identify: (contact: Record<string, string>) => Promise<unknown> }
}

const getCookie = (name: string) => {
    if (typeof document === 'undefined') return undefined
    const parts = `; ${document.cookie}`.split(`; ${name}=`)
    if (parts.length === 2) return parts.pop()?.split(';').shift()
    return undefined
}

/** Los montos se escriben con puntos de miles mientras se tipean; se guarda solo el número. */
const aNumero = (texto: string) => Number(texto.replace(/\D/g, '')) || 0
const conPuntos = (n: number) => (n ? n.toLocaleString('es-CL') : '')

interface Props {
    /** Dónde está la calculadora: va en la etiqueta del lead ("Crédito - Lomas del Mar | …"). */
    origen?: string
    /** Tamaños de terreno con su plan. Con dos o más se muestra un selector y parte con el primero. */
    planes: PlanCredito[]
    /** Título sobre la calculadora; null cuando la página ya lo pone en su H1. */
    titulo?: string | null
}

export default function CalculadoraCredito({
    origen,
    planes,
    titulo = 'Calculadora de cuotas',
}: Props) {
    const router = useRouter()
    const [plan, setPlan] = useState(0)
    const [pie, setPie] = useState(planes[0].datos.pie)
    const [form, setForm] = useState({ nombre: '', email: '', celular: '', ciudad: '' })
    const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
    const consentimiento = useConsentimiento()

    const resultado = calcular(planes[plan].terreno, pie)
    const { estado, plan: planDelPie, cuotas } = resultado.segunPie

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault()
        if (estado === 'bajo') return
        setStatus('loading')

        // El tamaño elegido va junto al origen: "Crédito - Lomas del Mar 390 m² | …".
        const etiqueta = etiquetaLead(resultado, [origen, planes[plan].etiqueta].filter(Boolean).join(' '))

        try {
            // Compartido entre el Pixel del navegador y la CAPI del servidor
            // para que Meta cuente un solo Lead.
            const eventId = newEventId()

            const res = await fetch('/api/leads', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...form,
                    proyecto: etiqueta,
                    content_name: NOMBRE_PAGINA,
                    fbp: getCookie('_fbp'),
                    fbc: getCookie('_fbc'),
                    eventId,
                    ...getUtmParams(),
                    ...consentimiento.datos(),
                }),
            })

            if (!res.ok) throw new Error('Error al enviar')

            trackGoogleAdsLead(eventId, { email: form.email, telefono: form.celular })

            const w = window as TrackingWindow
            w.fbq?.('track', 'Lead', {
                content_name: NOMBRE_PAGINA,
                content_category: 'Real Estate',
                currency: 'CLP',
            }, { eventID: eventId })

            if (w.AliminCRM) {
                const nameParts = form.nombre.trim().split(/\s+/)
                w.AliminCRM.identify({
                    email: form.email,
                    firstName: nameParts[0] || '',
                    lastName: nameParts.slice(1).join(' ') || '',
                    phone: form.celular,
                    project: etiqueta,
                    source: `Sitio Web - ${NOMBRE_PAGINA}${origen ? ` - ${origen}` : ''}`,
                }).catch((err) => console.error('Error de tracking CRM:', err))
            }

            router.push('/gracias')
        } catch {
            setStatus('error')
            setTimeout(() => setStatus('idle'), 4000)
        }
    }

    return (
        <form className={styles.tarjeta} onSubmit={handleSubmit}>
            {titulo && <div className={styles.titulo}>{titulo}</div>}

            {planes.length > 1 && (
                <div className={styles.planes} role="group" aria-label="Tamaño del terreno">
                    {planes.map((p, i) => (
                        <button
                            key={p.etiqueta}
                            type="button"
                            className={`${styles.plan} ${i === plan ? styles.planActivo : ''}`}
                            aria-pressed={i === plan}
                            onClick={() => {
                                setPlan(i)
                                setPie(p.datos.pie)
                            }}
                        >
                            {p.etiqueta}
                        </button>
                    ))}
                </div>
            )}

            <div className={styles.calculadora}>
                <label className={styles.fila}>
                    <span className={styles.etiqueta}>Pie</span>
                    <span className={styles.monto}>
                        <span className={styles.signo}>$</span>
                        <input
                            type="text"
                            inputMode="numeric"
                            className={styles.inputMonto}
                            value={conPuntos(pie)}
                            onChange={(e) => setPie(aNumero(e.target.value))}
                            aria-label="Pie"
                        />
                    </span>
                </label>

                {/* Lo que sigue sale del plan que corresponde a ese pie: se muestra, no se edita. */}
                <div className={`${styles.fila} ${styles.fija}`}>
                    <span className={styles.etiqueta}>Valor total del terreno</span>
                    <span className={styles.valorFijo}>{formatoPesos(resultado.valorTotal)}</span>
                </div>
                <div className={`${styles.fila} ${styles.fija}`}>
                    <span className={styles.etiqueta}>Valor dividendo, desde</span>
                    <span className={styles.valorFijo}>{formatoPesos(resultado.dividendo)}</span>
                </div>
                <div className={`${styles.fila} ${styles.resultado}`} aria-live="polite">
                    <span className={styles.etiqueta}>Número de dividendos</span>
                    <output className={styles.valorResultado}>
                        {cuotas ?? '—'}
                    </output>
                </div>
            </div>

            <p className={styles.nota}>
                Cálculo referencial. El dividendo se ajusta una vez al año. Déjanos tus datos y un asesor te contacta para revisar este plan contigo.
            </p>

            <div className={styles.campos}>
                <input
                    type="text"
                    className={styles.input}
                    placeholder="Tu nombre"
                    required
                    autoComplete="name"
                    value={form.nombre}
                    onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                />
                <input
                    type="email"
                    className={styles.input}
                    placeholder="tu@email.com"
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                <input
                    type="tel"
                    className={styles.input}
                    placeholder="+56 9 1234 5678"
                    required
                    autoComplete="tel"
                    inputMode="tel"
                    value={form.celular}
                    onChange={(e) => setForm({ ...form, celular: e.target.value })}
                />
                <input
                    type="text"
                    className={styles.input}
                    placeholder="¿Desde dónde nos contactas?"
                    required
                    autoComplete="address-level2"
                    value={form.ciudad}
                    onChange={(e) => setForm({ ...form, ciudad: e.target.value })}
                />
            </div>

            <ConsentimientoFormulario consentimiento={consentimiento} />

            <button
                type="submit"
                className={`${styles.boton} btn-destello ${BTN_NAVIDAD}`}
                disabled={status === 'loading' || estado === 'bajo'}
            >
                {status === 'loading' ? 'Enviando...' : 'Quiero este plan de pago →'}
            </button>

            {estado === 'bajo' && (
                <div className={styles.aviso}>El pie mínimo de este terreno es {formatoPesos(planDelPie.pieMin)}.</div>
            )}
            {estado === 'alto' && (
                <div className={styles.aviso}>Con ese pie, un asesor te arma el plan. Déjanos tus datos.</div>
            )}
            {status === 'error' && (
                <div className={styles.error}>Error al enviar. Intenta nuevamente.</div>
            )}
        </form>
    )
}
