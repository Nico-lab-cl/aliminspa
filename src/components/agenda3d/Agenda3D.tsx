'use client'

/**
 * Agendamiento sobre el mapa 3D de Lomas del Mar.
 *
 * El recorrido es uno solo y sin recargas: el visitante entra con el vuelo de
 * dron, elige su lote tocándolo en el mapa, y el mismo panel lateral se va
 * transformando en calendario, formulario y confirmación. Convive con /reunion,
 * que sigue siendo el agendamiento genérico de los tres proyectos.
 *
 * Las horas que se ofrecen salen de /api/availability, que ya cruzó el horario
 * de atención, la brecha de 24 horas y la ocupación real del Google Calendar
 * del equipo.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import {
    ArrowRight,
    Calendar,
    Check,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    Loader2,
    MapPin,
    Ruler,
    Video,
    X,
} from 'lucide-react'
import Lote3DViewer, { Conteo, Listo, Lot, ViewerHandle, Vuelo } from './Lote3DViewer'
import EditorLotes from './EditorLotes'
import EditorPlano, { type VisorPlano } from './EditorPlano'
import { getUtmParams, newEventId, trackGoogleAdsLead } from '@/lib/track'
import { SITE } from '@/lib/constants'
import { LOMAS_DEL_MAR, type Proyecto } from './proyectos'
import styles from './Agenda3D.module.css'
import ConsentimientoFormulario, { useConsentimiento } from '@/components/consent/ConsentimientoFormulario'

/** Ventana que se le pide a la agenda, en días. */
const VENTANA_DIAS = 60

const MESES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]
const DIAS_CORTOS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']

/**
 * Qué significa cada color del mapa.
 *
 * Los colores son los mismos que usa el visor en plano-lotes.js. Si allá
 * cambian, acá también: un glosario que no coincide con el mapa es peor que
 * no tenerlo.
 */
const GLOSARIO = [
    { color: '#76d845', nombre: 'Disponible' },
    { color: '#e5484d', nombre: 'Vendido' },
    { color: '#1f7a34', nombre: 'Área verde' },
    { color: '#f2c033', nombre: 'Estacionamiento' },
    { color: '#3b82f6', nombre: 'Equip. sanitario' },
]

/**
 * Dónde queda el loteo, sobre la foto satelital de Google.
 *
 * El mapa del loteo muestra los lotes pero no dice dónde está eso en el mundo,
 * y es de lo primero que pregunta quien mira desde Santiago. Es el mismo
 * embed que usa la página del proyecto, así que los dos apuntan al mismo
 * lugar sin dos direcciones que mantener.
 *
 * `loading="lazy"` a propósito: es un iframe de un tercero y no tiene por qué
 * competir con el mapa de lotes, que es lo que el visitante vino a usar.
 */
function Ubicacion({ proyecto }: { proyecto: Proyecto }) {
    return (
        <section className={styles.ubicacion}>
            <div className={styles.ubicacionCabecera}>
                <span>Dónde queda</span>
                <a href={proyecto.mapaLugar} target="_blank" rel="noopener noreferrer">
                    Abrir en Google Maps
                </a>
            </div>
            <iframe
                src={proyecto.mapaEmbed}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title={`${proyecto.nombre} · ${proyecto.comuna}, Litoral Central`}
            />
            <p>{proyecto.ubicacionPie}</p>
        </section>
    )
}

type Step = 'lote' | 'fecha' | 'datos' | 'listo'

interface Availability {
    days: Array<{ date: string; slots: string[] }>
    liveCalendar: boolean
}

const CLP = (n: number) => '$' + Math.round(n).toLocaleString('es-CL')

/** "2026-09-18" -> "jueves 18 de septiembre" */
function fechaLarga(iso: string): string {
    const [y, m, d] = iso.split('-').map(Number)
    const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
    const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
    return `${dias[wd]} ${d} de ${MESES[m - 1].toLowerCase()}`
}

