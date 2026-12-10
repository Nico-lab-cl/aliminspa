'use client'

/**
 * «Déjanos tus datos y un asesor te cotiza»: formulario de un solo paso,
 * debajo del bloque de la CMF.
 *
 * Toma el plan elegido en «Tu plan, en pesos» (con «Cambiar» se vuelve ahí),
 * y pide nombre, celular, correo y comuna. Se envía como lead (/api/leads),
 * igual que el formulario de la portada.
 *
 * Sin calendario (Nicolás, 10-12-2026): el formulario se hacía muy largo en
 * el celular. Quien quiere visitar va a la agenda de Lomas del Mar
 * (/agendar-visita), que reserva el bloque de verdad.
 */

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarDays } from 'lucide-react'
import ConsentimientoFormulario, { useConsentimiento } from '@/components/consent/ConsentimientoFormulario'
import { getUtmParams, newEventId, trackGoogleAdsLead } from '@/lib/track'
import { REGIONES } from '@/app/venta-de-terrenos-litoral-central/regiones'
import { PLANES_VERANO, clp, type PlanVerano } from './planes'
import styles from './Verano.module.css'

const ETIQUETA = 'Lomas del Mar - Verano - Cotiza con asesor'
const UTM_VERANO = { utm_source: 'meta', utm_medium: 'paid_social', utm_campaign: 'lomasdelmar_verano' }
const OTRA = 'Otra comuna'

const COMUNAS_RM = [...(REGIONES.find((r) => r.region.startsWith('Región Metropolitana'))?.comunas ?? [])].sort((a, b) =>
    a.localeCompare(b, 'es')
)

const PASOS = ['Dejas tus datos', 'Un asesor te cotiza por WhatsApp', 'Visitas el terreno']


type CampoAsesor = 'nombre' | 'celular' | 'email' | 'comuna' | 'comunaOtra'

function validar(campo: CampoAsesor, valor: string): string | null {
    const v = valor.trim()
    switch (campo) {
        case 'nombre':
            return v.length >= 3 ? null : 'Escribe tu nombre.'
        case 'celular': {
            const n = v.replace(/\D/g, '').replace(/^56/, '')
            return /^9\d{8}$/.test(n) ? null : 'Revisa tu celular: 9 dígitos, empieza con 9.'
        }
        case 'email':
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : 'Revisa tu correo.'
        case 'comuna':
            return v ? null : 'Elige tu comuna.'
        case 'comunaOtra':
            return v.length >= 3 ? null : 'Escribe tu comuna.'
    }
}

function getCookie(nombre: string) {
    const partes = ('; ' + document.cookie).split('; ' + nombre + '=')
    return partes.length === 2 ? partes.pop()?.split(';').shift() : undefined
}

