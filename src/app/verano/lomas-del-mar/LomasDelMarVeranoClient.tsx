'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import {
    BrickWall,
    Car,
    CarFront,
    Check,
    ChevronDown,
    DoorOpen,
    Droplet,
    ExternalLink,
    FileSearch,
    Footprints,
    LampFloor,
    Route,
    FileText,
    MapPin,
    MessageCircle,
    Trees,
    Waves,
    X,
    Zap,
} from 'lucide-react'
import { SITE } from '@/lib/constants'
import MetaTrackPageView from '@/components/analytics/MetaTrackPageView'
import { getUtmParams, newEventId, trackGoogleAdsLead } from '@/lib/track'
import AliFloatingCharacter from '@/components/layout/AliFloatingCharacter'
import ConsentimientoFormulario, { useConsentimiento } from '@/components/consent/ConsentimientoFormulario'
import { REGIONES } from '@/app/venta-de-terrenos-litoral-central/regiones'
import { PLANES_VERANO, clp, type PlanVerano } from './planes'
import CotizaAsesor from './CotizaAsesor'
import styles from './Verano.module.css'

/* Landing de verano de Lomas del Mar (/verano/lomas-del-mar), para los
   anuncios de Meta. Sigue el boceto de celular de 22 bloques y sus notas para
   el diseñador; los números de los comentarios ("nota 6") son los de esas
   notas. En escritorio el hero pone el texto a la izquierda y el formulario a
   la derecha, sobre el video; en el celular va todo en una columna. */

const ETIQUETA_LEAD = 'Lomas del Mar - Verano'

/* UTM por defecto del formulario y del chat cuando la URL no trae las suyas:
   son la única señal de procedencia que ve el asesor en el CRM. */
const UTM_VERANO = {
    utm_source: 'meta',
    utm_medium: 'paid_social',
    utm_campaign: 'lomasdelmar_verano',
}

/* Paso 1 compacto: una sola lista de planes (valores del PDF). Cada opción
   lleva el terreno y el pie que se guardan en el lead (nota 7). */
const OPCIONES_PLAN = [
    { id: 'minipie-200', titulo: 'Minipie 200 m²', detalle: 'pie $1.500.000 · 71 cuotas', valor: '$550.000', terreno: '200 m²', pie: '$1.500.000' },
    { id: 'minipie-390', titulo: 'Minipie 390 m²', detalle: 'pie $3.500.000 · 81 cuotas', valor: '$550.000', terreno: '390 m²', pie: '$3.500.000' },
    {
        id: 'normal',
        titulo: 'Pie normal',
        detalle: '$5.500.000 (200 m²) o $7.500.000 (390 m²)',
        valor: '$550.000',
        terreno: '200 o 390 m²',
        pie: '$5.500.000 o $7.500.000',
    },
    { id: 'contado', titulo: 'Contado', detalle: '200 m² o 390 m²', valor: '$33M / $41M', terreno: '200 o 390 m²', pie: 'Prefiero contado' },
] as const
type OpcionPlan = (typeof OPCIONES_PLAN)[number]

/* Nota 9: comuna como lista de la RM con "Otra". */
const COMUNAS_RM = [...(REGIONES.find((r) => r.region.startsWith('Región Metropolitana'))?.comunas ?? [])].sort(
    (a, b) => a.localeCompare(b, 'es')
)
const OTRA = 'Otra'