export default function Agenda3D({
    proyecto = LOMAS_DEL_MAR,
    embebido = false,
}: {
    proyecto?: Proyecto
    /** Montado dentro de una landing: el mapa no toma la rueda ni el dedo
        hasta que la persona lo toca, para que pueda seguir bajando la página. */
    embebido?: boolean
}) {
    /* El mapa se muestra de entrada. Antes había una portada con el vuelo de
       dron y un botón para entrar, pero quien abre este enlace viene a elegir
       un lote: la portada era una pantalla de más entre el clic y el mapa. */
    const [started] = useState(true)
    const [step, setStep] = useState<Step>('lote')
    const consentimiento = useConsentimiento()
    const [mapaActivo, setMapaActivo] = useState(!embebido)
    const mapaRef = useRef<HTMLElement | null>(null)

    const viewer = useRef<ViewerHandle | null>(null)
    const [viewerReady, setViewerReady] = useState(false)
    const [conteo, setConteo] = useState<Conteo | null>(null)

    const [lot, setLot] = useState<Lot | null>(null)
    /* El plano de dron arranca en el mismo instante que el acercamiento y se
       funde mientras la cámara baja: el video tambien desciende, asi que los
       dos movimientos se encadenan y se lee como un solo viaje. Si entra
       despues, se nota el corte. */
    const [llegada, setLlegada] = useState(false)
    const videoLlegada = useRef<HTMLVideoElement | null>(null)

    /* El video de la portada se elige recien en el cliente: en el servidor no
       se sabe el tamaño de pantalla, y mandar el de escritorio a un celular
       eran 1,6 MB en vez de 430 KB. Hasta que se resuelve se ve el poster. */
    const [movil, setMovil] = useState<boolean | null>(null)
    /* En celular, tocar un lote ya no levanta la ficha entera: taparia el
       plano de dron justo cuando termina de aterrizar. Sale una barra abajo
       con el lote y sus acciones, y la ficha se abre recien si se pide. */
    const [fichaAbierta, setFichaAbierta] = useState(false)
    const [ahorroDatos, setAhorroDatos] = useState(false)
    const [stage, setStage] = useState(0)

    /* Modo de calce: se entra con /agendar-visita?calce=1. Sirve para hacer
       coincidir la panorámica del dron con los lotes una sola vez; el
       visitante normal nunca lo ve. */
    const [calce, setCalce] = useState(false)
    /* Editor de lotes: /agendar-visita?editor=1. Los coloca el equipo mirando
       la foto; el visitante normal nunca lo ve. */
    const [editor, setEditor] = useState(false)
    /* El plano cenital tiene su propio editor: acá no se mueven polígonos, se
       les pone número, etapa y zona a los lotes que ya salieron del dibujo. */
    const [plano, setPlano] = useState(false)
    // El hijo necesita el visor como estado, no como ref: con un ref no se
    // entera de que ya está montado.
    const [handle, setHandle] = useState<ViewerHandle | null>(null)
    const [al, setAl] = useState<Vuelo | null>(null)
    const [guardado, setGuardado] = useState('')
    const [alineando, setAlineando] = useState(false)
    // Opacidad de la vista del dron sobre la ortofoto mientras se calza.
    const [mezcla, setMezcla] = useState(0.5)

    const [avail, setAvail] = useState<Availability | null>(null)
    const [availFailed, setAvailFailed] = useState(false)
    const [month, setMonth] = useState(() => {
        const now = new Date()
        return { year: now.getFullYear(), month: now.getMonth() + 1 }
    })
    const [date, setDate] = useState('')
    const [time, setTime] = useState('')

    const [form, setForm] = useState({ nombre: '', celular: '', email: '' })
    const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
    const [errorMsg, setErrorMsg] = useState('')
    const [meetLink, setMeetLink] = useState<string | null>(null)

    /* ─── agenda real ─── */

    const cargarAgenda = useCallback(async () => {
        try {
            const res = await fetch(`/api/availability?days=${VENTANA_DIAS}`)
            if (!res.ok) throw new Error('agenda no disponible')
            const data: Availability = await res.json()
            setAvail(data)
            setAvailFailed(false)
            // El calendario abre en el primer mes que efectivamente tiene cupo,
            // para que nadie caiga en una grilla completamente apagada.
            const primero = data.days[0]?.date
            if (primero) {
                const [y, m] = primero.split('-').map(Number)
                setMonth({ year: y, month: m })
            }
        } catch (err) {
            console.error('No se pudo leer la agenda', err)
            setAvailFailed(true)
        }
    }, [])

    // Se pide apenas el visitante entra al mapa: cuando llegue al paso de la
    // fecha, la grilla ya está lista y no ve un spinner.
    useEffect(() => {
        if (!started) return
        cargarAgenda()
        // La intro pudo quedar scrolleada: sin esto el mapa arranca cortado por
        // arriba y los chips quedan fuera de pantalla. Embebido en una landing
        // no: el mapa se monta mientras la persona baja y la devolvería al hero.
        if (!embebido) window.scrollTo({ top: 0, behavior: 'smooth' })
    }, [started, cargarAgenda, embebido])

    // Se lee de la URL en un efecto y no con useSearchParams: ese hook obliga
    // a envolver la página en Suspense y le quita el render en servidor.
    useEffect(() => {
        const q = new URLSearchParams(window.location.search)
        setCalce(q.get('calce') === '1')
        setEditor(q.get('editor') === '1')
        // Mismo criterio que Lote3DViewer: el plano cenital es el que va salvo
        // que se pida otra cosa. Acá decide qué editor abrir con ?editor=1.
        setPlano(q.get('pano') !== '1' && q.get('plano') !== '0')

        // Con ahorro de datos activado no se adelanta la descarga del plano de
        // llegada: entrara igual, solo que un poco despues.
        const con = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
        setAhorroDatos(!!con?.saveData)
    }, [])

    /*
     * Ancho de pantalla, medido cada vez que cambia.
     *
     * 860 y no 900: es el mismo corte que usan las consultas de media de la
     * hoja de estilos. Con dos números distintos quedaba una franja entre 861
     * y 899 px donde el componente se creía celular —y escondía el panel
     * lateral— mientras el CSS seguía en escritorio y no mostraba la barra de
     * abajo: elegir un lote ahí no mostraba nada.
     *
     * Y se vuelve a medir, en vez de una sola vez al montar: girando el
     * teléfono, o cambiando el tamaño de la ventana, la página se quedaba con
     * el diseño del tamaño anterior. En un celular que quedó marcado como
     * escritorio no se esconden los filtros ni sale la barra del lote, y la
     * ficha se abre entera de golpe.
     */
    useEffect(() => {
        const medir = () => setMovil(window.innerWidth <= 860)
        medir()
        window.addEventListener('resize', medir)
        return () => window.removeEventListener('resize', medir)
    }, [])

    const guardarCalce = async () => {
        if (!al) return
        setGuardado('guardando')
        try {
            const res = await fetch('/api/dev/vuelo', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ x: al.x, z: al.z, alt: al.alt, yaw: al.yaw }),
            })
            setGuardado(res.ok ? 'guardado' : 'error')
        } catch {
            setGuardado('error')
        }
    }

    const slotsPorDia = useMemo(() => {
        const map = new Map<string, string[]>()
        avail?.days.forEach(d => map.set(d.date, d.slots))
        return map
    }, [avail])

    const celdas = useMemo(() => {
        const first = new Date(Date.UTC(month.year, month.month - 1, 1))
        const total = new Date(Date.UTC(month.year, month.month, 0)).getUTCDate()
        // getUTCDay() da 0 para domingo; la grilla parte en lunes.
        const offset = (first.getUTCDay() + 6) % 7
        const out: Array<{ iso: string; day: number } | null> = Array(offset).fill(null)
        for (let d = 1; d <= total; d++) {
            const iso = `${month.year}-${String(month.month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
            out.push({ iso, day: d })
        }
        return out
    }, [month])

    const mesesConCupo = useMemo(() => {
        const set = new Set<string>()
        avail?.days.forEach(d => set.add(d.date.slice(0, 7)))
        return [...set].sort()
    }, [avail])

    const mesActual = `${month.year}-${String(month.month).padStart(2, '0')}`
    const idxMes = mesesConCupo.indexOf(mesActual)
    const irAMes = (delta: number) => {
        const destino = mesesConCupo[idxMes + delta]
        if (!destino) return
        const [y, m] = destino.split('-').map(Number)
        setMonth({ year: y, month: m })
    }

    /* ─── mapa ─── */

    const onReady = useCallback((handle: ViewerHandle, detail: Listo) => {
        viewer.current = handle
        setHandle(handle)
        setViewerReady(true)
        setConteo(detail.conteo)
        handle.setNumbers(true)
        // La órbita de presentación es para el visitante; en las herramientas
        // internas estorba.
        const q = new URLSearchParams(window.location.search)
        if (q.get('editor') !== '1' && q.get('calce') !== '1') handle.cinematic(true)
    }, [])

    const onPick = useCallback((picked: Lot) => {
        viewer.current?.cinematic(false)
        // En el editor el clic sirve para elegir qué lote mover, no para
        // abrir la ficha de venta: de eso se encarga EditorLotes.
        if (new URLSearchParams(window.location.search).get('editor') === '1') return
        setLot(picked)
        setStep('lote')
        setFichaAbierta(false)

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const v = videoLlegada.current
        if (v) {
            v.currentTime = 0
            // Puede fallar si el navegador aun no habilita la reproduccion
            // automatica; el mapa sigue funcionando igual.
            v.play().catch(() => { })
        }
        setLlegada(true)
    }, [])

    const limpiarLote = () => {
        setLlegada(false)
        setFichaAbierta(false)
        videoLlegada.current?.pause()
        setLot(null)
        viewer.current?.clear()
        viewer.current?.cinematic(true)
    }

    const aplicar = <T,>(setter: (v: T) => void, fn: (h: ViewerHandle, v: T) => void) => (v: T) => {
        setter(v)
        if (viewer.current) fn(viewer.current, v)
    }

    const setStageChip = aplicar(setStage, (h, v: number) => h.setFilter({ stage: v }))

    /* Las etapas salen del conteo y no de una lista escrita acá: el plano ya
       va en cuatro, y una etapa que existe en el mapa pero no en los chips
       queda sin forma de mirarse sola. */
    const etapas = useMemo(
        () => [0, ...Object.keys(conteo?.porEtapa ?? {}).map(Number).sort((a, b) => a - b)],
        [conteo])

    /* ─── envío ─── */

    // Etiqueta que se guarda en la base y viaja al evento de calendario.
    /*
     * Cómo se nombra el lote elegido.
     *
     * Con números de escritura se dice "Lote 12", y "Etapa 3 · Lote 12" donde
     * hay etapas. Sin ellos —Arena y Sol hoy— no se inventa uno: se manda una
     * referencia del mapa, que le alcanza al asesor para saber cuál marcó el
     * visitante y no le promete un número que después no calza con la
     * escritura.
     */
    const loteLabel = lot
        ? proyecto.numeraLotes
            ? proyecto.tieneEtapas ? `Etapa ${lot.stage} · Lote ${lot.n}` : `Lote ${lot.n}`
            : `${proyecto.refPrefijo ?? 'Ref-'}${lot.n}`
        : null
    // La misma información en prosa, para los títulos y los mensajes.
    const loteTexto = lot
        ? proyecto.numeraLotes
            ? proyecto.tieneEtapas ? `Lote ${lot.n} de la Etapa ${lot.stage}` : `Lote ${lot.n}`
            : `lote marcado en el mapa (${loteLabel})`
        : null

    const superficie = lot?.area ? ` (${lot.area} m²)` : ''

    const waMessage = lot
        ? `Hola, vengo del mapa 3D de ${proyecto.nombre}. Me interesa el ${loteTexto}${superficie}. ¿Sigue disponible?`
        : `Hola, vengo del mapa 3D de ${proyecto.nombre} y quiero agendar una visita.`

    const reservaMessage = lot
        ? `Hola, quiero reservar el ${loteTexto} de ${proyecto.nombre}${superficie}. ¿Cómo sigo?`
        : `Hola, quiero reservar un lote en ${proyecto.nombre}. ¿Cómo sigo?`

    /* La reserva se cierra por WhatsApp con un asesor: acá solo se registra la
       intención. Va como Contact y no como Lead: nadie dejó sus datos todavía,
       y contarlo como Lead ensuciaba el evento que optimizan las campañas de
       formulario (el chat en vivo usa Contact por lo mismo). */
    const marcarReserva = () => {
        const w = window as unknown as { fbq?: (...args: unknown[]) => void }
        w.fbq?.('track', 'Contact', {
            content_name: proyecto.nombre,
            content_category: 'Reserva de lote',
            ...(loteLabel ? { content_ids: [loteLabel] } : {}),
            currency: 'CLP',
            ...(lot?.price ? { value: lot.price } : {}),
        })
    }

    const waHref = (msg: string) =>
        `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(msg)}`

    const puedeEnviar =
        form.nombre.trim().length > 2 &&
        form.celular.trim().length >= 8 &&
        /.+@.+\..+/.test(form.email) &&
        !!date &&
        !!time &&
        consentimiento.contacto

    const enviar = async () => {
        if (!puedeEnviar) return
        setStatus('loading')
        setErrorMsg('')

        const eventId = newEventId()
        const utm = getUtmParams()

        try {
            const res = await fetch('/api/bookings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nombre: form.nombre,
                    email: form.email,
                    celular: form.celular,
                    proyecto: proyecto.nombre,
                    // El servidor valida con fechaLocal; fecha va como ISO para
                    // el registro y el evento de calendario.
                    fecha: new Date(`${date}T${time}:00`).toISOString(),
                    fechaLocal: date,
                    hora: time,
                    lote: loteLabel,
                    ...consentimiento.datos(),
                    modalidad: proyecto.modalidad,
                    eventId,
                    ...utm,
                }),
            })

            const data = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(data?.error || 'No pudimos agendar tu visita.')

            // Conversión de Google Ads (solo con consentimiento de marketing).
            trackGoogleAdsLead(eventId, { email: form.email, telefono: form.celular })

            setMeetLink(data.meetLink || null)

            const w = window as unknown as { fbq?: (...args: unknown[]) => void }
            if (w.fbq) {
                w.fbq('track', 'Schedule', {
                    content_name: proyecto.nombre,
                    content_category: 'Real Estate Visit',
                    ...(loteLabel ? { content_ids: [loteLabel] } : {}),
                    currency: 'CLP',
                    ...(lot?.price ? { value: lot.price } : {}),
                }, { eventID: eventId })
            }

            setStatus('idle')
            setStep('listo')
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'No pudimos agendar tu visita.')
            setStatus('error')
            // Si el bloque se ocupó entremedio, el visitante vuelve a elegir hora.
            if (err instanceof Error && err.message.includes('horario')) {
                setTime('')
                cargarAgenda()
            }
        }
    }

    /* ─── render ─── */

    const horasDelDia = date ? slotsPorDia.get(date) ?? [] : []

    return (
        <div className={styles.stage}>
            {/* Mapa + panel: el recorrido completo ocurre acá */}
            {started && (
                <section
                    ref={mapaRef}
                    className={styles.map}
                    aria-label="Mapa 3D del loteo"
                    /* En escritorio, al sacar el mouse del mapa la rueda vuelve a
                       bajar la página. */
                    onPointerLeave={e => {
                        if (embebido && e.pointerType === 'mouse') setMapaActivo(false)
                    }}
                >
                    <Lote3DViewer
                        className={styles.viewer}
                        proyecto={proyecto}
                        onPick={onPick}
                        onReady={onReady}
                        onError={() => setStep('fecha')}
                        onAlign={setAl}
                    />

                    {/* Embebido en una landing, una capa transparente recibe la
                        rueda y el dedo: la página sigue bajando y el mapa se
                        activa recién con un toque. Los paneles quedan encima. */}
                    {embebido && !mapaActivo && (
                        <button
                            type="button"
                            className={styles.mapaVelo}
                            onClick={() => setMapaActivo(true)}
                            aria-label="Explorar el mapa del loteo"
                        >
                            <span className={styles.mapaVeloAviso}>Toca el mapa para explorarlo</span>
                        </button>
                    )}
                    {embebido && mapaActivo && movil && (
                        <button
                            type="button"
                            className={styles.mapaSalir}
                            onClick={() => {
                                setMapaActivo(false)
                                const r = mapaRef.current?.getBoundingClientRect()
                                if (r) window.scrollBy({ top: r.bottom, behavior: 'smooth' })
                            }}
                        >
                            Seguir bajando ↓
                        </button>
                    )}

                    {/* Plano de dron que recibe al visitante cuando la cámara
                        termina de bajar al lote. Es ambiente del proyecto, no
                        una toma del lote elegido. */}
                    <div className={llegada ? styles.llegadaOn : styles.llegada} aria-hidden="true">
                        {viewerReady && movil !== null && proyecto.llegada && (
                            <video
                                ref={videoLlegada}
                                src={movil ? proyecto.llegada.movil : proyecto.llegada.escritorio}
                                poster={proyecto.llegada.poster}
                                muted
                                loop
                                playsInline
                                /* Se descarga apenas el mapa esta listo: si esperara al
                                   clic, el primer cuadro llegaria tarde y el encadenado
                                   con el vuelo de camara se romperia. Con ahorro de datos
                                   se deja para el momento del clic. */
                                preload={ahorroDatos ? 'metadata' : 'auto'}
                            />
                        )}
                    </div>

                    {!viewerReady && (
                        <div className={styles.loading}>
                            <Loader2 className={styles.spin} size={26} />
                            <span>Levantando el terreno…</span>
                        </div>
                    )}

                    <header className={styles.topBar}>
                        <div className={styles.brand}>
                            <Image
                                src="/lomas3d/logo-alimin-icon.png"
                                alt="Alimin"
                                width={40}
                                height={40}
                            />
                            <div>
                                <strong>{proyecto.rotulo}</strong>
                                <span>Mapa 3D · {proyecto.comuna}</span>
                            </div>
                        </div>

                        {conteo && (
                            <span className={styles.disponibles}>
                                <i />
                                {stage === 0 || !proyecto.tieneEtapas
                                    ? `${conteo.disponibles} lotes disponibles`
                                    : `${conteo.porEtapa[stage]?.disponibles ?? 0} disponibles · Etapa ${stage}`}
                            </span>
                        )}
                    </header>

                    {/* Con un lote elegido en celular los filtros se van: ya se
                        eligió, y ocupaban un tercio de la pantalla por encima de
                        justo lo que el visitante fue a mirar. */}
                    <div className={movil && lot ? `${styles.chips} ${styles.chipsOcultos}` : styles.chips}>
                        {/* Sin etapas no hay nada que filtrar: la fila quedaba
                            con un solo botón "Todas" que no hacía nada. */}
                        {proyecto.tieneEtapas && (
                            <div className={styles.chipRow}>
                                {etapas.map(s => (
                                    <button
                                        key={s}
                                        className={stage === s ? styles.chipOn : styles.chip}
                                        onClick={() => setStageChip(s)}
                                    >
                                        {s === 0 ? 'Todas' : `Etapa ${s}`}
                                    </button>
                                ))}
                            </div>
                        )}
                        <div className={styles.glosario}>
                            {GLOSARIO.filter(g => proyecto.glosario.includes(g.nombre)).map(g => (
                                <span key={g.nombre} className={styles.glosarioItem}>
                                    <i
                                        className={styles.glosarioColor}
                                        style={{ '--c': g.color } as React.CSSProperties}
                                    />
                                    {g.nombre}
                                </span>
                            ))}
                        </div>
                        {/* Dónde queda el loteo. En celular no cabe acá encima del
                            plano, así que va dentro de la ficha del lote; por eso
                            se monta en un lado o en el otro, nunca en los dos: son
                            dos cargas del mapa de Google en vez de una. */}
                        {movil === false && <Ubicacion proyecto={proyecto} />}
                    </div>

                    {calce && (
                        <div className={styles.calce}>
                            <span className={styles.kickerDark}>Calzar la panorámica con los lotes</span>
                            <p className={styles.panelText}>
                                Las líneas blancas de la foto son los deslindes dibujados. Mueve la
                                panorámica —arrastrando, o con <strong>Shift</strong> para girarla— hasta
                                que esas líneas caigan sobre los rectángulos verdes y rojos. El
                                deslizador de abajo mezcla con la ortofoto, por si quieres una segunda
                                referencia.
                            </p>
                            <div className={styles.calceBotones}>
                                <span className={styles.editorNota}>Solo ortofoto</span>
                                <input
                                    type="range"
                                    min={0}
                                    max={1}
                                    step={0.05}
                                    value={mezcla}
                                    onChange={e => {
                                        const v = Number(e.target.value)
                                        setMezcla(v)
                                        viewer.current?.setMezcla(v)
                                    }}
                                    className={styles.calceSlider}
                                    aria-label="Mezcla entre ortofoto y vista del dron"
                                />
                                <span className={styles.editorNota}>Solo dron</span>
                            </div>
                            <div className={styles.calceBotones}>
                                <button
                                    className={alineando ? styles.chipOn : styles.chip}
                                    onClick={() => {
                                        const on = !alineando
                                        setAlineando(on)
                                        viewer.current?.setAlign(on)
                                        if (on) {
                                            viewer.current?.setMezcla(mezcla)
                                            viewer.current?.topDown()
                                        }
                                    }}
                                >
                                    {alineando ? 'Calce activo' : 'Activar calce'}
                                </button>
                                <button className={styles.chip} onClick={() => viewer.current?.topDown()}>
                                    Vista cenital
                                </button>
                                <button className={styles.chip} onClick={() => viewer.current?.nudgeAlt(-10)}>
                                    − Altura
                                </button>
                                <button className={styles.chip} onClick={() => viewer.current?.nudgeAlt(10)}>
                                    + Altura
                                </button>
                                <button className={styles.chip} onClick={() => viewer.current?.nudgeYaw(-5)}>
                                    ↺ 5°
                                </button>
                                <button className={styles.chip} onClick={() => viewer.current?.nudgeYaw(5)}>
                                    ↻ 5°
                                </button>
                                <input
                                    type="range"
                                    min={-180}
                                    max={180}
                                    step={1}
                                    value={al?.yaw ?? 0}
                                    onChange={e => viewer.current?.setPanoYaw(Number(e.target.value))}
                                    className={styles.calceSlider}
                                    aria-label="Giro de la panorámica"
                                />
                                <span className={styles.calceLectura}>
                                    {al
                                        ? `X ${al.x} · Z ${al.z} · alt ${al.alt} m · giro ${al.yaw}°`
                                        : 'sin ajustes'}
                                </span>
                                <button className={styles.primaryBtn} onClick={guardarCalce} disabled={!al}>
                                    {guardado === 'guardando' ? 'Guardando…'
                                        : guardado === 'guardado' ? 'Guardado ✓'
                                        : guardado === 'error' ? 'No se pudo guardar'
                                        : 'Guardar calce'}
                                </button>
                            </div>
                        </div>
                    )}

                    {editor && (plano
                        ? <EditorPlano viewer={handle as unknown as VisorPlano} />
                        : <EditorLotes viewer={handle} />)}

                    {/* Sin lote elegido el aviso es una barra compacta: la tarjeta
                        grande bajaba hasta el rincón del asistente flotante y se
                        pisaban. */}
                    {!editor && step === 'lote' && !lot && (
                        <div className={styles.hint}>
                            <div className={styles.hintTexto}>
                                <strong>Toca un lote en el mapa</strong>
                                {/* En un teléfono no hay cursor que pasar por encima:
                                    decirlo ahí mandaba a hacer algo imposible. */}
                                <span className={styles.legend}>
                                    {movil ? 'Los rojos ya están vendidos' : 'Se marca al pasar por encima'}
                                </span>
                            </div>
                            {/* En celular el panel solo se dibuja con la ficha abierta:
                                sin abrirla, el botón cambiaba de paso y no aparecía nada. */}
                            <button className={styles.hintBtn} onClick={() => { setStep('fecha'); setFichaAbierta(true) }}>
                                Agendar sin elegir lote
                            </button>
                        </div>
                    )}

                    {/* Barra del lote elegido, en celular.
                        Antes esto era una columna de botones al costado, y tapaba
                        media pantalla justo cuando el plano de dron termina de
                        aterrizar. Abajo deja el video entero a la vista y agrupa
                        lo que el visitante puede hacer. La flecha —o cualquiera de
                        los botones— despliega la ficha completa. */}
                    {!editor && movil && lot && !fichaAbierta && (
                        <div className={styles.barraLote}>
                            <div className={styles.barraFila}>
                                <button
                                    className={styles.barraTitulo}
                                    onClick={() => { setStep('lote'); setFichaAbierta(true) }}
                                    aria-label={`Ver la ficha del ${loteTexto}`}
                                >
                                    <strong>{proyecto.numeraLotes ? `Lote ${lot.n}` : 'Lote elegido'}</strong>
                                    {/* Sin superficie cargada quedaba un "· m²" suelto. */}
                                    <span>
                                        {proyecto.tieneEtapas ? `Etapa ${lot.stage}` : loteLabel}
                                        {lot.area ? ` · ${lot.area} m²` : ''}
                                    </span>
                                </button>
                                <button
                                    className={styles.barraIcono}
                                    onClick={limpiarLote}
                                    aria-label="Quitar selección"
                                >
                                    <X size={16} />
                                </button>
                                <button
                                    className={styles.barraSubir}
                                    onClick={() => { setStep('lote'); setFichaAbierta(true) }}
                                    aria-label="Desplegar la ficha del lote"
                                >
                                    <ChevronUp size={18} />
                                </button>
                            </div>
                            <div className={styles.barraBotones}>
                                {!lot.sold && (
                                    <a
                                        className={styles.barraReservar}
                                        href={waHref(reservaMessage)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => { marcarReserva(); setFichaAbierta(true) }}
                                    >
                                        Reservar
                                    </a>
                                )}
                                {!lot.sold && (
                                    <button
                                        className={styles.barraAgendar}
                                        onClick={() => { setStep('fecha'); setFichaAbierta(true) }}
                                    >
                                        Agendar visita
                                    </button>
                                )}
                                <a
                                    className={styles.barraWa}
                                    href={waHref(waMessage)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setFichaAbierta(true)}
                                >
                                    WhatsApp
                                </a>
                            </div>
                        </div>
                    )}

                    {!editor && !(step === 'lote' && !lot) && (!movil || fichaAbierta) && <aside className={styles.panel}>
                        {step === 'lote' && lot && (
                            <div className={styles.panelBody}>
                                <div className={styles.panelHead}>
                                    <div>
                                        <span className={styles.kickerDark}>
                                            {proyecto.tieneEtapas ? `Etapa ${lot.stage}` : loteLabel}
                                        </span>
                                        <h2 className={styles.lotNumber}>
                                            {proyecto.numeraLotes ? `Lote ${lot.n}` : 'Lote elegido'}
                                        </h2>
                                    </div>
                                    <div className={styles.panelHeadDer}>
                                        <span className={lot.sold ? styles.badgeSold : styles.badgeFree}>
                                            {lot.sold ? 'Vendido' : 'Disponible'}
                                        </span>
                                        <button
                                            className={styles.closeBtn}
                                            onClick={() => movil ? setFichaAbierta(false) : limpiarLote()}
                                            aria-label={movil ? 'Cerrar la ficha' : 'Quitar selección'}
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>
                                </div>

                                <div className={styles.specs}>
                                    <div>
                                        <Ruler size={15} />
                                        <span>Superficie</span>
                                        <strong>{lot.area ? `${lot.area.toLocaleString('es-CL')} m²` : 'Consultar'}</strong>
                                        <em>de escritura</em>
                                    </div>
                                    {/* La cota sale del modelo de elevación. El visor de
                                        panorámica no levanta terreno, así que sin dato no
                                        se muestra una fila con una raya. */}
                                    {viewer.current?.dem && (
                                        <div>
                                            <MapPin size={15} />
                                            <span>Cota</span>
                                            <strong>
                                                {`${(viewer.current.dem.min + viewer.current.height(lot.cx, lot.cy)).toFixed(1)} m`}
                                            </strong>
                                        </div>
                                    )}
                                </div>

                                {lot.price && (
                                    <div className={styles.price}>
                                        <span>Precio del terreno</span>
                                        <strong>{CLP(lot.price)}</strong>
                                        {lot.area && <em>{CLP(lot.price / lot.area)} por m² · en pesos</em>}
                                    </div>
                                )}

                                {proyecto.casa && (
                                    <figure className={styles.video}>
                                        <video
                                            src={movil ? proyecto.casa.movil : proyecto.casa.escritorio}
                                            poster={proyecto.casa.poster}
                                            autoPlay
                                            muted
                                            loop
                                            playsInline
                                            preload="metadata"
                                        />
                                        <figcaption>Ejemplo de lo que se puede construir en 200 m²</figcaption>
                                    </figure>
                                )}

                                {/* En celular la ubicación vive acá: sobre el plano
                                    no cabe sin taparlo, y la ficha es donde el
                                    visitante ya está mirando los datos del lote. */}
                                {movil && <Ubicacion proyecto={proyecto} />}

                                {lot.sold ? (
                                    <>
                                        <p className={styles.panelText}>
                                            Este lote ya se vendió. Agenda igual y te mostramos los que
                                            {proyecto.tieneEtapas ? ' quedan en la misma etapa.' : ' siguen disponibles.'}
                                        </p>
                                        <button
                                            className={styles.primaryBtn}
                                            onClick={() => { if (proyecto.tieneEtapas) setStageChip(lot.stage); limpiarLote() }}
                                        >
                                            {proyecto.tieneEtapas
                                                ? `Ver los disponibles de la Etapa ${lot.stage}`
                                                : 'Ver los lotes disponibles'}
                                        </button>
                                    </>
                                ) : (
                                    <button className={styles.primaryBtn} onClick={() => setStep('fecha')}>
                                        Agendar visita <ArrowRight size={17} />
                                    </button>
                                )}

                                <div className={styles.ctaDoble}>
                                    <a
                                        className={styles.reservarBtn}
                                        href={waHref(reservaMessage)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={marcarReserva}
                                    >
                                        Reservar
                                    </a>
                                    <a
                                        className={styles.waBtn}
                                        href={waHref(waMessage)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        WhatsApp
                                    </a>
                                </div>
                            </div>
                        )}

                        {/* Paso 2 — el día y la hora */}
                        {step === 'fecha' && (
                            <div className={styles.panelBody}>
                                <span className={styles.kickerDark}>Paso 2 de 3</span>
                                <h2 className={styles.panelTitle}>
                                    {loteTexto ? `Visita al ${loteTexto}` : 'Elige día y hora'}
                                </h2>

                                {availFailed && (
                                    <p className={styles.warn}>
                                        No pudimos leer la agenda. Escríbenos por WhatsApp y coordinamos
                                        la hora contigo.
                                    </p>
                                )}

                                {!avail && !availFailed && (
                                    <p className={styles.panelText}>
                                        <Loader2 className={styles.spin} size={15} /> Consultando la agenda
                                        del equipo…
                                    </p>
                                )}

                                {avail && (
                                    <>
                                        {!avail.liveCalendar && (
                                            <p className={styles.warn}>
                                                Estamos mostrando el horario de atención. Un asesor te
                                                confirma la hora exacta al llamarte.
                                            </p>
                                        )}

                                        <div className={styles.monthBar}>
                                            <button
                                                onClick={() => irAMes(-1)}
                                                disabled={idxMes <= 0}
                                                aria-label="Mes anterior"
                                            >
                                                <ChevronLeft size={17} />
                                            </button>
                                            <strong>{MESES[month.month - 1]} {month.year}</strong>
                                            <button
                                                onClick={() => irAMes(1)}
                                                disabled={idxMes < 0 || idxMes >= mesesConCupo.length - 1}
                                                aria-label="Mes siguiente"
                                            >
                                                <ChevronRight size={17} />
                                            </button>
                                        </div>

                                        <div className={styles.weekHead}>
                                            {DIAS_CORTOS.map(d => <span key={d}>{d}</span>)}
                                        </div>
                                        <div className={styles.grid}>
                                            {celdas.map((cell, i) => {
                                                if (!cell) return <span key={`v${i}`} />
                                                const libre = slotsPorDia.has(cell.iso)
                                                return (
                                                    <button
                                                        key={cell.iso}
                                                        className={
                                                            date === cell.iso ? styles.dayOn
                                                                : libre ? styles.day : styles.dayOff
                                                        }
                                                        disabled={!libre}
                                                        onClick={() => { setDate(cell.iso); setTime('') }}
                                                    >
                                                        {cell.day}
                                                    </button>
                                                )
                                            })}
                                        </div>

                                        {date && (
                                            <>
                                                <span className={styles.kickerDark}>
                                                    Horas libres · {fechaLarga(date)}
                                                </span>
                                                <div className={styles.slots}>
                                                    {horasDelDia.map(h => (
                                                        <button
                                                            key={h}
                                                            className={time === h ? styles.slotOn : styles.slot}
                                                            onClick={() => setTime(h)}
                                                        >
                                                            {h}
                                                        </button>
                                                    ))}
                                                </div>
                                            </>
                                        )}

                                        <button
                                            className={styles.primaryBtn}
                                            disabled={!date || !time}
                                            onClick={() => setStep('datos')}
                                        >
                                            Continuar <ArrowRight size={17} />
                                        </button>
                                    </>
                                )}

                                <button className={styles.ghostBtn} onClick={() => setStep('lote')}>
                                    Volver al mapa
                                </button>
                            </div>
                        )}

                        {/* Paso 3 — los datos */}
                        {step === 'datos' && (
                            <div className={styles.panelBody}>
                                <span className={styles.kickerDark}>Paso 3 de 3</span>
                                <h2 className={styles.panelTitle}>¿A quién esperamos?</h2>
                                <p className={styles.resumen}>
                                    <Calendar size={14} /> {fechaLarga(date)} · {time} h
                                    {loteTexto && <> · {loteTexto}</>}
                                </p>

                                <label className={styles.field}>
                                    <span>Nombre y apellido</span>
                                    <input
                                        type="text"
                                        autoComplete="name"
                                        value={form.nombre}
                                        onChange={e => setForm({ ...form, nombre: e.target.value })}
                                        placeholder="Carolina Rojas"
                                    />
                                </label>
                                <label className={styles.field}>
                                    <span>Celular</span>
                                    <input
                                        type="tel"
                                        autoComplete="tel"
                                        value={form.celular}
                                        onChange={e => setForm({ ...form, celular: e.target.value })}
                                        placeholder="+56 9 1234 5678"
                                    />
                                </label>
                                <label className={styles.field}>
                                    <span>Email</span>
                                    <input
                                        type="email"
                                        autoComplete="email"
                                        value={form.email}
                                        onChange={e => setForm({ ...form, email: e.target.value })}
                                        placeholder="carolina@correo.cl"
                                    />
                                    <small>Te llega la cita a tu calendario con la ubicación exacta.</small>
                                </label>

                                <ConsentimientoFormulario
                                    consentimiento={consentimiento}
                                    textoContacto="y que Alimin use mis datos para coordinar esta visita."
                                />

                                {status === 'error' && <p className={styles.warn}>{errorMsg}</p>}

                                <button
                                    className={styles.primaryBtn}
                                    disabled={!puedeEnviar || status === 'loading'}
                                    onClick={enviar}
                                >
                                    {status === 'loading'
                                        ? <><Loader2 className={styles.spin} size={17} /> Agendando…</>
                                        : <>Confirmar visita <ArrowRight size={17} /></>}
                                </button>
                                <button className={styles.ghostBtn} onClick={() => setStep('fecha')}>
                                    Cambiar día u hora
                                </button>
                                <small className={styles.legal}>
                                    Tus datos se usan para coordinar esta visita y, solo si lo marcas, para enviarte novedades.
                                </small>
                            </div>
                        )}

                        {/* Confirmación */}
                        {step === 'listo' && (
                            <div className={styles.panelBody}>
                                <div className={styles.tick}><Check size={26} /></div>
                                <h2 className={styles.panelTitle}>Visita agendada</h2>
                                <p className={styles.panelText}>
                                    Te esperamos el {fechaLarga(date)} a las {time} h en {proyecto.comuna}
                                    {loteTexto && <>, para mostrarte el <strong>{loteTexto}</strong></>}.
                                    La invitación va camino a {form.email}.
                                </p>
                                {meetLink && (
                                    <a
                                        className={styles.ghostBtn}
                                        href={meetLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <Video size={16} /> Link de videollamada de respaldo
                                    </a>
                                )}
                                <a
                                    className={styles.waBtn}
                                    href={waHref(
                                        `Hola, agendé una visita para el ${fechaLarga(date)} a las ${time} h${loteTexto ? ` por el ${loteTexto}` : ''}. Mi nombre es ${form.nombre}.`
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Confirmar por WhatsApp
                                </a>
                                <button
                                    className={styles.ghostBtn}
                                    onClick={() => { setStep('lote'); limpiarLote() }}
                                >
                                    Seguir explorando el mapa
                                </button>
                            </div>
                        )}
                    </aside>}
                </section>
            )}
        </div>
    )
}