export default function CotizaAsesor({ plan, onElegirPlan }: { plan: PlanVerano; onElegirPlan: (id: PlanVerano['id']) => void }) {
    const router = useRouter()
    const consentimiento = useConsentimiento()

    const [datos, setDatos] = useState({ nombre: '', celular: '', email: '', comuna: '', comunaOtra: '' })
    const [errores, setErrores] = useState<Partial<Record<CampoAsesor, string | null>>>({})
    const [estado, setEstado] = useState<'idle' | 'enviando' | 'error'>('idle')
    /* Contado por tamaño (Nicolás, 10-12-2026): si se elige, manda sobre el plan con crédito. */
    const [contado, setContado] = useState<200 | 390 | null>(null)
    const valorContado = contado === 390 ? 41_000_000 : 33_000_000
    const etiquetaPlan = contado ? `Contado ${contado} m²` : plan.etiqueta


    const comunaEsOtra = datos.comuna === OTRA
    const camposValidar: CampoAsesor[] = ['nombre', 'celular', 'email', 'comuna', ...(comunaEsOtra ? (['comunaOtra'] as const) : [])]

    const cambiar = (c: CampoAsesor) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const valor = e.target.value
        setDatos((d) => ({ ...d, [c]: valor }))
        if (errores[c]) setErrores((er) => ({ ...er, [c]: validar(c, valor) }))
    }
    const alSalir = (c: CampoAsesor) => () => setErrores((er) => ({ ...er, [c]: validar(c, datos[c]) }))

    const enviar = async (e: FormEvent) => {
        e.preventDefault()
        const nuevos = Object.fromEntries(camposValidar.map((c) => [c, validar(c, datos[c])]))
        setErrores(nuevos)
        if (Object.values(nuevos).some(Boolean)) return
        if (!consentimiento.contacto) {
            setEstado('error')
            return
        }

        setEstado('enviando')
        try {
            const eventId = newEventId()
            const ciudad = comunaEsOtra ? datos.comunaOtra.trim() : `${datos.comuna} (Región Metropolitana)`
            // El asesor ve el plan elegido en la etiqueta del lead.
            const proyecto = `${ETIQUETA} - ${etiquetaPlan}`
            const payload = {
                nombre: datos.nombre.trim(),
                email: datos.email.trim(),
                celular: datos.celular.trim(),
                ciudad,
                proyecto,
                como_conocio: null,
                ...getUtmParams(UTM_VERANO),
                fbp: getCookie('_fbp'),
                fbc: getCookie('_fbc'),
                eventId,
                ...consentimiento.datos(),
            }
            const res = await fetch('/api/leads', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            })
            if (!res.ok) throw new Error('Error al enviar')

            trackGoogleAdsLead(eventId, { email: payload.email, telefono: payload.celular })
            const w = window as unknown as {
                fbq?: (...args: unknown[]) => void
                AliminCRM?: { identify: (c: Record<string, string>) => Promise<unknown> }
            }
            w.fbq?.('track', 'Lead', { content_name: ETIQUETA, content_category: 'Real Estate', currency: 'CLP' }, { eventID: eventId })
            if (w.AliminCRM) {
                const [firstName = '', ...resto] = payload.nombre.split(/\s+/)
                w.AliminCRM.identify({
                    email: payload.email,
                    firstName,
                    lastName: resto.join(' '),
                    phone: payload.celular,
                    project: proyecto,
                    source: 'Sitio Web',
                }).catch((err: unknown) => console.error('CRM Identify Error:', err))
            }
            router.push(contado ? '/gracias?plan=contado' : '/gracias')
        } catch (err) {
            console.error(err)
            setEstado('error')
        }
    }

    const etiquetaCampo = (c: CampoAsesor, texto: string) => (
        <label htmlFor={`ca-${c}`}>{texto}</label>
    )
    const errorCampo = (c: CampoAsesor) =>
        errores[c] && (
            <p className={styles.error} id={`ca-${c}-error`}>
                {errores[c]}
            </p>
        )
    const propsCampo = (c: CampoAsesor) => ({
        id: `ca-${c}`,
        name: c,
        value: datos[c],
        onChange: cambiar(c),
        onBlur: alSalir(c),
        'aria-invalid': errores[c] ? true : undefined,
        'aria-describedby': errores[c] ? `ca-${c}-error` : undefined,
    })

    return (
        <form className={styles.asesor} id="cotiza-asesor" onSubmit={enviar} noValidate>
            <h2 className={styles.asesorTitulo}>Déjanos tus datos y un asesor te cotiza</h2>
            <p className={styles.asesorBajada}>El simulador es referencial: tu cotización exacta te la arma un asesor de Alimin.</p>

            <ol className={styles.asesorPasos}>
                {PASOS.map((p, i) => (
                    <li key={p}>
                        <span>{i + 1}</span>
                        {p}
                    </li>
                ))}
            </ol>

            {/* Los mismos 4 planes de «Tu plan, en pesos»: se cambia aquí sin subir. */}
            <fieldset className={styles.asesorPlanes}>
                <legend>¿Qué plan te interesa?</legend>
                <div className={styles.pestanas}>
                    {PLANES_VERANO.map((p) => (
                        <button
                            key={p.id}
                            type="button"
                            className={styles.pestana}
                            aria-pressed={!contado && plan.id === p.id}
                            onClick={() => {
                                setContado(null)
                                onElegirPlan(p.id)
                            }}
                        >
                            {p.etiqueta}
                        </button>
                    ))}
                    {([200, 390] as const).map((m2) => (
                        <button key={m2} type="button" className={styles.pestana} aria-pressed={contado === m2} onClick={() => setContado(m2)}>
                            Contado {m2} m²
                        </button>
                    ))}
                </div>
                <p className={styles.asesorPlanResumen}>
                    {contado ? (
                        <>
                            Valor contado <strong>{clp(valorContado)}</strong> · terreno de {contado} m²
                        </>
                    ) : (
                        <>
                            Pie <strong>{clp(plan.pie)}</strong> · cuota año 1 <strong>{clp(plan.cuotaInicial)}</strong> · {plan.cuotas} cuotas
                        </>
                    )}
                </p>
            </fieldset>

            <div className={styles.camposGrid}>
                <div className={styles.campo}>
                    {etiquetaCampo('nombre', 'Nombre')}
                    <input {...propsCampo('nombre')} type="text" autoComplete="name" placeholder="Tu nombre" />
                    {errorCampo('nombre')}
                </div>
                <div className={styles.campo}>
                    {etiquetaCampo('celular', 'Celular (WhatsApp)')}
                    <input {...propsCampo('celular')} type="tel" autoComplete="tel" inputMode="tel" placeholder="+56 9" />
                    {errorCampo('celular')}
                </div>
                <div className={styles.campo}>
                    {etiquetaCampo('email', 'Correo')}
                    <input {...propsCampo('email')} type="email" autoComplete="email" inputMode="email" placeholder="tu@correo.cl" />
                    {errorCampo('email')}
                </div>
                <div className={styles.campo}>
                    {etiquetaCampo('comuna', 'Comuna')}
                    <select {...propsCampo('comuna')} className={styles.asesorSelect}>
                        <option value="" disabled>
                            Elige tu comuna
                        </option>
                        {COMUNAS_RM.map((c) => (
                            <option key={c} value={c}>
                                {c}
                            </option>
                        ))}
                        <option value={OTRA}>{OTRA}</option>
                    </select>
                    {errorCampo('comuna')}
                </div>
                {comunaEsOtra && (
                    <div className={styles.campo}>
                        {etiquetaCampo('comunaOtra', '¿Cuál comuna?')}
                        <input {...propsCampo('comunaOtra')} type="text" autoComplete="address-level2" />
                        {errorCampo('comunaOtra')}
                    </div>
                )}
            </div>

            <a className={styles.asesorAgenda} href="/agendar-visita">
                <CalendarDays size={22} strokeWidth={1.75} aria-hidden />
                <span>
                    <strong>¿Quieres conocer el terreno?</strong> Agenda tu visita a Lomas del Mar
                </span>
                <span aria-hidden>→</span>
            </a>

            <ConsentimientoFormulario
                consentimiento={consentimiento}
                textoContacto="y que Alimin use mis datos para responder esta cotización."
                style={{ margin: '4px 0 16px' }}
            />

            <button type="submit" className={styles.btnPrincipal} disabled={estado === 'enviando'}>
                {estado === 'enviando' ? 'Enviando…' : 'Quiero mi cotización'}
            </button>

            {estado === 'error' && (
                <p className={styles.envioError} role="alert">
                    {consentimiento.contacto
                        ? 'No pudimos enviar tus datos. Inténtalo de nuevo o escríbenos por WhatsApp.'
                        : 'Marca la casilla para que podamos responder tu cotización.'}
                </p>
            )}

            <div className={styles.asesorPie}>
                <img src="/images/asesores/marcela-avatar.webp" alt="" width={48} height={48} loading="lazy" />
                <p>Un asesor te escribe por WhatsApp en minutos, de 9 a 21 h, con tu cotización. Sin compromiso.</p>
            </div>
        </form>
    )
}
