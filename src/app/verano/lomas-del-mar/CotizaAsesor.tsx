'use client'

/**
 * «Déjanos tus datos y un asesor te cotiza»: formulario de un solo paso,
 * debajo del bloque de la CMF.
 *
 * Toma el plan elegido en «Tu plan, en pesos» (con «Cambiar» se vuelve ahí),
 * pide nombre, celular, correo y comuna, y deja elegir un día y hora de visita
 * entre los horarios libres de la agenda del equipo (/api/availability), o
 * «Prefiero coordinarlo con el asesor».
 *
 * Se envía como lead (/api/leads), igual que el formulario de la portada: la
 * visita elegida va en la etiqueta del lead y el asesor la confirma por
 * WhatsApp. No reserva el bloque en el calendario.
 */

import { useEffect, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import ConsentimientoFormulario, { useConsentimiento } from '@/components/consent/ConsentimientoFormulario'
import { getUtmParams, newEventId, trackGoogleAdsLead } from '@/lib/track'
import { REGIONES } from '@/app/venta-de-terrenos-litoral-central/regiones'
import { PLANES_VERANO, clp, type PlanVerano } from './planes'
import styles from './Verano.module.css'

const ETIQUETA = 'Lomas del Mar - Verano - Cotiza con asesor'
const UTM_VERANO = { utm_source: 'meta', utm_medium: 'paid_social', utm_campaign: 'lomasdelmar_verano' }
const OTRA = 'Otra comuna'
const COORDINAR = 'coordinar'

const COMUNAS_RM = [...(REGIONES.find((r) => r.region.startsWith('Región Metropolitana'))?.comunas ?? [])].sort((a, b) =>
    a.localeCompare(b, 'es')
)

const PASOS = ['Dejas tus datos', 'Un asesor te cotiza por WhatsApp', 'Visitas el terreno']

const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const CABECERA_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

/** Celdas del mes (semana de lunes a domingo); null = hueco antes del día 1. */
function celdasMes(y: number, m: number): (string | null)[] {
    const primero = new Date(Date.UTC(y, m - 1, 1)).getUTCDay() // 0 = domingo
    const huecos = (primero + 6) % 7
    const total = new Date(Date.UTC(y, m, 0)).getUTCDate()
    const celdas: (string | null)[] = Array(huecos).fill(null)
    for (let d = 1; d <= total; d++) celdas.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
    return celdas
}

/** "2026-12-12" -> "Sáb 12" */
function diaCorto(iso: string): string {
    const [y, m, d] = iso.split('-').map(Number)
    return `${DIAS_CORTOS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d}`
}

interface Dia {
    date: string
    slots: string[]
}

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

    const [dias, setDias] = useState<Dia[] | null>(null)
    const [agendaFallo, setAgendaFallo] = useState(false)
    const [fecha, setFecha] = useState('')
    const [hora, setHora] = useState('')
    const [mes, setMes] = useState(() => {
        const hoy = new Date()
        return { y: hoy.getFullYear(), m: hoy.getMonth() + 1 }
    })

    // El mes completo en un calendario compacto: se piden 60 días para poder
    // pasar también al mes siguiente.
    useEffect(() => {
        fetch('/api/availability?days=60')
            .then((r) => (r.ok ? r.json() : Promise.reject()))
            .then((data: { days: Dia[] }) => {
                const conCupo = data.days.filter((d) => d.slots.length > 0)
                setDias(conCupo)
                if (conCupo[0]) {
                    setFecha(conCupo[0].date)
                    const [y, m] = conCupo[0].date.split('-').map(Number)
                    setMes({ y, m })
                }
            })
            .catch(() => setAgendaFallo(true))
    }, [])

    const conCupo = new Set((dias ?? []).map((d) => d.date))
    const ultimoDia = dias?.length ? dias[dias.length - 1].date : ''
    const claveMes = `${mes.y}-${String(mes.m).padStart(2, '0')}`
    const hoyIso = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santiago' })
    const puedeAtras = claveMes > hoyIso.slice(0, 7)
    const puedeAdelante = !!ultimoDia && claveMes < ultimoDia.slice(0, 7)
    const moverMes = (paso: number) =>
        setMes(({ y, m }) => {
            const n = m + paso
            return n < 1 ? { y: y - 1, m: 12 } : n > 12 ? { y: y + 1, m: 1 } : { y, m: n }
        })

    const comunaEsOtra = datos.comuna === OTRA
    const camposValidar: CampoAsesor[] = ['nombre', 'celular', 'email', 'comuna', ...(comunaEsOtra ? (['comunaOtra'] as const) : [])]
    const diaElegido = dias?.find((d) => d.date === fecha)

    const cambiar = (c: CampoAsesor) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const valor = e.target.value
        setDatos((d) => ({ ...d, [c]: valor }))
        if (errores[c]) setErrores((er) => ({ ...er, [c]: validar(c, valor) }))
    }
    const alSalir = (c: CampoAsesor) => () => setErrores((er) => ({ ...er, [c]: validar(c, datos[c]) }))

    const visita = hora === COORDINAR ? 'Coordinar con el asesor' : fecha && hora ? `${diaCorto(fecha)} ${hora}` : 'Sin elegir'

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
            // El asesor ve el plan y la visita preferida en la etiqueta del lead.
            const proyecto = `${ETIQUETA} - ${plan.etiqueta} - Visita: ${visita}`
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
            router.push('/gracias')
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
                            aria-pressed={plan.id === p.id}
                            onClick={() => onElegirPlan(p.id)}
                        >
                            {p.etiqueta}
                        </button>
                    ))}
                </div>
                <p className={styles.asesorPlanResumen}>
                    Pie <strong>{clp(plan.pie)}</strong> · cuota año 1 <strong>{clp(plan.cuotaInicial)}</strong> · {plan.cuotas} cuotas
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

            <fieldset className={styles.asesorVisita}>
                <legend>
                    <CalendarDays size={22} strokeWidth={1.75} aria-hidden />
                    ¿Cuándo te gustaría visitar el terreno?
                </legend>
                <p className={styles.asesorVisitaNota}>Horarios libres hoy en la agenda del equipo. El asesor te confirma la visita por WhatsApp.</p>

                {dias === null && !agendaFallo && <p className={styles.asesorVisitaNota}>Buscando horarios…</p>}

                {dias && dias.length > 0 && (
                    <>
                        <div className={styles.calendario}>
                            <div className={styles.calendarioMes}>
                                <button type="button" onClick={() => moverMes(-1)} disabled={!puedeAtras} aria-label="Mes anterior">
                                    <ChevronLeft size={18} aria-hidden />
                                </button>
                                <strong>
                                    {MESES[mes.m - 1]} {mes.y}
                                </strong>
                                <button type="button" onClick={() => moverMes(1)} disabled={!puedeAdelante} aria-label="Mes siguiente">
                                    <ChevronRight size={18} aria-hidden />
                                </button>
                            </div>
                            <div className={styles.calendarioGrilla} role="group" aria-label={`Días de ${MESES[mes.m - 1]}`}>
                                {CABECERA_SEMANA.map((d, i) => (
                                    <span key={i} className={styles.calendarioSemana} aria-hidden>
                                        {d}
                                    </span>
                                ))}
                                {celdasMes(mes.y, mes.m).map((iso, i) =>
                                    iso ? (
                                        <button
                                            key={iso}
                                            type="button"
                                            className={styles.calendarioDia}
                                            disabled={!conCupo.has(iso)}
                                            data-hoy={iso === hoyIso || undefined}
                                            aria-pressed={fecha === iso && hora !== COORDINAR}
                                            aria-label={`${diaCorto(iso)}${conCupo.has(iso) ? '' : ', sin horarios'}`}
                                            onClick={() => {
                                                setFecha(iso)
                                                setHora('')
                                            }}
                                        >
                                            {Number(iso.slice(8))}
                                        </button>
                                    ) : (
                                        <span key={`h${i}`} />
                                    )
                                )}
                            </div>
                        </div>
                        {diaElegido && (
                            <div className={styles.asesorHoras} role="group" aria-label="Hora de la visita">
                                {diaElegido.slots.map((h) => (
                                    <button key={h} type="button" className={styles.asesorChip} aria-pressed={hora === h} onClick={() => setHora(h)}>
                                        {h}
                                    </button>
                                ))}
                            </div>
                        )}
                    </>
                )}

                <button
                    type="button"
                    className={`${styles.asesorChip} ${styles.asesorCoordinar}`}
                    aria-pressed={hora === COORDINAR}
                    onClick={() => setHora(hora === COORDINAR ? '' : COORDINAR)}
                >
                    Prefiero coordinarlo con el asesor
                </button>
            </fieldset>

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
                <p>Un asesor te escribe por WhatsApp en minutos, de 9 a 21 h, con tu cotización y para confirmar tu visita. Sin compromiso.</p>
            </div>
        </form>
    )
}
