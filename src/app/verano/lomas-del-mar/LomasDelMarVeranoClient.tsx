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
    ChevronLeft,
    ChevronRight,
    DoorOpen,
    Droplet,
    ExternalLink,
    FileSearch,
    Footprints,
    LampFloor,
    Route,
    Sailboat,
    FileText,
    HardHat,
    Landmark,
    Mail,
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
import Footer from '@/components/layout/Footer'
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

/* Paso 1 compacto: una grilla de 2 columnas (200 m² y 390 m²) y 3 filas
   (Minipie, pie normal y contado), para que el paso entre en una pantalla sin
   bajar. Valores del PDF. Cada opción lleva el terreno y el pie que se guardan
   en el lead (nota 7). El contado va por tamaño (Nicolás, 10-12-2026). */
const OPCIONES_PLAN = [
    { id: 'minipie-200', grupo: 'Minipie', titulo: 'Minipie 200 m²', detalle: 'Pie $1.500.000', valor: '71 cuotas desde $550.000', terreno: '200 m²', pie: '$1.500.000' },
    { id: 'minipie-390', grupo: 'Minipie', titulo: 'Minipie 390 m²', detalle: 'Pie $3.500.000', valor: '81 cuotas desde $550.000', terreno: '390 m²', pie: '$3.500.000' },
    { id: 'normal-200', grupo: 'Pie normal', titulo: 'Pie normal 200 m²', detalle: 'Pie $5.500.000', valor: '56 cuotas desde $550.000', terreno: '200 m²', pie: '$5.500.000' },
    { id: 'normal-390', grupo: 'Pie normal', titulo: 'Pie normal 390 m²', detalle: 'Pie $7.500.000', valor: '68 cuotas desde $550.000', terreno: '390 m²', pie: '$7.500.000' },
    { id: 'contado-200', grupo: 'Contado', titulo: 'Contado 200 m²', detalle: '$33.000.000', valor: 'Pago al contado', terreno: '200 m²', pie: 'Prefiero contado' },
    { id: 'contado-390', grupo: 'Contado', titulo: 'Contado 390 m²', detalle: '$41.000.000', valor: 'Pago al contado', terreno: '390 m²', pie: 'Prefiero contado' },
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

/* Correo de la barra de abajo (Nicolás, 10-12-2026). */
const CORREO = 'bienesraices@aliminspa.cl'
const CORREO_URL = `mailto:${CORREO}?subject=${encodeURIComponent('Promoción Minipie de Lomas del Mar')}`

/* «Agendar visita al terreno» lleva a la agenda de Lomas del Mar, con el mapa de lotes. */
const AGENDA_URL = '/agendar-visita'

/* Mapa satelital de Google con el pin de Lomas del Mar (mismo lugar que la
   landing de Meta), algo más alejado para que se vea la costa. */
const MAPA_EMBED =
    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d20000!2d-71.6181184!3d-33.4617574!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x966215007f8800b9%3A0x952d8553bda618e5!2sLomas%20Del%20Mar%20-%20Alimin!5e1!3m2!1ses!2scl!4v1719000000000'
const MAPA_URL = 'https://www.google.com/maps/search/?api=1&query=-33.4617574%2C-71.6181184'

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

/* Lugares cercanos (Nicolás, 10-12-2026): las mismas fotos, lugares y datos
   de la página del proyecto (/proyectos/lomas-del-mar), ordenados por tiempo
   en auto. La playa de El Tabo va a 10 min (dato confirmado; la página del
   proyecto dice 5). Siempre "en auto". */
const LUGARES = [
    {
        titulo: 'Quebrada de Córdova',
        cat: 'Naturaleza',
        min: 8,
        Icono: Trees,
        img: '/assets/minipie/pasted-1782761902415-0.webp',
        alt: 'Quebrada de Córdova, donde el estero llega al mar',
        desc: 'Santuario de la naturaleza donde el estero se une al Pacífico.',
        info: ['Senderos entre bosque nativo', 'Avistamiento de aves', 'Caminatas y fotografía'],
    },
    {
        titulo: 'Playa de El Tabo',
        cat: 'Playa',
        min: 10,
        Icono: Waves,
        img: '/assets/minipie/pasted-1782761706285-0.webp',
        alt: 'Playa de El Tabo',
        desc: 'Playa extensa de arena y el centro del pueblo.',
        info: ['Costanera para caminar', 'Supermercados, comercio y restaurantes', 'Consultorio, bancos y bencineras'],
    },
    {
        titulo: 'Isla Negra',
        cat: 'Cultura',
        min: 12,
        Icono: Landmark,
        img: '/assets/minipie/pasted-1782761935471-0.webp',
        alt: 'Isla Negra, Casa Museo de Pablo Neruda',
        desc: 'La Casa Museo de Pablo Neruda, Monumento Histórico Nacional.',
        info: ['Feria de artesanía', 'Playa de roca para el atardecer', 'Cafés y restaurantes'],
    },
    {
        titulo: 'Algarrobo',
        cat: 'Verano',
        min: 20,
        Icono: Sailboat,
        img: '/assets/minipie/pasted-1782761947129-0.webp',
        alt: 'Algarrobo, San Alfonso del Mar y su gran laguna cristalina',
        desc: 'San Alfonso del Mar y las playas más visitadas del Litoral.',
        info: ['Playas y deportes náuticos', 'Islote Pájaros Niños, con pingüinos de Humboldt', 'Restaurantes y vida de verano'],
    },
] as const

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

    /* Galería de «Así se ve hoy»: cada foto se abre en grande. */
    const [fotoAbierta, setFotoAbierta] = useState<number | null>(null)
    useEffect(() => {
        if (fotoAbierta === null) return
        const tecla = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setFotoAbierta(null)
            if (e.key === 'ArrowRight') setFotoAbierta((i) => (i === null ? i : (i + 1) % FOTOS_HOY.length))
            if (e.key === 'ArrowLeft') setFotoAbierta((i) => (i === null ? i : (i - 1 + FOTOS_HOY.length) % FOTOS_HOY.length))
        }
        const antes = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        window.addEventListener('keydown', tecla)
        return () => {
            document.body.style.overflow = antes
            window.removeEventListener('keydown', tecla)
        }
    }, [fotoAbierta])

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
        setOpcion(OPCIONES_PLAN.find((o) => o.id === 'minipie-390') ?? null)
    }, [])
    const [tablaAbierta, setTablaAbierta] = useState(false)
    const plan = PLANES_VERANO.find((p) => p.id === planId)!

    const elegirOpcion = (o: OpcionPlan) => {
        setOpcion(o)
        const delPlan = PLANES_VERANO.find((p) => p.id === o.id)
        if (delPlan) setPlanId(delPlan.id)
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
            {/* Ali va a la derecha, chico y por encima de la barra fija (Nicolás,
                10-12-2026: a la izquierda el chat se abría cortado). */}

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

            {/* Sin barra de logo y WhatsApp arriba (Nicolás, 10-12-2026): el logo va
                dentro del hero y WhatsApp y correo en la barra de abajo. */}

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
                            <img className={styles.heroLogo} src="/images/logo-alimin-imagotipo.webp" alt="Alimin" width={120} height={40} />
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
                                <a className={styles.btnSecundario} href={AGENDA_URL}>
                                    Agendar visita al terreno
                                </a>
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
                                        <div className={styles.gridPlanes}>
                                            <span className={styles.gridPlanesCabecera} aria-hidden>200 m²</span>
                                            <span className={styles.gridPlanesCabecera} aria-hidden>390 m²</span>
                                            {OPCIONES_PLAN.map((o) => (
                                                <button
                                                    key={o.id}
                                                    type="button"
                                                    className={styles.celdaPlan}
                                                    data-contado={o.grupo === 'Contado' || undefined}
                                                    aria-pressed={opcion?.id === o.id}
                                                    aria-label={`${o.titulo}: ${o.detalle}, ${o.valor}`}
                                                    onClick={() => elegirOpcion(o)}
                                                >
                                                    <small>{o.grupo}</small>
                                                    <strong>{o.detalle}</strong>
                                                    <span>{o.valor}</span>
                                                </button>
                                            ))}
                                        </div>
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
                                            {opcion?.titulo} · {opcion?.grupo === 'Contado' ? opcion.detalle : `Pie ${pie}`}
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
                            <p className={styles.bajadaSeccion}>Video y fotos reales de Lomas del Mar, un proyecto en construcción.</p>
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
                                {FOTOS_HOY.map((foto, i) => (
                                    <figure key={foto.src} className={styles.realidadFoto}>
                                        <button type="button" className={styles.realidadFotoBoton} onClick={() => setFotoAbierta(i)} aria-label={`Ver en grande: ${foto.alt}`}>
                                            <Image src={foto.src} alt={foto.alt} width={foto.w} height={foto.h} sizes="(max-width: 768px) 72vw, 240px" />
                                            <span className={styles.realidadFrase}>{foto.frase}</span>
                                        </button>
                                    </figure>
                                ))}
                            </div>
                        </div>
                        <Confianza />
                    </div>
                </section>

                {/* 16b. Lugares cercanos (Nicolás, 10-12-2026). Va justo después de «Así se
                    ve hoy»: primero el terreno, después lo que hay a su alrededor, y recién
                    ahí el plan de pago. Responde «¿dónde queda y qué hay cerca?», que aparece
                    antes que la duda del precio en quien llega frío desde un anuncio. */}
                <section className={`${styles.seccion} ${styles.seccionLugares}`} aria-labelledby="t-lugares" id="lugares">
                    <div className={styles.contenedor}>
                        <div className={styles.lugaresCabecera}>
                            <span className={styles.eyebrow}>Alrededor de tu terreno</span>
                            <h2 className={styles.titulo} id="t-lugares">Lo mejor del Litoral, a minutos</h2>
                            <p className={styles.bajadaSeccion}>Playa, naturaleza y cultura cerca de Lomas del Mar. Tiempos en auto.</p>
                        </div>

                        {/* La ruta: desde el terreno a cada lugar, en minutos. */}
                        <ol className={styles.lugaresRuta} aria-label="Tiempos en auto desde Lomas del Mar">
                            <li className={styles.lugaresRutaInicio}>
                                <span className={styles.lugaresRutaPunto}><MapPin size={16} aria-hidden /></span>
                                <span>Lomas del Mar</span>
                            </li>
                            {LUGARES.map((l) => (
                                <li key={l.titulo}>
                                    <span className={styles.lugaresRutaPunto}>{l.min}′</span>
                                    <span>{l.titulo}</span>
                                </li>
                            ))}
                        </ol>

                        <ul className={styles.lugaresGrid}>
                            {LUGARES.map(({ titulo, cat, min, Icono, img, alt, desc, info }) => (
                                <li key={titulo} className={styles.lugar}>
                                    <div className={styles.lugarFoto}>
                                        <Image src={img} alt={alt} fill sizes="(max-width: 768px) 78vw, 280px" />
                                        <span className={styles.lugarMinutos}>
                                            <Car size={15} aria-hidden /> {min} min
                                        </span>
                                        <span className={styles.lugarCategoria}>
                                            <Icono size={14} aria-hidden /> {cat}
                                        </span>
                                        <div className={styles.lugarTitulo}>
                                            <h3>{titulo}</h3>
                                            <p>{desc}</p>
                                        </div>
                                    </div>
                                    <ul className={styles.lugarInfo}>
                                        {info.map((t) => (
                                            <li key={t}>
                                                <Check size={15} strokeWidth={2.6} aria-hidden /> {t}
                                            </li>
                                        ))}
                                    </ul>
                                </li>
                            ))}
                        </ul>
                        <p className={styles.lugaresDesliza} aria-hidden>
                            Desliza para ver más lugares →
                        </p>

                        <div className={styles.lugaresPie}>
                            <a href="#t-mapa" className={styles.lugaresMapa}>
                                <MapPin size={17} aria-hidden /> Ver la ubicación en el mapa
                            </a>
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
                        <div className={styles.mapaSatelital}>
                            <iframe
                                src={MAPA_EMBED}
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                                title="Mapa satelital de Lomas del Mar, El Tabo"
                                allowFullScreen
                            />
                            <span className={styles.mapaChip}>
                                <Car size={16} aria-hidden /> 10 min en auto a la playa
                            </span>
                            <a className={styles.mapaAbrir} href={MAPA_URL} target="_blank" rel="noopener noreferrer">
                                <MapPin size={16} aria-hidden /> Abrir en Google Maps
                            </a>
                        </div>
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

            {/* Footer de siempre del sitio (Nicolás, 10-12-2026). El contenedor deja
                espacio abajo para que la barra fija no tape la última línea. */}
            <div className={styles.footerSitio}>
                <Footer />
            </div>

            {/* 23. Barra fija abajo: plan de pago, WhatsApp y correo (Nicolás, 10-12-2026). */}
            <nav className={styles.barraFija} aria-label="Contacto">
                <button type="button" className={styles.barraFijaPlan} onClick={irAlPaso1}>
                    Ver mi plan de pago →
                </button>
                <a className={`${styles.barraFijaIcono} ${styles.barraFijaWhatsapp}`} href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label="Escríbenos por WhatsApp">
                    <MessageCircle size={22} aria-hidden />
                    <span>WhatsApp</span>
                </a>
                <a className={`${styles.barraFijaIcono} ${styles.barraFijaCorreo}`} href={CORREO_URL} aria-label={`Escríbenos al correo ${CORREO}`}>
                    <Mail size={22} aria-hidden />
                    <span>Correo</span>
                </a>
            </nav>

            {fotoAbierta !== null && (
                <div className={styles.visor} role="dialog" aria-modal="true" aria-label="Fotos de Lomas del Mar" onClick={() => setFotoAbierta(null)}>
                    <div className={styles.visorCaja} onClick={(e) => e.stopPropagation()}>
                        <button type="button" className={styles.visorCerrar} onClick={() => setFotoAbierta(null)} aria-label="Cerrar">
                            <X size={22} aria-hidden />
                        </button>
                        <div className={styles.visorFoto}>
                            <Image
                                src={FOTOS_HOY[fotoAbierta].src}
                                alt={FOTOS_HOY[fotoAbierta].alt}
                                width={FOTOS_HOY[fotoAbierta].w}
                                height={FOTOS_HOY[fotoAbierta].h}
                                sizes="(max-width: 768px) 100vw, 720px"
                            />
                            <button type="button" className={`${styles.visorFlecha} ${styles.visorAnterior}`} aria-label="Foto anterior" onClick={() => setFotoAbierta((fotoAbierta - 1 + FOTOS_HOY.length) % FOTOS_HOY.length)}>
                                <ChevronLeft size={24} aria-hidden />
                            </button>
                            <button type="button" className={`${styles.visorFlecha} ${styles.visorSiguiente}`} aria-label="Foto siguiente" onClick={() => setFotoAbierta((fotoAbierta + 1) % FOTOS_HOY.length)}>
                                <ChevronRight size={24} aria-hidden />
                            </button>
                        </div>
                        <p className={styles.visorFrase}>
                            {FOTOS_HOY[fotoAbierta].frase} <span>{fotoAbierta + 1} de {FOTOS_HOY.length}</span>
                        </p>
                        <Confianza compacta />
                    </div>
                </div>
            )}

            <AliFloatingCharacter utmPorDefecto={UTM_VERANO} />
        </div>
    )
}

/* Seguridad para quien duda de un proyecto en verde (Nicolás, 10-12-2026):
   Lomas del Mar está en construcción y es nuestro tercer proyecto; el primero,
   Libertad y Alegría, ya está terminado. Corto, sin promesas nuevas. */
function Confianza({ compacta = false }: { compacta?: boolean }) {
    return (
        <aside className={`${styles.confianza} ${compacta ? styles.confianzaCompacta : ''}`}>
            <span className={styles.confianzaIcono} aria-hidden>
                <HardHat size={compacta ? 20 : 24} strokeWidth={1.9} />
            </span>
            <p>
                <strong>Proyecto en construcción, por etapas.</strong> Lomas del Mar es nuestro tercer proyecto en El Tabo: el primero, Libertad
                y Alegría, ya está terminado y entregado.{' '}
                <a href="/proyectos/libertad-y-alegria" target="_blank" rel="noopener noreferrer">
                    Míralo aquí →
                </a>
            </p>
        </aside>
    )
}