const WHATSAPP_URL = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(
    'Hola, vengo de la página de verano de Lomas del Mar y quiero mi plan de pago.'
)}`

type TrackingWindow = {
    fbq?: (action: string, event: string, data: Record<string, string>, opts: { eventID: string }) => void
    AliminCRM?: { identify: (contact: Record<string, string>) => Promise<unknown> }
}

type Campo = 'nombre' | 'celular' | 'email' | 'comuna' | 'comunaOtra'

/* Nota 9: se valida al salir del campo, nunca mientras se escribe. */
function validar(campo: Campo, valor: string): string | null {
    const v = valor.trim()
    switch (campo) {
        case 'nombre':
            return v.length >= 3 ? null : 'Escribe tu nombre.'
        case 'celular': {
            const digitos = v.replace(/\D/g, '').replace(/^56/, '')
            return /^9\d{8}$/.test(digitos) ? null : 'Escribe un celular de 9 dígitos que empiece con 9.'
        }
        case 'email':
            return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : 'Revisa tu correo.'
        case 'comuna':
            return v ? null : 'Elige tu comuna.'
        case 'comunaOtra':
            return v ? null : 'Escribe tu comuna.'
    }
}

function getCookie(nombre: string) {
    const partes = ('; ' + document.cookie).split('; ' + nombre + '=')
    return partes.length === 2 ? partes.pop()?.split(';').shift() : undefined
}

const PREGUNTAS = [
    {
        p: '¿La cuota cambia?',
        r: 'Sí, una vez al año, según la tabla de tu contrato. Durante el año pagas siempre la misma cuota, y siempre en pesos: no está en UF.',
    },
    {
        p: '¿Por qué el total a crédito es distinto al contado?',
        r: 'Porque en cuotas financias el saldo directamente con Alimin, sin banco, y la diferencia es el costo de ese financiamiento. Si pagas al contado, pagas el valor contado.',
    },
    {
        p: '¿Cuándo se entrega?',
        r: 'Lomas del Mar se entrega por etapas. La primera, aproximadamente a fines de 2027; los terrenos de 390 m² son de la etapa 2 en adelante. El asesor te indica la etapa de tu terreno antes de que reserves.',
    },
    {
        p: '¿Hay agua?',
        r: 'Sí. Es agua de pozo potabilizada y certificada por la SEREMI de Salud, sin pago mensual por el agua (solo la mantención del sistema). Cada terreno incluye además su medidor de luz.',
    },
    {
        p: '¿Qué necesito?',
        r: 'Solo tu Informe de Deudas de la CMF. Es gratis, se descarga con tu ClaveÚnica y te lo pedimos recién al reservar. No pedimos aval ni evaluación bancaria.',
    },
]

/* Portal oficial de la CMF para descargar el Informe de Deudas (con ClaveÚnica). */
const CMF_INFORME_URL = 'https://conocetudeuda.cmfchile.cl/informe-deudas/629/w4-contents.html'

const COMPARACION = [
    { tema: 'Moneda', alimin: 'Pesos, no UF', banco: 'UF' },
    { tema: 'Evaluación', alimin: 'Sin evaluación bancaria', banco: 'Renta demostrable' },
    { tema: 'Pie', alimin: 'Desde $1.500.000', banco: '20% en el banco' },
]

const INCLUYE = [
    { icono: Droplet, texto: 'Agua certificada por la SEREMI' },
    { icono: Zap, texto: 'Medidor de luz' },
    { icono: FileText, texto: 'Rol propio al escriturar' },
    { icono: DoorOpen, texto: 'Portón automático' },
    { icono: BrickWall, texto: 'Recinto cerrado' },
    { icono: Route, texto: 'Calles compactadas con maicillo' },
    { icono: LampFloor, texto: 'Luminarias solares' },
    { icono: Footprints, texto: 'Veredas con soleras' },
    { icono: CarFront, texto: 'Estacionamiento para visitas' },
    { icono: Trees, texto: 'Áreas verdes' },
]

/* Fotos reales de «Así se ve hoy», cada una con una frase que invita a imaginarse ahí.
   Solo datos ya confirmados en la landing (10 min en auto de la playa); sin promesas de plusvalía. */
const FOTOS_HOY = [
    { src: '/assets/minipie/galeria/lomas-2.webp', w: 640, h: 640, alt: 'Terreno de Lomas del Mar', frase: 'Tu terreno, con el mar en el horizonte' },
    { src: '/assets/minipie/galeria/lomas-3.webp', w: 640, h: 640, alt: 'Camino interior de Lomas del Mar', frase: 'Rodeado de naturaleza' },
    { src: '/assets/minipie/galeria/lomas-4.webp', w: 640, h: 640, alt: 'Vista de Lomas del Mar', frase: 'Tranquilidad a minutos del mar' },
    { src: '/assets/minipie/galeria/hoy-terreno.webp', w: 800, h: 1000, alt: 'Terreno de Lomas del Mar con eucaliptos al fondo', frase: 'Aquí puede empezar la casa que imaginas' },
    { src: '/assets/minipie/galeria/hoy-dron-playa.webp', w: 800, h: 1000, alt: 'Vista aérea de Lomas del Mar con la playa al fondo', frase: 'La playa a 10 minutos en auto' },
]

/* El pie "desde" de la portada. El HTML trae los dos montos y el CSS muestra
   el que corresponde según <html data-terreno="390"> (lo marca page.tsx antes
   de pintar), así la página sigue siendo estática y no parpadea. */
function PieDesde() {
    return (
        <>
            <span className={styles.pie200}>$1.500.000</span>
            <span className={styles.pie390}>$3.500.000</span>
        </>
    )
}

export default function LomasDelMarVeranoClient() {
    const router = useRouter()
    const consentimiento = useConsentimiento()
    const formRef = useRef<HTMLDivElement>(null)
    const compararRef = useRef<HTMLDivElement>(null)
    const [compararVisible, setCompararVisible] = useState(false)

    /* Comparación: los ✓ y las ✕ aparecen uno a uno al entrar en pantalla,
       y la animación se repite cada 5 segundos mientras la sección se ve. */
    useEffect(() => {
        const el = compararRef.current
        if (!el) return
        let intervalo: ReturnType<typeof setInterval> | undefined
        let cuadro = 0
        const repetir = () => {
            setCompararVisible(false)
            cuadro = requestAnimationFrame(() => {
                cuadro = requestAnimationFrame(() => setCompararVisible(true))
            })
        }
        const observador = new IntersectionObserver(
            ([e]) => {
                if (e.isIntersecting) {
                    setCompararVisible(true)
                    if (!intervalo) intervalo = setInterval(repetir, 5000)
                } else if (intervalo) {
                    clearInterval(intervalo)
                    intervalo = undefined
                }
            },
            { threshold: 0.35 }
        )
        observador.observe(el)
        return () => {
            observador.disconnect()
            if (intervalo) clearInterval(intervalo)
            cancelAnimationFrame(cuadro)
        }
    }, [])

    /* La barra fija del celular se esconde mientras el formulario está a la
       vista: ahí repetiría el mismo botón que la persona ya tiene enfrente. */
    const [formVisible, setFormVisible] = useState(false)
    useEffect(() => {
        const tarjeta = formRef.current
        if (!tarjeta) return
        const io = new IntersectionObserver(([e]) => setFormVisible(e.isIntersecting), { threshold: 0.15 })
        io.observe(tarjeta)
        return () => io.disconnect()
    }, [])

    /* React no escribe el atributo `muted` en el HTML del servidor, y sin él el
       navegador no deja que el video parta solo. Se silencia y se da play acá,
       solo al video que se ve (el de escritorio o el del celular): los dos van
       con preload="none" para que cada pantalla descargue solo el suyo.
       Se repite cuando la pantalla cruza los 768 px (girar el teléfono,
       achicar la ventana): si no, el video que aparece se quedaba sin partir. */
    useEffect(() => {
        const consulta = window.matchMedia('(max-width: 768px)')
        const reproducirVisible = () => {
            document.querySelectorAll<HTMLVideoElement>('video[data-hero]').forEach((v) => {
                if (getComputedStyle(v).display === 'none') {
                    v.pause()
                    return
                }
                v.muted = true
                v.play().catch(() => {})
            })
        }
        /* El video parte recién cuando la página terminó de cargar: hasta ahí se
           ve el póster (que es lo que mide el LCP) y el video no le quita ancho
           de banda al resto de la portada. */
        let partio = false
        const partir = () => {
            if (partio) return
            partio = true
            reproducirVisible()
            consulta.addEventListener('change', reproducirVisible)
        }
        if (document.readyState === 'complete') partir()
        else window.addEventListener('load', partir, { once: true })
        return () => {
            window.removeEventListener('load', partir)
            consulta.removeEventListener('change', reproducirVisible)
        }
    }, [])

    /* Pósters de los videos bajo el pliegue: se ponen recién cuando el video se
       acerca a la pantalla y solo si se muestra en esta pantalla (los de PC y
       celular van ambos en el HTML), para no bajarlos todos al abrir. */
    useEffect(() => {
        const videos = Array.from(document.querySelectorAll<HTMLVideoElement>('video[data-poster]'))
        const observador = new IntersectionObserver(
            (entradas) => {
                entradas.forEach((e) => {
                    const v = e.target as HTMLVideoElement
                    if (!e.isIntersecting || getComputedStyle(v).display === 'none') return
                    v.poster = v.dataset.poster ?? ''
                    observador.unobserve(v)
                })
            },
            { rootMargin: '800px 0px' }
        )
        videos.forEach((v) => observador.observe(v))
        return () => observador.disconnect()
    }, [])

    /* «Así se ve hoy»: el dron se reproduce solo (sin audio) al entrar en pantalla.
       Solo se descarga la versión visible: la de PC o la de celular. */
    useEffect(() => {
        const videos = Array.from(document.querySelectorAll<HTMLVideoElement>('video[data-hoy]'))
        const enVista = new Set<HTMLVideoElement>()
        const actualizar = () => {
            videos.forEach((v) => {
                if (enVista.has(v) && getComputedStyle(v).display !== 'none') {
                    v.muted = true
                    v.play().catch(() => {})
                } else {
                    v.pause()
                }
            })
        }
        const observador = new IntersectionObserver(
            (entradas) => {
                entradas.forEach((e) => {
                    const v = e.target as HTMLVideoElement
                    if (e.isIntersecting) enVista.add(v)
                    else enVista.delete(v)
                })
                actualizar()
            },
            { rootMargin: '200px 0px' }
        )
        videos.forEach((v) => observador.observe(v))
        const consulta = window.matchMedia('(max-width: 768px)')
        consulta.addEventListener('change', actualizar)
        return () => {
            observador.disconnect()
            consulta.removeEventListener('change', actualizar)
        }
    }, [])


    // Paso 1
    const [paso, setPaso] = useState<1 | 2>(1)
    const [opcion, setOpcion] = useState<OpcionPlan | null>(null)
    const terreno = opcion?.terreno ?? null
    const pie = opcion?.pie ?? null

    // Paso 2
    const [datos, setDatos] = useState({ nombre: '', celular: '', email: '', comuna: '', comunaOtra: '' })
    const [errores, setErrores] = useState<Partial<Record<Campo, string | null>>>({})
    const [estado, setEstado] = useState<'idle' | 'enviando' | 'error'>('idle')

    // Plan
    const [planId, setPlanId] = useState<PlanVerano['id']>('minipie-200')

    /* Anuncio de 390 m²: parte con el Minipie 390 elegido en los planes y en el paso 1. */
    useEffect(() => {
        if (document.documentElement.dataset.terreno !== '390') return
        setPlanId('minipie-390')
        setOpcion(OPCIONES_PLAN[1])
    }, [])
    const [tablaAbierta, setTablaAbierta] = useState(false)
    const plan = PLANES_VERANO.find((p) => p.id === planId)!

    const elegirOpcion = (o: OpcionPlan) => {
        setOpcion(o)
        if (o.id === 'minipie-200' || o.id === 'minipie-390') setPlanId(o.id)
    }

    /* «Agendar visita al terreno» baja al formulario del asesor. Mientras baja
       cargan fotos y videos que cambian el alto de la página, y el scroll suave
       puede quedar corto: se revisa dos veces y se corrige si hace falta. */
    const irAlAsesor = () => {
        const llegar = () => {
            const el = document.getElementById('cotiza-asesor')
            if (!el) return
            const margen = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
            const arriba = el.getBoundingClientRect().top - margen
            if (Math.abs(arriba) > 24) window.scrollTo({ top: window.scrollY + arriba, behavior: 'smooth' })
        }
        llegar()
        setTimeout(llegar, 900)
        setTimeout(llegar, 1800)
    }

    /* Al pasar al paso 2 la tarjeta crece: si su borde de arriba quedó bajo la
       barra, se sube a la vista; y el foco va al nombre sin mover la página. */
    const irAlPaso2 = () => {
        setPaso(2)
        requestAnimationFrame(() => {
            const tarjeta = formRef.current
            if (tarjeta && tarjeta.getBoundingClientRect().top < 120) tarjeta.scrollIntoView({ behavior: 'smooth', block: 'start' })
            document.getElementById('v-nombre')?.focus({ preventScroll: true })
        })
    }


    const irAlPaso1 = () => {
        setPaso(1)
        formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }

    const cambiar = (campo: Campo) => (e: React.ChangeEvent<HTMLInputElement>) => {
        const valor = e.currentTarget.value
        setDatos((d) => ({ ...d, [campo]: valor }))
        // Si ya había un error y la persona lo corrige, se quita; no se marca uno nuevo mientras escribe.
        if (errores[campo] && !validar(campo, valor)) setErrores((er) => ({ ...er, [campo]: null }))
    }
    const alSalir = (campo: Campo) => () => setErrores((er) => ({ ...er, [campo]: validar(campo, datos[campo]) }))

    const comunaEsOtra = datos.comuna === OTRA
    const camposPaso2: Campo[] = ['nombre', 'celular', 'email', 'comuna', ...(comunaEsOtra ? (['comunaOtra'] as Campo[]) : [])]

    const enviar = async (e: React.FormEvent) => {
        e.preventDefault()
        const nuevos = Object.fromEntries(camposPaso2.map((c) => [c, validar(c, datos[c])]))
        setErrores(nuevos)
        if (Object.values(nuevos).some(Boolean)) return

        setEstado('enviando')
        try {
            const eventId = newEventId()
            const ciudad = comunaEsOtra ? datos.comunaOtra.trim() : `${datos.comuna} (Región Metropolitana)`
            // Nota 7: el pie va en la etiqueta del lead para que el asesor sepa con qué mensaje partir.
            const proyecto = `${ETIQUETA_LEAD} - ${opcion?.titulo ?? 'Sin plan'} - ${terreno ?? 'Aún no sé'} - Pie: ${pie ?? 'sin respuesta'}`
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

            const w = window as unknown as TrackingWindow
            w.fbq?.('track', 'Lead', { content_name: ETIQUETA_LEAD, content_category: 'Real Estate', currency: 'CLP' }, { eventID: eventId })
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

            // Nota 7: "Prefiero contado" muestra además Arena y Sol en /gracias.
            router.push(pie === 'Prefiero contado' ? '/gracias?plan=contado' : '/gracias')
        } catch (err) {
            console.error(err)
            setEstado('error')
        }
    }

    const campo = (c: Campo, etiqueta: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
        <div className={styles.campo}>
            <label htmlFor={`v-${c}`}>{etiqueta}</label>
            <input
                id={`v-${c}`}
                name={c}
                value={datos[c]}
                onChange={cambiar(c)}
                onBlur={alSalir(c)}
                aria-invalid={errores[c] ? true : undefined}
                aria-describedby={errores[c] ? `v-${c}-error` : undefined}
                {...props}
            />
            {errores[c] && (
                <p className={styles.error} id={`v-${c}-error`}>
                    {errores[c]}
                </p>
            )}
        </div>
    )

    const dato = (titulo: string, valor: string, destacado = false) => (
        <div className={`${styles.planDato} ${destacado ? styles.planDatoPie : ''}`}>
            <dt>{titulo}</dt>
            <dd>{valor}</dd>
        </div>
    )

    return (
        <div className={styles.pagina}>
            <MetaTrackPageView eventName="ViewContent" customData={{ content_name: ETIQUETA_LEAD, content_category: 'Real Estate' }} />
            {/* Nota 23: en el celular Ali va a la izquierda, chico, sin tapar la barra fija. */}
            <style>{`@media (max-width:768px){#whatsapp-float{left:0;right:auto;align-items:flex-start}}`}</style>

            {/* Cintillo de verano con la promo. Su botón no saca de la página: baja al formulario. */}
            <div className={styles.cintillo}>
                <div className={`${styles.contenedor} ${styles.cintilloInner}`}>
                    <p className={styles.cintilloTexto}>
                        {/* Un solo span: el párrafo es flex y cada monto sería un ítem aparte. */}
                        <span>☀️ Minipie este verano: pie desde <PieDesde /></span>
                        <span className={styles.cintilloSub}>· Cuotas en pesos · Sin evaluación bancaria</span>
                    </p>
                    <button type="button" className={styles.cintilloCta} onClick={irAlPaso1}>
                        Ver mi plan →
                    </button>
                </div>
            </div>

            {/* 1. Barra mínima: logo y WhatsApp. Sin menú ni enlaces que saquen de la página. */}
            <header className={styles.barra}>
                <div className={`${styles.contenedor} ${styles.barraInner}`}>
                    <div className={styles.barraMarca}>
                        <img src="/images/logo-alimin-imagotipo.webp" alt="Alimin" width={120} height={40} />
                        <span className={styles.barraProyecto}>Lomas del Mar</span>
                    </div>
                    <a className={styles.btnWhatsapp} href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={18} aria-hidden /> WhatsApp
                    </a>
                </div>
            </header>

            <main>
                {/* 2–12. Hero con el formulario en dos pasos */}
                {/* En el celular: video y texto, cinta, planes y luego el formulario. */}
                <div className={styles.inicio}>
                <section className={styles.hero}>
                    {/* 2. Video real liviano: WebM de menos de 2 MB con póster WebP, sin sonido. */}
                    <video data-hero className={styles.heroVideo} muted loop playsInline preload="none" aria-hidden>
                        <source src="/videos/verano/portada-pc.webm" type="video/webm" />
                        {/* Respaldo para los iPhone y Safari que no reproducen WebM. */}
                        <source src="/videos/verano/portada-pc.mp4" type="video/mp4" />
                    </video>
                    <div className={styles.heroVelo} />

                    <div className={`${styles.contenedor} ${styles.heroGrid}`}>
                        <div className={styles.heroTexto}>
                            {/* En el celular el video va dentro del bloque de texto: se ve limpio
                                arriba y sigue detrás del titular y los botones con un velo al 60%. */}
                        <video data-hero className={styles.heroVideoMovil} muted loop playsInline preload="none" aria-hidden>
                            <source src="/videos/verano/portada-movil.webm" type="video/webm" />
                            <source src="/videos/verano/portada-movil.mp4" type="video/mp4" />
                        </video>
                            <div className={styles.heroVeloMovil} aria-hidden />
                            <span className={styles.heroEtiqueta}>Lomas del Mar · El Tabo</span>
                            {/* 3. H1 idéntico al titular del anuncio; con ?terreno=390 cambia el pie. */}
                            <h1 className={styles.h1}>
                                Tu terreno en El Tabo con pie desde <em><PieDesde /></em>
                            </h1>
                            {/* 4. Las tres ideas del speech: pie, pesos, sin banco. */}
                            <p className={styles.heroBajada}>
                                Promoción Minipie de verano: terrenos de 200 y 390 m² con crédito directo en pesos, sin banco. A 10 minutos en
                                auto de la playa.
                            </p>
                            <div className={styles.heroBotones}>
                                <button type="button" className={styles.btnPrincipal} onClick={irAlPaso1}>
                                    Arma tu plan de pago
                                </button>
                                <button
                                    type="button"
                                    className={styles.btnSecundario}
                                    onClick={irAlAsesor}
                                >
                                    Agendar visita al terreno
                                </button>
                            </div>
                        </div>

                        <div className={styles.tarjetaForm} ref={formRef} id="plan-de-pago">
                            <div className={styles.avance}>
                                <span>Paso {paso} de 2</span>
                                <span>{paso === 1 ? 'Arma tu plan' : 'Tus datos'}</span>
                            </div>
                            <div className={styles.avanceBarra} aria-hidden>
                                <span style={{ width: paso === 1 ? '50%' : '100%' }} />
                            </div>

                            {paso === 1 ? (
                                <>
                                    {/* 6. Paso 1 sin datos personales. */}
                                    <fieldset className={styles.pregunta}>
                                        <legend>¿Qué plan te interesa?</legend>
                                        <div className={styles.listaPlanes}>
                                            {OPCIONES_PLAN.map((o) => (
                                                <button
                                                    key={o.id}
                                                    type="button"
                                                    className={styles.filaPlan}
                                                    aria-pressed={opcion?.id === o.id}
                                                    onClick={() => elegirOpcion(o)}
                                                >
                                                    <span className={styles.filaPlanTexto}>
                                                        <strong>{o.titulo}</strong>
                                                        <small>{o.detalle}</small>
                                                    </span>
                                                    <span className={styles.filaPlanValor}>{o.valor}</span>
                                                </button>
                                            ))}
                                        </div>
                                        <p className={styles.filaPlanNota}>A la derecha, la cuota del año 1 (en contado, el precio).</p>
                                    </fieldset>
                                    {/* 8. Lleva al paso 2 en la misma tarjeta, sin recargar. */}
                                    <button type="button" className={styles.btnPrincipal} disabled={!opcion} onClick={irAlPaso2}>
                                        Ver mi plan de pago →
                                    </button>
                                    {!opcion && <p className={styles.ayuda}>Elige un plan para seguir.</p>}
                                </>
                            ) : (
                                <form onSubmit={enviar} noValidate>
                                    <div className={styles.resumenPaso1}>
                                        <span>
                                            {opcion?.titulo} · {opcion?.id === 'contado' ? 'Contado' : `Pie ${pie}`}
                                        </span>
                                        <button type="button" className={styles.volver} onClick={() => setPaso(1)}>
                                            Cambiar
                                        </button>
                                    </div>
                                    {/* 9. Cuatro campos con autocompletar. */}
                                    <div className={styles.camposGrid}>
                                    {campo('nombre', 'Nombre', { type: 'text', autoComplete: 'name' })}
                                    {campo('celular', 'Celular (WhatsApp)', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', placeholder: '9 1234 5678' })}
                                    {campo('email', 'Correo', { type: 'email', autoComplete: 'email', inputMode: 'email' })}
                                    {campo('comuna', 'Comuna', { type: 'text', list: 'v-comunas-rm', autoComplete: 'off', placeholder: 'Escribe o elige tu comuna' })}
                                    <datalist id="v-comunas-rm">
                                        {COMUNAS_RM.map((c) => (
                                            <option key={c} value={c} />
                                        ))}
                                        <option value={OTRA} />
                                    </datalist>
                                    {comunaEsOtra && campo('comunaOtra', '¿Cuál comuna?', { type: 'text', autoComplete: 'address-level2' })}
                                    </div>

                                    {/* 10. Dos casillas separadas, ninguna marcada de antemano (Ley 21.719). */}
                                    <ConsentimientoFormulario
                                        consentimiento={consentimiento}
                                        textoContacto="y que Alimin use mis datos para responder esta cotización."
                                        style={{ margin: '4px 0 16px' }}
                                    />

                                    {/* 11. Primera persona y con el beneficio. */}
                                    <button type="submit" className={styles.btnPrincipal} disabled={estado === 'enviando'}>
                                        {estado === 'enviando' ? 'Enviando…' : 'Quiero mi plan de pago'}
                                    </button>
                                    {/* 12. Quita la ansiedad justo debajo del botón. */}
                                    <p className={styles.ayuda}>Te escribe un asesor por WhatsApp en minutos, de 9 a 21 h. Sin compromiso.</p>
                                    {estado === 'error' && (
                                        <p className={styles.envioError} role="alert">
                                            No pudimos enviar tus datos. Inténtalo de nuevo o escríbenos por WhatsApp.
                                        </p>
                                    )}
                                </form>
                            )}
                        </div>
                        {/* 5. Datos informativos en una cinta que corre a la izquierda. No son
                            botones: no tienen borde, cursor ni hover. La lista va dos veces
                            para que el giro no tenga corte; la copia la ignoran los lectores. */}
                        <div className={styles.cinta}>
                            <div className={styles.cintaPista}>
                                {[0, 1].map((copia) => (
                                    <ul key={copia} className={styles.cintaLista} aria-hidden={copia === 1 || undefined}>
                                        {[
                                            'El Tabo',
                                            '10 min en auto de la playa',
                                            '200 y 390 m²',
                                            'Pie desde',
                                            'Cuotas en pesos',
                                            'Sin banco',
                                            'Solo tu Informe CMF',
                                            'Condominio cerrado',
                                        ].map((d) => (
                                            <li key={d}>{d === 'Pie desde' ? <>Pie desde <PieDesde /></> : d}</li>
                                        ))}
                                    </ul>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                {/* 16. Prueba de realidad: justo bajo la cinta del video de inicio. */}
                <section className={`${styles.seccion} ${styles.seccionHoy}`} aria-labelledby="t-hoy">
                    <div className={styles.contenedor}>
                        <div className={styles.realidadCabecera}>
                            <h2 className={styles.titulo} id="t-hoy">Así se ve hoy</h2>
                            <p className={styles.bajadaSeccion}>Video y fotos reales de Lomas del Mar.</p>
                        </div>
                        <div className={styles.realidadGrid}>
                            <div className={styles.realidadVideo}>
                                <video data-hoy className={styles.hoyPc} muted loop playsInline preload="none" data-poster="/videos/verano/hoy-pc-poster.webp" aria-label="Vista aérea de Lomas del Mar con el mar al fondo">
                                    <source src="/videos/verano/hoy-pc.webm" type="video/webm" />
                                    <source src="/videos/verano/hoy-pc.mp4" type="video/mp4" />
                                </video>
                                <video data-hoy className={styles.hoyMovil} muted loop playsInline preload="none" data-poster="/videos/verano/hoy-movil-poster.webp" aria-label="Vista aérea de Lomas del Mar con el mar al fondo">
                                    <source src="/videos/verano/hoy-movil.webm" type="video/webm" />
                                    <source src="/videos/verano/hoy-movil.mp4" type="video/mp4" />
                                </video>
                            </div>
                            <div className={styles.realidadFotos}>
                                {FOTOS_HOY.map((foto) => (
                                    <figure key={foto.src} className={styles.realidadFoto}>
                                        <Image src={foto.src} alt={foto.alt} width={foto.w} height={foto.h} sizes="(max-width: 768px) 72vw, 240px" />
                                        <figcaption>{foto.frase}</figcaption>
                                    </figure>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                {/* 13–15. Tu plan, en pesos */}
                <section className={`${styles.seccion} ${styles.seccionCrema} ${styles.seccionPlan}`} aria-labelledby="t-plan">
                    <div className={styles.contenedor}>
                        <span className={styles.eyebrow}>Planes oficiales</span>
                        <h2 className={styles.titulo} id="t-plan">Tu plan, en pesos</h2>
                        <p className={styles.bajadaSeccion}>Elige un plan para ver el pie, la cuota, el total a crédito y el valor contado.</p>

                        <div className={styles.planGrid}>
                            <div>
                                {/* 13. Pestañas que cambian la tarjeta. */}
                                <div className={styles.pestanas} role="tablist" aria-label="Planes de pago">
                                    {PLANES_VERANO.map((p) => (
                                        <button
                                            key={p.id}
                                            type="button"
                                            role="tab"
                                            id={`tab-${p.id}`}
                                            aria-selected={planId === p.id}
                                            aria-controls="panel-plan"
                                            className={styles.pestana}
                                            onClick={() => {
                                                setPlanId(p.id)
                                                setTablaAbierta(false)
                                            }}
                                        >
                                            {p.etiqueta}
                                        </button>
                                    ))}
                                </div>
                                <div className={styles.planCard} role="tabpanel" id="panel-plan" aria-labelledby={`tab-${plan.id}`}>
                                    <dl className={styles.planDatos}>
                                        {dato('Pie', clp(plan.pie), true)}
                                        {dato('Cuota año 1', clp(plan.cuotaInicial))}
                                        {dato('N° de cuotas', `${plan.cuotas} cuotas`)}
                                        {dato('Total a crédito', clp(plan.totalCredito))}
                                        {dato('Valor contado', clp(plan.contado))}
                                    </dl>
                                    {/* 14. Tabla expandible año por año. */}
                                    <button type="button" className={styles.tablaToggle} aria-expanded={tablaAbierta} onClick={() => setTablaAbierta((v) => !v)}>
                                        Ver cuota a cuota <ChevronDown size={16} aria-hidden />
                                    </button>
                                    {tablaAbierta && (
                                        <>
                                            <table className={styles.tabla}>
                                                <thead>
                                                    <tr>
                                                        <th scope="col">Año</th>
                                                        <th scope="col">Cuotas</th>
                                                        <th scope="col">Cuota mensual</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {plan.tramos.map((t) => (
                                                        <tr key={t.anio}>
                                                            <td>Año {t.anio}</td>
                                                            <td>
                                                                {t.desde} a {t.hasta}
                                                            </td>
                                                            <td>{clp(t.cuota)}</td>
                                                        </tr>
                                                    ))}
                                                    <tr>
                                                        <td>Cuota final</td>
                                                        <td>{plan.cuotas}</td>
                                                        <td>{clp(plan.cuotaFinal)}</td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                            <p className={styles.notaTabla}>La cuota se ajusta una vez al año, según esta tabla, que forma parte de tu contrato. Saldo a financiar: {clp(plan.saldoFinanciar)}.</p>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* 15. Lo que incluye el precio, con íconos de línea en verde. */}
                            <div className={styles.incluye}>
                                <h3>El precio incluye</h3>
                                <ul className={styles.incluyeLista}>
                                    {INCLUYE.map(({ icono: Icono, texto }, i) => (
                                        <li key={texto} style={{ '--i': i } as CSSProperties}>
                                            <Icono size={22} strokeWidth={1.75} aria-hidden /> {texto}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                </section>
                </div>

                {/* 17. Solo testimonios reales, con nombre. */}
                <section className={`${styles.seccion} ${styles.seccionCrema}`} aria-labelledby="t-testimonios">
                    <div className={`${styles.contenedor} ${styles.testimoniosCentro}`}>
                        <span className={styles.eyebrow}>Clientes reales</span>
                        <h2 className={styles.titulo} id="t-testimonios">Lo que dicen nuestros clientes</h2>
                        <div className={styles.testimonios}>
                            <figure className={styles.testimonio}>
                                <video src="/assets/minipie/testimonio-video.mp4" data-poster="/assets/minipie/testimonio-video-poster.webp" controls playsInline preload="none" />
                                <figcaption>
                                    Don Andrés
                                    <span>Cliente de Alimin</span>
                                </figcaption>
                            </figure>
                            <figure className={styles.testimonio}>
                                <video src="/videos/arena-y-sol/testimonio-soledad.mp4" data-poster="/videos/arena-y-sol/testimonio-soledad-poster.webp" controls playsInline preload="none" />
                                <figcaption>
                                    Soledad
                                    <span>Clienta de Alimin</span>
                                </figcaption>
                            </figure>
                        </div>
                    </div>

                    {/* Cintillo de clientes nuevos (el mismo de la página de Lomas del Mar), corre a la izquierda. */}
                    <div className={styles.clientesNuevos}>
                        <h3 className={styles.clientesNuevosTitulo}>Nuestros nuevos clientes en Lomas del Mar</h3>
                        <div className={styles.clientesCinta}>
                            <div className={styles.clientesPista}>
                                {[0, 1].map((copia) =>
                                    [1, 2, 3, 4, 5, 6].map((n) => (
                                        <Image
                                            key={`${copia}-${n}`}
                                            src={`/assets/minipie/testimonio-${n}.webp`}
                                            alt={copia === 0 ? 'Nuevo cliente de Alimin en Lomas del Mar' : ''}
                                            aria-hidden={copia === 1 || undefined}
                                            width={236}
                                            height={295}
                                            sizes="236px"
                                        />
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </section>

                {/* 18. Comparación destacada: Alimin frente al banco. */}
                <section className={`${styles.seccion} ${styles.seccionComparar}`} aria-labelledby="t-comparacion">
                    <div className={styles.contenedor}>
                        <div className={styles.compararCabecera}>
                            <span className={styles.eyebrow}>La gran diferencia</span>
                            <h2 className={styles.titulo} id="t-comparacion">Crédito directo o banco</h2>
                            <p className={styles.bajadaSeccion}>Lo que cambia cuando financias con Alimin.</p>
                        </div>
                        <div className={styles.comparar} ref={compararRef} data-visible={compararVisible || undefined}>
                            <div className={`${styles.compararCard} ${styles.compararAlimin}`}>
                                <span className={styles.compararSello}>Tu mejor opción</span>
                                <h3>Crédito directo Alimin</h3>
                                <ul>
                                    {COMPARACION.map((f, i) => (
                                        <li key={f.tema} style={{ '--i': i } as CSSProperties}>
                                            <Check className={styles.compararSi} size={22} strokeWidth={3} aria-hidden />
                                            <span>
                                                <small>{f.tema}</small>
                                                <strong>{f.alimin}</strong>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                <button type="button" className={styles.btnPrincipal} onClick={irAlPaso1}>
                                    Ver mi plan de pago →
                                </button>
                            </div>
                            <div className={`${styles.compararCard} ${styles.compararBanco}`}>
                                <h3>Banco</h3>
                                <ul>
                                    {COMPARACION.map((f, i) => (
                                        <li key={f.tema} style={{ '--i': i } as CSSProperties}>
                                            <X className={styles.compararNo} size={20} strokeWidth={2.5} aria-hidden />
                                            <span>
                                                <small>{f.tema}</small>
                                                <strong>{f.banco}</strong>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        {/* 19. Requisito, en el mismo bloque de la comparación. */}
                        <div className={styles.requisito}>
                            <div className={styles.requisitoIcono}>
                                <FileSearch size={28} strokeWidth={1.75} aria-hidden />
                            </div>
                            <div className={styles.requisitoTexto}>
                                <h3>Lo único que te pedimos: tu Informe de Deudas de la CMF</h3>
                                <p>Es gratis, se descarga con tu ClaveÚnica y te lo pedimos recién al reservar.</p>
                            </div>
                            <a className={styles.requisitoBoton} href={CMF_INFORME_URL} target="_blank" rel="noopener noreferrer">
                                Descargar mi informe CMF
                                <ExternalLink size={16} strokeWidth={2.25} aria-hidden />
                            </a>
                        </div>

                        {/* Cotiza con un asesor: terreno, visita de esta semana y datos. */}
                        <CotizaAsesor
                            plan={plan}
                            onElegirPlan={(id) => {
                                setPlanId(id)
                                setTablaAbierta(false)
                            }}
                        />
                    </div>
                </section>

                {/* 20. Acordeón de 5 preguntas */}
                <section className={`${styles.seccion} ${styles.seccionCrema}`} aria-labelledby="t-faq">
                    <div className={styles.contenedor}>
                        <h2 className={styles.titulo} id="t-faq">Preguntas frecuentes</h2>
                        <div className={styles.faq}>
                            {PREGUNTAS.map(({ p, r }) => (
                                <details key={p} className={styles.faqItem}>
                                    <summary>
                                        {p} <ChevronDown size={20} aria-hidden />
                                    </summary>
                                    <p>{r}</p>
                                </details>
                            ))}
                        </div>
                    </div>
                </section>

                {/* 21. Mapa estático, no interactivo. Siempre "en auto". */}
                <section className={styles.seccion} aria-labelledby="t-mapa">
                    <div className={`${styles.contenedor} ${styles.mapaGrid}`}>
                        <div>
                            <span className={styles.eyebrow}>Ubicación</span>
                            <h2 className={styles.titulo} id="t-mapa">El Tabo, a 10 min en auto de la playa</h2>
                            <ul className={styles.mapaDatos}>
                                <li><MapPin size={20} aria-hidden /> Lomas del Mar, El Tabo, Litoral Central</li>
                                <li><Car size={20} aria-hidden /> 10 min en auto a la playa de El Tabo</li>
                                <li><Waves size={20} aria-hidden /> Cerca de Isla Negra, El Quisco y Cartagena</li>
                            </ul>
                        </div>
                        <MapaEstatico />
                    </div>
                </section>
            </main>

            {/* 22. Nota legal completa, legible (13 px mínimo). */}
            <footer className={styles.legal}>
                <div className={styles.contenedor}>
                    <p>
                        Valores vigentes a diciembre de 2026, sujetos a disponibilidad. Cuotas en pesos chilenos, que se ajustan una vez al año según la tabla del
                        contrato. El contado, el pie, las cuotas y el total a crédito de cada plan son los que se muestran en la sección «Tu plan, en pesos».
                    </p>
                    <p>
                        La promoción Minipie aplica a los terrenos de Lomas del Mar disponibles al momento de reservar. Las fotos y videos son del proyecto. Alimin SpA.
                    </p>
                </div>
            </footer>

            {/* 23. Barra fija abajo en el celular, lleva al paso 1. */}
            <div className={styles.barraFija} data-oculta={formVisible || undefined} aria-hidden={formVisible || undefined}>
                <button type="button" className={styles.btnPrincipal} onClick={irAlPaso1}>
                    Ver mi plan de pago →
                </button>
            </div>

            <AliFloatingCharacter utmPorDefecto={UTM_VERANO} />
        </div>
    )
}

/* Mapa esquemático de la costa: una imagen, no un mapa interactivo (nota 21). */
function MapaEstatico() {
    return (
        <svg className={styles.mapa} viewBox="0 0 640 400" role="img" aria-label="Mapa: Lomas del Mar está a 10 minutos en auto de la playa de El Tabo">
            <rect width="640" height="400" fill="#eef4e8" />
            {/* Mar */}
            <path d="M0 0 H190 C170 60 205 110 180 170 C160 220 200 270 175 330 C165 360 175 385 170 400 H0 Z" fill="#cfe6f2" />
            <path d="M190 0 C170 60 205 110 180 170 C160 220 200 270 175 330 C165 360 175 385 170 400" fill="none" stroke="#f3e3b5" strokeWidth="10" />
            <text x="70" y="210" fill="#5b8fa8" fontFamily="Montserrat, sans-serif" fontSize="15" fontWeight="700" letterSpacing="3">
                OCÉANO
            </text>
            <text x="70" y="230" fill="#5b8fa8" fontFamily="Montserrat, sans-serif" fontSize="15" fontWeight="700" letterSpacing="3">
                PACÍFICO
            </text>
            {/* Ruta costera */}
            <path d="M215 20 C235 90 220 150 230 200 C240 260 215 320 225 390" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
            <path d="M215 20 C235 90 220 150 230 200 C240 260 215 320 225 390" fill="none" stroke="#c9d4c0" strokeWidth="2" strokeLinecap="round" />
            {/* Camino al proyecto */}
            <path d="M230 200 C290 205 340 175 410 170" fill="none" stroke="#4ba646" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 10" />
            {/* Pueblos */}
            <circle cx="222" cy="75" r="5" fill="#25333e" />
            <text x="236" y="80" fill="#25333e" fontFamily="Roboto, sans-serif" fontSize="14">Isla Negra</text>
            <circle cx="230" cy="200" r="7" fill="#25333e" />
            <text x="244" y="226" fill="#25333e" fontFamily="Montserrat, sans-serif" fontSize="16" fontWeight="700">El Tabo</text>
            <circle cx="222" cy="330" r="5" fill="#25333e" />
            <text x="236" y="335" fill="#25333e" fontFamily="Roboto, sans-serif" fontSize="14">Cartagena</text>
            {/* Playa */}
            <circle cx="186" cy="196" r="9" fill="#f5a524" />
            <text x="96" y="176" fill="#9a5b12" fontFamily="Roboto, sans-serif" fontSize="13" fontWeight="700">Playa El Tabo</text>
            {/* Proyecto */}
            <circle cx="420" cy="168" r="36" fill="rgba(118,216,69,.22)" />
            <path d="M420 140 c-14 0 -24 10 -24 23 c0 18 24 39 24 39 s24 -21 24 -39 c0 -13 -10 -23 -24 -23 z" fill="#4ba646" />
            <circle cx="420" cy="163" r="8" fill="#fff" />
            <text x="460" y="160" fill="#1f2933" fontFamily="Montserrat, sans-serif" fontSize="17" fontWeight="800">Lomas del Mar</text>
            {/* Tiempo */}
            <rect x="282" y="228" width="168" height="38" rx="19" fill="#fff" stroke="#4ba646" strokeWidth="1.5" />
            <text x="366" y="252" textAnchor="middle" fill="#2d7a3a" fontFamily="Montserrat, sans-serif" fontSize="14" fontWeight="700">
                10 min en auto
            </text>
        </svg>
    )
}
