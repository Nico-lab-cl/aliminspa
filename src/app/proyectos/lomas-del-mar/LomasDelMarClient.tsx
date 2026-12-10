'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { SITE } from '@/lib/constants'
import MetaTrackPageView from '@/components/analytics/MetaTrackPageView'
import { getUtmParams, newEventId, trackGoogleAdsLead } from '@/lib/track'
import AliFloatingCharacter from '@/components/layout/AliFloatingCharacter'
import { BTN_NAVIDAD, DestellosNavidad, GuirnaldaLuces, HorizonteNavidad } from '@/components/navidad/Navidad'
import ConsentimientoFormulario, { useConsentimiento } from '@/components/consent/ConsentimientoFormulario'
import type { VarianteLanding } from '@/lib/landing-variante'
import SeccionCalculadora from '@/components/credito/SeccionCalculadora'
import { PLANES_LOMAS_DEL_MAR } from '@/components/credito/planes'

/* Landing de Lomas del Mar — Design System v2.
   Nació como la campaña Mini Pie, que terminó el 9 de agosto de 2026; desde
   entonces comunica la oferta permanente del proyecto, así que ahora vive en
   /proyectos/lomas-del-mar y reemplaza a la página antigua de tema dorado.
   /minipie sigue renderizando este mismo componente porque esa URL circula en
   flyers, bio de Instagram y campañas; su canonical apunta acá.
   La página trae su propio nav y footer y vive fuera del grupo (main), así
   que el chat de Ali se monta acá a mano: en el resto del sitio lo pone el
   layout de (main), que esta página no atraviesa. */

/* UTM con las que se abre el chat cuando la URL no trae ninguna. Son las mismas
   del formulario: el chat y el lead de esta página quedan bajo el mismo origen
   en el CRM, que es la única señal de procedencia que recibe el asesor. */
const UTM_CHAT = {
  utm_source: 'lomasdelmar_landing',
  utm_medium: 'web',
  utm_campaign: 'lomasdelmar_2026',
}
/* Planes de la calculadora de cuotas, uno por tamaño: el pie cambia con los m².
   Son los mismos montos de las tarjetas de "Detalle financiero" de esta página. */
const PLANES_CALCULADORA = PLANES_LOMAS_DEL_MAR
/* Globales que inyecta el layout raíz: el Pixel de Meta y el tracker del CRM. */
type TrackingWindow = {
  fbq?: (
    action: string,
    event: string,
    data: Record<string, string>,
    opts: { eventID: string }
  ) => void
  AliminCRM?: { identify: (contact: Record<string, string>) => Promise<unknown> }
}

// Lugares cercanos: misma foto, textos y alt que antes; al tocar la tarjeta gira
// y muestra qué encontrará el cliente (igual que en la página de inicio).
const LUGARES = [
  { img: '/assets/minipie/pasted-1782761706285-0.webp', alt: 'Playa El Tabo', min: '10 min', cat: 'Playa', titulo: 'El Tabo',
    desc: 'Playa icónica del litoral con arena extensa y aguas del Pacífico',
    info: ['Playa extensa de arena y costanera para caminar', 'Supermercados, comercio y restaurantes', 'Consultorio, bancos y bencineras', 'Centro del pueblo y feria'] },
  { img: '/assets/minipie/pasted-1782761902415-0.webp', alt: 'Quebrada de Córdova', min: '8 min', cat: 'Naturaleza', titulo: 'Quebrada de Córdova',
    desc: 'Paisaje natural único donde el río se une al océano Pacífico',
    info: ['Santuario de la naturaleza con senderos', 'Bosque nativo y un estero que llega al mar', 'Avistamiento de aves', 'Ideal para caminatas y fotografía'] },
  { img: '/assets/minipie/pasted-1782761935471-0.webp', alt: 'Isla Negra — Casa de Pablo Neruda', min: '12 min', cat: 'Cultura · Patrimonio', titulo: 'Isla Negra',
    desc: 'La Casa Museo de Pablo Neruda, Monumento Histórico Nacional',
    info: ['Casa Museo Pablo Neruda, Monumento Histórico Nacional', 'Feria de artesanía', 'Playa de roca para caminar al atardecer', 'Cafés y restaurantes'] },
  { img: '/assets/minipie/pasted-1782761947129-0.webp', alt: 'Algarrobo — San Alfonso del Mar y su gran laguna cristalina', min: '20 min', cat: 'Turismo · Recreación', titulo: 'Algarrobo',
    desc: 'San Alfonso del Mar y su gran laguna cristalina · Playas exclusivas del Litoral',
    info: ['Playas y deportes náuticos', 'San Alfonso del Mar y su gran laguna cristalina', 'Islote Pájaros Niños, con pingüinos de Humboldt', 'Restaurantes y vida de verano'] },
]

// Cintillo bajo la portada: datos de ubicación del proyecto con su icono.
const UBICACION = [
  { titulo: 'El Tabo · Región de Valparaíso', sub: 'Litoral Central, Chile', icono: <><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></> },
  { titulo: '1 hora desde Santiago', sub: 'Autopista del Sol · Ruta 78', icono: <><circle cx="12" cy="12" r="10"></circle><path d="M12 8v4l3 3"></path></> },
  { titulo: '10 min a playa El Tabo', sub: 'Cartagena · El Quisco · Algarrobo', icono: <><path d="M3 17l4-8 4 5 3-3 4 6"></path></> },
  { titulo: '4 años de experiencia', sub: 'Proyectos inmobiliarios en Chile', icono: <><rect x="2" y="7" width="20" height="14" rx="2"></rect><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"></path></> },
  { titulo: 'Sector de alta plusvalía', sub: 'Mayor valorización costera de Chile', icono: <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></> },
]

// Características de las tarjetas de terreno: icono blanco en círculo verde y texto pequeño debajo.
const TERRENO_CARACT: { texto: string; icono: React.ReactNode }[] = [
  { texto: 'Rol propio', icono: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h4" /></> },
  { texto: 'Agua cert.', icono: <path d="M12 3.5c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0c0-3.1 2.5-6.3 6-10.5z" /> },
  { texto: 'Luz eléctrica', icono: <path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z" /> },
  { texto: 'Portón auto.', icono: <><path d="M3 21V8l9-4.5L21 8v13" /><path d="M7 21v-9h10v9M10 12v9M14 12v9" /></> },
]

// Galería bajo los terrenos: cada foto muestra una frase corta al quedar a la vista.
const GALERIA = [
  { img: '/assets/minipie/galeria/lomas-1.webp', alt: 'Vista aérea del bosque y la bahía del Litoral Central', frase: 'Despertar con el mar a pocos minutos.' },
  { img: '/assets/minipie/galeria/lomas-2.webp', alt: 'Bosque de Lomas del Mar con el océano de fondo', frase: 'El horizonte que siempre soñaste, cerca de tu terreno.' },
  { img: '/assets/minipie/galeria/lomas-3.webp', alt: 'Sendero entre eucaliptos en Lomas del Mar', frase: 'Un camino propio hacia una vida más tranquila.' },
  { img: '/assets/minipie/galeria/lomas-4.webp', alt: 'Vista aérea del sector con casas y la carretera', frase: 'Un sector que ya está creciendo.' },
  { img: '/assets/minipie/galeria/lomas-5.webp', alt: 'Carretera junto al bosque con el mar al fondo', frase: 'A un paso de la playa, lejos del ruido.' },
  { img: '/assets/minipie/galeria/lomas-6.webp', alt: 'Terreno con pasto y eucaliptos bajo el cielo azul', frase: 'Aquí puede empezar tu casa en la costa.' },
  { img: '/assets/minipie/galeria/lomas-7.webp', alt: 'Vista aérea de Lomas del Mar junto a la carretera', frase: 'Tu terreno, tu rol propio, tu lugar junto al mar.' },
]

export default function LomasDelMarClient({ variante }: { variante?: VarianteLanding } = {}) {
  // /google/terrenos-en-el-tabo usa esta misma página con otro H1 y otra etiqueta de lead.
  const utmPorDefecto = variante?.utm ?? UTM_CHAT
  const router = useRouter()

  // Form State
  const [form, setForm] = useState({
    nombre: '',
    email: '',
    telefono: '',
    region: '',
    ciudad: '',
    terreno: '',
    como: '',
  })
  
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const consentimiento = useConsentimiento()
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const [showPlan, setShowPlan] = useState(false)
  // Tarjeta de lugar girada (muestra la información). Solo una a la vez.
  // Tarjeta de beneficio abierta (se desliza y muestra la ventaja). Una a la vez.
  const [beneficioAbierto, setBeneficioAbierto] = useState<number | null>(null)
  const girarBeneficio = (i: number) => setBeneficioAbierto((prev) => (prev === i ? null : i))
  const [lugarAbierto, setLugarAbierto] = useState<string | null>(null)
  const girarLugar = (t: string) => setLugarAbierto((prev) => (prev === t ? null : t))

  // La animación del terreno sobre la foto aérea parte cuando la tarjeta se ve en pantalla.
  useEffect(() => {
    const fotos = document.querySelectorAll('.lm-aereo')
    if (!fotos.length) return
    const io = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('lm-aereo-ver'); io.unobserve(e.target) } })
    }, { threshold: 0.35 })
    fotos.forEach((f) => io.observe(f))
    return () => io.disconnect()
  }, [])

  // Galería: la frase de cada foto aparece cuando la foto queda a la vista.
  useEffect(() => {
    const items = document.querySelectorAll('.lm-gal-item')
    if (!items.length) return
    const io = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => e.target.classList.toggle('lm-gal-ver', e.isIntersecting))
    }, { threshold: 0.6 })
    items.forEach((it) => io.observe(it))
    return () => io.disconnect()
  }, [])

  // Handlers
  // Los inputs usan onInput y los selects onChange, así que el tipo tiene que
  // cubrir ambos: FormEvent es el ancestro común de InputEvent y ChangeEvent.
  const handleField = (field: string) => (e: React.FormEvent<HTMLInputElement | HTMLSelectElement>) => {
    // El valor se lee ANTES de setForm: React deja currentTarget en null apenas
    // termina el handler, y el updater puede ejecutarse despues (fase de render).
    // Leerlo adentro reventaba con "Cannot read properties of null" y tumbaba la
    // landing completa mientras el usuario escribia en el formulario.
    const value = e.currentTarget.value
    setForm(prev => ({ ...prev, [field]: value }))
  }

  const playTestimonial = () => {
    const v = document.getElementById('testimonial-video') as HTMLVideoElement
    const o = document.getElementById('video-overlay')
    if (v) {
      v.setAttribute('controls', 'controls')
      v.muted = false
      v.play().catch(() => {})
    }
    if (o) {
      o.style.opacity = '0'
      o.style.pointerEvents = 'none'
    }
  }

  const openPlan = () => setShowPlan(true)
  const closePlan = () => setShowPlan(false)
  const stopProp = (e: React.MouseEvent) => e.stopPropagation()

  const toForm = () => {
    const el = document.getElementById('registro')
    if (el) {
      const bannerH = document.getElementById('promo-banner')?.offsetHeight ?? 0
      const y = el.getBoundingClientRect().top + window.pageYOffset - 64 - bannerH
      window.scrollTo({ top: y, behavior: 'smooth' })
    }
  }

  const selectTerreno = (val: string) => () => {
    setForm(s => ({ ...s, terreno: val }))
    setTimeout(toForm, 120)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('loading')

    try {
      const getCookie = (name: string) => {
        if (typeof document === 'undefined') return undefined
        const value = '; ' + document.cookie
        const parts = value.split('; ' + name + '=')
        if (parts.length === 2) return parts.pop()?.split(';').shift()
        return undefined
      }

      const fbp = getCookie('_fbp')
      const fbc = getCookie('_fbc')

      const utm_data = getUtmParams(utmPorDefecto)

      // Shared between the browser Pixel and the CAPI call below so Meta
      // deduplicates them into a single Lead.
      const eventId = newEventId()

      // Map telefono to celular, concatenate region to ciudad, send campaign data in project.
      // El asesor necesita ver el proyecto real en el CRM, no el nombre de la
      // campaña que originó la página.
      const mappedPayload = {
        nombre: form.nombre,
        email: form.email,
        celular: form.telefono,
        // En /google el formulario es corto: no pregunta región, ciudad ni cómo nos conoció.
        ciudad: variante ? 'No especificada' : form.ciudad + (form.region ? ' (' + form.region + ')' : ''),
        proyecto: 'Lomas del Mar' + (variante?.sufijoLead ?? '') + (form.terreno ? ' - ' + form.terreno : ''),
        como_conocio: variante ? 'Google' : form.como || null,
        ...utm_data,
        fbp,
        fbc,
        eventId,
        ...consentimiento.datos(),
      }

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mappedPayload),
      })

      if (!res.ok) throw new Error('Error al enviar')

      // Conversión de Google Ads (solo con consentimiento de marketing).
      trackGoogleAdsLead(eventId, { email: form.email, telefono: form.telefono })

      // Meta Pixel client-side Lead event. The server-side counterpart is sent
      // by /api/leads with the same eventId, so Meta keeps only one of the two.
      const w = window as unknown as TrackingWindow
        if (w.fbq) {
          w.fbq('track', 'Lead', {
          content_name: 'MINIPIE',
          content_category: 'Real Estate',
          currency: 'CLP',
        }, { eventID: eventId })
      }

      // Identify with CRM
      if (w.AliminCRM) {
        const nameParts = form.nombre.trim().split(/\s+/)
        const firstName = nameParts[0] || ''
        const lastName = nameParts.slice(1).join(' ') || ''
        w.AliminCRM.identify({
          email: form.email,
          firstName,
          lastName,
          phone: form.telefono,
          project: mappedPayload.proyecto,
          source: 'Sitio Web'
        }).catch((err: unknown) => console.error('CRM Identify Error:', err))
      }

      setStatus('success')
      setForm({ nombre: '', email: '', telefono: '', region: '', ciudad: '', terreno: '', como: '' })

      setTimeout(() => {
        router.push('/gracias')
      }, 900)
    } catch (err) {
      console.error(err)
      setStatus('error')
      setTimeout(() => setStatus('idle'), 4000)
    }
  }

  const toggleFaq = (i: number) => () => {
    setOpenFaq(prev => prev === i ? null : i)
  }

  // Computed values for template variables
  const t200 = form.terreno === '200m²'
  const t390 = form.terreno === '390m²'
  const isLoading = status === 'loading'

  const vNombre = form.nombre
  const vEmail = form.email
  const vTelefono = form.telefono
  const vRegion = form.region
  const vCiudad = form.ciudad
  const vTerreno = form.terreno
  const vComo = form.como

  const onNombre = handleField('nombre')
  const onEmail = handleField('email')
  const onTelefono = handleField('telefono')
  const onRegion = handleField('region')
  const onCiudad = handleField('ciudad')
  const onComo = handleField('como')

  const select200 = selectTerreno('200m²')
  const select390 = selectTerreno('390m²')

  const onTerreno200 = () => setForm(s => ({ ...s, terreno: '200m²' }))
  const onTerreno390 = () => setForm(s => ({ ...s, terreno: '390m²' }))
  const clearTerreno = () => setForm(s => ({ ...s, terreno: '' }))

  const card200Border = t200 ? '2px solid #4ba646' : '2px solid #E5E7EB'
  const card390Border = t390 ? '2px solid #76d845' : '2px solid #E5E7EB'
  const card200Shadow = t200 ? '0 8px 48px rgba(75,166,70,.2)' : '0 4px 20px rgba(0,0,0,.07)'
  const card390Shadow = t390 ? '0 8px 48px rgba(118,216,69,.22)' : '0 4px 20px rgba(0,0,0,.07)'
  const btn200Bg = 'linear-gradient(135deg,#325366,#4ba646)'
  const btn390Bg = 'linear-gradient(135deg,#325366,#76d845)'

  const t200SelectedBg = t200 ? 'rgba(118,216,69,.18)' : '#f5f9f0'
  const t200SelectedBorder = t200 ? '2px solid #4ba646' : '1.5px solid rgba(118,216,69,.55)'
  const t200SelectedColor = t200 ? '#2d7a3a' : '#1f2933'
  const t390SelectedBg = t390 ? 'rgba(118,216,69,.18)' : '#f5f9f0'
  const t390SelectedBorder = t390 ? '2px solid #4ba646' : '1.5px solid rgba(118,216,69,.55)'
  const t390SelectedColor = t390 ? '#2d7a3a' : '#1f2933'

  const terrenoSelected = form.terreno !== ''
  const formVisible = status !== 'success'
  const successVisible = status === 'success'
  const statusError = status === 'error'
  const submitText = isLoading ? 'Enviando...' : 'QUIERO QUE ME CONTACTEN →'
  const submitDisabled = isLoading
  const planVisible = showPlan
  const onSubmit = handleSubmit

  const toggleFaq0 = toggleFaq(0)
  const toggleFaq1 = toggleFaq(1)
  const toggleFaq2 = toggleFaq(2)
  const toggleFaq3 = toggleFaq(3)
  const toggleFaq4 = toggleFaq(4)

  const faq0h = openFaq === 0 ? '320px' : '0px'
  const faq1h = openFaq === 1 ? '320px' : '0px'
  const faq2h = openFaq === 2 ? '320px' : '0px'
  const faq3h = openFaq === 3 ? '320px' : '0px'
  const faq4h = openFaq === 4 ? '320px' : '0px'

  const faq0icon = openFaq === 0 ? '−' : '+'
  const faq1icon = openFaq === 1 ? '−' : '+'
  const faq2icon = openFaq === 2 ? '−' : '+'
  const faq3icon = openFaq === 3 ? '−' : '+'
  const faq4icon = openFaq === 4 ? '−' : '+'

  const faq0bg = openFaq === 0 ? '#f0f7e4' : '#fff'
  const faq1bg = openFaq === 1 ? '#f0f7e4' : '#fff'
  const faq2bg = openFaq === 2 ? '#f0f7e4' : '#fff'
  const faq3bg = openFaq === 3 ? '#f0f7e4' : '#fff'
  const faq4bg = openFaq === 4 ? '#f0f7e4' : '#fff'

  // Sticky scrolltelling logic and element registration
  useEffect(() => {
    // ── Setup Videos with local /assets/minipie/ prefix ──
    const setupVideo = (id: string, src: string, autoplay: boolean) => {
      const v = document.getElementById(id) as HTMLVideoElement
      if (!v) return
      v.src = src
      v.muted = true
      v.loop = true
      v.playsInline = true
      v.setAttribute('playsinline', '')
      v.load()
      if (autoplay) {
        const play = () => v.play().catch(() => {})
        v.addEventListener('canplaythrough', play, { once: true })
        setTimeout(play, 400)
      }
    }
    
    // El hero elige la pieza segun el dispositivo: horizontal en escritorio,
    // vertical en movil, y baja una sola. El poster es el primer frame exacto
    // del video, asi la portada pinta al instante en vez de quedar en negro
    // mientras el video carga.
    // Mismo video de portada que la página de inicio (horizontal en PC,
    // vertical en celular y tablet). El poster es su primer cuadro.
    const heroEnMovil = window.matchMedia('(max-width:1024px)').matches
    const heroEl = document.getElementById('hero-video') as HTMLVideoElement | null
    if (heroEl) {
      heroEl.poster = heroEnMovil
        ? '/assets/homepage-v2/hero-movil-poster.webp'
        : '/assets/homepage-v2/hero-pc-poster.webp'
    }
    // El video se pide cuando la página terminó de cargar, para no competir
    // con el formulario. Mientras tanto se ve el poster.
    const cargarHero = () => setupVideo(
      'hero-video',
      heroEnMovil ? '/assets/homepage-v2/hero-movil.mp4' : '/assets/homepage-v2/hero-pc.mp4',
      true
    )
    if (document.readyState === 'complete') cargarHero()
    else window.addEventListener('load', cargarHero, { once: true })
    // Los demás videos esperaban junto al hero y en celular competían con él y con
    // el formulario (LCP 3,1 s e INP 860 ms en Clarity): ahora se piden recién
    // cuando la persona baja (los de ubicación) o se acerca a cada video.
    const cuandoCerca = (id: string, fn: () => void) => {
      const el = document.getElementById(id)
      if (!el || typeof IntersectionObserver === 'undefined') { fn(); return }
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn() }
      }, { rootMargin: '600px 0px' })
      io.observe(el)
    }
    // Celular: en vez de los dos videos de dron va el video de Lomas del Mar de la página de inicio.
    if (window.matchMedia('(max-width:768px)').matches) {
      cuandoCerca('lomas-video-movil', () => setupVideo('lomas-video-movil', '/assets/homepage-v2/video-lomas-del-mar.mp4', true))
    }


    // ── Persistent nav: enters when exiting sticky hero ──
    const persistentNav = document.getElementById('persistent-nav')
    const stickyWrap    = document.getElementById('sticky-wrap')
    const onNavScroll = () => {
      if (!persistentNav || !stickyWrap) return
      const threshold = stickyWrap.offsetHeight
      if (window.pageYOffset > threshold) {
        persistentNav.style.transform = 'translateY(0)'
      } else {
        persistentNav.style.transform = 'translateY(-100%)'
      }
    }
    window.addEventListener('scroll', onNavScroll, { passive: true })
    onNavScroll()

    // ── Drone videos: autoplay + mute toggle ──
    const droneIds = ['drone-1', 'drone-2']
    droneIds.forEach((id, i) => {
      const v = document.getElementById(id) as HTMLVideoElement
      if (!v) return
      v.muted = true
      v.loop = true
      v.playsInline = true
      v.setAttribute('playsinline', '')
      cuandoCerca(id, () => { v.load(); v.play().catch(() => {}) })

      const btn = document.getElementById(`mute-${i+1}`)
      if (!btn) return

      const mutedIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M23 9l-6 6M17 9l6 6"/></svg>`
      const unmutedIcon = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`

      const clickHandler = (e: MouseEvent) => {
        e.stopPropagation()
        v.muted = !v.muted
        btn.innerHTML = v.muted ? mutedIcon : unmutedIcon
        btn.style.background = v.muted ? 'rgba(0,0,0,.5)' : 'rgba(118,216,69,.35)'
      }

      btn.addEventListener('click', clickHandler)
      // La tarjeta entera decía "toca para activar el sonido" pero solo el botón
      // respondía: el resto eran clics muertos en Clarity.
      const card = document.getElementById(`vcard-${i+1}`)
      card?.addEventListener('click', clickHandler)

      return () => {
        btn.removeEventListener('click', clickHandler)
        card?.removeEventListener('click', clickHandler)
      }
    })

    // ── Scroll Reveal ──
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target as HTMLElement
          el.style.opacity = '1'
          el.style.transform = 'translateY(0)'
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0, rootMargin: '0px' })

    document.querySelectorAll('[data-animate]').forEach(el => {
      const htmlEl = el as HTMLElement
      htmlEl.style.opacity = '0'
      htmlEl.style.transform = 'translateY(28px)'
      htmlEl.style.transition = 'opacity 0.65s cubic-bezier(.16,1,.3,1), transform 0.65s cubic-bezier(.16,1,.3,1)'
      observer.observe(el)
    })

    document.querySelectorAll('[data-animate-stagger]').forEach(container => {
      Array.from(container.children).forEach((child, i) => {
        const htmlChild = child as HTMLElement
        htmlChild.style.opacity = '0'
        htmlChild.style.transform = 'translateY(28px)'
        htmlChild.style.transition = `opacity 0.65s ${i * 0.13}s cubic-bezier(.16,1,.3,1), transform 0.65s ${i * 0.13}s cubic-bezier(.16,1,.3,1)`
        observer.observe(child)
      })
    })

    return () => {
      window.removeEventListener('scroll', onNavScroll)
    }
  }, [])

  return (
    <div id="minipie-landing">
      <MetaTrackPageView eventName="ViewContent" customData={{ content_name: 'MINIPIE - Lomas del Mar', content_category: 'Real Estate' }} />
      {/* Scope Styles */}
      <style dangerouslySetInnerHTML={{ __html: `
    #minipie-landing *{box-sizing:border-box}
    :where(#minipie-landing) *{margin:0;padding:0}
    #minipie-landing-html-not-used{scroll-behavior:smooth;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
    #minipie-landing{font-family:'Roboto',sans-serif;background:#fff;color:#2C3E50;overflow-x:clip;--mp-banner-h:56px}
    #minipie-landing a{color:inherit;text-decoration:none}
    #minipie-landing img{max-width:100%;display:block}
    #minipie-landing input,#minipie-landing select{font-family:'Roboto',sans-serif;font-size:1rem;transition:border-color .2s,box-shadow .2s}
    #minipie-landing input:focus,#minipie-landing select:focus{border-color:#4ba646!important;box-shadow:0 0 0 3px rgba(75,166,70,.15)!important;outline:none!important}
    #minipie-landing button:hover{opacity:.93}
    #minipie-landing ::-webkit-scrollbar{width:5px}
    #minipie-landing ::-webkit-scrollbar-thumb{background:#76d845;border-radius:3px}
    #minipie-landing ::selection{background:rgba(118,216,69,.25)}

    @keyframes fadeInUp{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:translateY(0)}}
    @keyframes fadeIn{from{opacity:0}to{opacity:1}}
    @keyframes bounceY{0%,100%{transform:translateY(0) translateX(-50%)}50%{transform:translateY(9px) translateX(-50%)}}
    @keyframes pulseGreen{0%,100%{box-shadow:0 4px 24px rgba(118,216,69,.45)}50%{box-shadow:0 6px 36px rgba(118,216,69,.75)}}
    @keyframes shimmerGold{0%{background-position:-300% center}100%{background-position:300% center}}
    @keyframes scaleIn{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:scale(1)}}
    @keyframes spinSlow{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
    @keyframes marqueeScroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}
    #client-marquee:hover .marquee-track{animation-play-state:paused}
    .gr-card{transition:transform .3s cubic-bezier(.16,1,.3,1),box-shadow .3s ease}
    .gr-card:hover{transform:translateY(-5px);box-shadow:0 16px 40px rgba(50,83,102,.16)}
    .client-shot{transition:transform .4s cubic-bezier(.16,1,.3,1)}
    .client-shot:hover{transform:scale(1.03)}

    /* ── Marco verde global en todas las cards ── */
    /* Terreno cards */
    .terrenos-grid>div{border:2px solid rgba(118,216,69,.45)!important;box-shadow:0 0 0 1px rgba(118,216,69,.12),0 8px 32px rgba(0,0,0,.35)!important}
    .terrenos-grid>div:hover{border-color:rgba(118,216,69,.8)!important;box-shadow:0 0 0 1px rgba(118,216,69,.3),0 16px 48px rgba(118,216,69,.18)!important}
    /* Google review cards */
    .gr-card{border:1.5px solid rgba(118,216,69,.35)!important}
    .gr-card:hover{border-color:rgba(118,216,69,.7)!important}
    /* Advisor cards */
    .advisors-grid>div{border:2px solid rgba(118,216,69,.35)!important}
    .advisors-grid>div:hover{border-color:rgba(118,216,69,.75)!important;box-shadow:0 20px 48px rgba(118,216,69,.15)!important}
    /* Testimonial featured card + Sebastian */
    #testimonios .gr-card,.testimonials-grid>div{border:1.5px solid rgba(118,216,69,.35)!important}
    /* Lugares cercanos cards */
    section[data-comment-anchor="5dbf49b5ec-section"] .terrenos-grid>div,
    section[data-comment-anchor="5dbf49b5ec-section"]>div>div>div[style*="border-radius:20px"]{border:2px solid rgba(118,216,69,.4)!important}
    /* FAQ items */
    section #faq-section>div>div,section .faq-item{border:1.5px solid rgba(118,216,69,.25)!important}
    /* Form card */
    #registro .form-2col>div:first-child>div{border:2px solid rgba(118,216,69,.3)!important}

    /* ══ RESPONSIVE SYSTEM ══ */

    /* ── Banner promo + contador ── */
    @keyframes promoDot{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.75)}}
    #promo-banner{position:fixed;top:0;left:0;right:0;z-index:300;height:var(--mp-banner-h);background:linear-gradient(90deg,#a3161c,#cf2a2e 50%,#a3161c);border-bottom:1px solid rgba(255,255,255,.22);box-shadow:0 4px 22px rgba(0,0,0,.42)}
    .promo-inner{max-width:1220px;margin:0 auto;height:100%;padding:0 20px;display:flex;align-items:center;justify-content:center;gap:20px}
    .promo-copy{display:flex;align-items:center;gap:9px;min-width:0}
    .promo-dot{width:8px;height:8px;border-radius:50%;background:#ffd766;flex-shrink:0;animation:promoDot 1.2s ease-in-out infinite}
    .promo-title{font:800 13px 'Montserrat',sans-serif;color:#fff;text-transform:uppercase;letter-spacing:.06em;white-space:nowrap}
    .promo-sub{font:400 12px 'Roboto',sans-serif;color:rgba(255,255,255,.82);white-space:nowrap}
    .promo-cta{text-decoration:none;background:#ffd766;color:#a3161c;border:none;padding:9px 18px;border-radius:100px;font:700 12px 'Montserrat',sans-serif;cursor:pointer;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.25);flex-shrink:0}
    /* Los anclas (#terrenos, #registro…) no deben quedar bajo el banner fijo */
    #minipie-landing section[id]{scroll-margin-top:calc(var(--mp-banner-h) + 8px)}

    /* Nav classes */
    .nav-inner{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:1280px;margin:0 auto;padding:0 24px;height:64px;width:100%}
    .nav-badge{white-space:nowrap}
    .nav-cta{white-space:nowrap}

    /* Hero */
    .hero-panel-inner{max-width:1160px;margin:0 auto;padding:106px 24px 80px;width:100%}
    .hero-ctas{display:flex;flex-wrap:wrap;gap:14px;margin-bottom:52px}
    .hero-trust{display:flex;flex-wrap:wrap;gap:20px;padding-top:24px;border-top:1px solid rgba(255,255,255,.07)}

    /* Location panel */
    .loc-grid{display:grid;grid-template-columns:1fr 1fr;height:100%}
    .loc-left{padding:100px 48px 60px;display:flex;flex-direction:column;justify-content:center}
    .loc-right{position:relative;overflow:hidden}
    .loc-right video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .loc-right .loc-overlay{position:absolute;inset:0;background:linear-gradient(to right,rgba(10,18,28,.6) 0%,transparent 60%)}

    /* Benefits bar */
    .benefits-bar{display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1px solid #E8F0EA}
    .benefit-item{padding:28px;display:flex;align-items:flex-start;gap:16px;border-right:1px solid rgba(255,255,255,.1);transition:background .3s,transform .3s}
    .benefit-item:last-child{border-right:none}

    /* Terrenos */
    .terrenos-section{padding:72px 20px}
    .terrenos-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}
    .terreno-media{height:220px}

    /* Form grid */
    .form-2col{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr));gap:32px;align-items:start}
    .form-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin-bottom:16px}
    .terreno-btns{display:grid;grid-template-columns:1fr 1fr;gap:12px}

    /* Advisors */
    .advisors-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px}

    /* Testimonials */
    .testimonials-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}

    /* Drone videos */
    .drone-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}

    /* Footer */
    .footer-inner{max-width:1160px;margin:0 auto}
    .footer-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:28px;padding-bottom:32px;border-bottom:1px solid rgba(255,255,255,.2)}
    .footer-bottom{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding-top:20px}

    /* ── TABLET ≤ 1024px ── */
    @media(max-width:1024px){
      .promo-sub{display:none}
      .loc-grid{grid-template-columns:1fr}
      .loc-left{padding:72px 32px 40px}
      .loc-right{height:320px}
      .benefits-bar{grid-template-columns:repeat(2,1fr)}
      .benefit-item:nth-child(2){border-right:none}
      .benefit-item:nth-child(3){border-right:1px solid #E8F0EA;border-top:1px solid #E8F0EA}
      .benefit-item:nth-child(4){border-right:none;border-top:1px solid #E8F0EA}
      .drone-grid{grid-template-columns:1fr}
      .form-2col{grid-template-columns:1fr}
    }

    /* ── MOBILE ≤ 768px ── */
    @media(max-width:768px){
      /* Banner promo */
      #minipie-landing{--mp-banner-h:52px}
      .promo-inner{padding:0 12px;gap:10px;justify-content:space-between}
      .promo-title{font-size:11px;letter-spacing:.04em;white-space:normal;line-height:1.25}
      .promo-sub{display:none}
      .promo-cta{padding:8px 14px;font-size:11px}

      /* Nav */
      .nav-inner{padding:0 16px;height:56px}
      .nav-badge{display:none}
      .nav-cta{padding:8px 14px!important;font-size:12px!important}
      #main-nav #minipie-landing img{width:auto!important;height:34px!important}
      #main-nav .nav-name{font-size:15px!important}

      /* Hero */
      .hero-panel-inner{padding:72px 20px 24px}
      #panel-hero h1{font-size:clamp(2rem,11vw,2.8rem)!important;margin-bottom:10px!important}
      #panel-hero p{font-size:0.95rem!important;margin-bottom:20px!important;max-width:100%!important}
      #panel-hero .price-cards-row{gap:8px!important;margin-bottom:24px!important}
      #panel-hero .price-cards-row>div{padding:8px 12px!important}
      .hero-ctas{flex-direction:column;gap:8px;margin-bottom:16px!important}
      .hero-ctas>button,.hero-ctas>a{width:100%!important;justify-content:center!important;text-align:center!important;padding:13px 20px!important}
      .hero-trust{gap:10px;padding-top:14px!important;flex-wrap:wrap}
      .hero-trust>div{font-size:12px}
      #panel-ubicacion>div{grid-template-columns:1fr!important}
      /* Ocultar badge promo en mobile */
      .hero-promo-badge{display:none!important}
      /* Navbar persistente mobile */
      #persistent-nav>div{padding:0 12px!important;height:52px!important;gap:8px!important}
      #persistent-nav img{width:auto!important;height:32px!important}
      #persistent-nav .nav-name-text{font-size:15px!important}
      #persistent-nav .nav-badge{display:none!important}
      #persistent-nav button{padding:7px 12px!important;font-size:11px!important}
      /* Navbar hero mobile */
      #main-nav>div{padding:0 12px!important;height:52px!important}
      #main-nav img{width:auto!important;height:32px!important}
      #main-nav .nav-name-text{font-size:15px!important}

      /* Loc */
      .loc-left{padding:56px 16px 32px}
      .loc-right{height:220px}

      /* Benefits */
      .benefits-bar{grid-template-columns:1fr 1fr}
      .benefit-item{padding:16px 12px;gap:10px}
      .benefit-item:nth-child(2){border-right:none}
      .benefit-item:nth-child(3){border-top:1px solid #E8F0EA;border-right:1px solid #E8F0EA}
      .benefit-item:nth-child(4){border-top:1px solid #E8F0EA;border-right:none}

      /* Terrenos */
      .terrenos-section{padding:48px 16px!important}
      .terrenos-grid{grid-template-columns:1fr}
      .terreno-media{height:200px}

      /* Form */
      .form-2col{grid-template-columns:1fr;gap:24px}
      .form-fields{grid-template-columns:1fr;gap:12px}
      .terreno-btns{grid-template-columns:1fr 1fr;gap:8px}

      /* Advisors */
      .advisors-grid{grid-template-columns:1fr}
      /* Testimonials */
      .testimonials-grid{grid-template-columns:1fr}
      /* Testimonio featured: video + quote → una columna en mobile */
      .testimonio-featured{grid-template-columns:1fr!important}
      .testimonio-featured>div:first-child{min-height:280px!important}

      /* Generic section padding override */
      .section-pad{padding-left:16px!important;padding-right:16px!important;padding-top:48px!important;padding-bottom:48px!important}
      .section-pad-sm{padding-left:16px!important;padding-right:16px!important;padding-top:40px!important;padding-bottom:40px!important}

      /* Footer */
      .footer-top{flex-direction:column;gap:20px}
      .footer-bottom{flex-direction:column;align-items:flex-start;gap:8px}
      .footer-inner{padding:32px 16px 24px}

      /* Solo lo esencial: los párrafos de apoyo siguen en el HTML para Google
         pero no se muestran, y de las reseñas quedan dos. */
      .m-ocultar{display:none!important}
      .testimonials-grid>div:nth-child(n+3){display:none}

    }

    /* ── SMALL MOBILE ≤ 390px ── */
    @media(max-width:390px){
      .promo-title{font-size:10px}
      .promo-cta{padding:7px 12px;font-size:10px}
      .nav-cta span{display:none}
      .terreno-btns{grid-template-columns:1fr}
      .benefit-item .benefit-icon{width:36px!important;height:36px!important;min-width:36px}
      .hero-ctas>button,.hero-ctas>#minipie-landing a{font-size:13px!important;padding:13px 16px!important}
    }

    /* ── LARGE ≥ 1440px ── */
    @media(min-width:1440px){
      .hero-panel-inner{padding:120px 40px 100px}
      .loc-left{padding:120px 64px 80px}
      .terrenos-section{padding:88px 40px}
    }

    /* ── 4K ≥ 2560px ── */
    @media(min-width:2560px){
      .nav-inner{height:80px}
      #main-nav #minipie-landing img{width:auto!important;height:60px!important}
      .hero-panel-inner{padding:160px 60px 120px}
    }

    /* ── Portada como la del inicio ── */
    .lm-hero{position:relative;min-height:100dvh;display:flex;align-items:center;background:#0e1a24;overflow:hidden;padding:calc(var(--mp-banner-h) + 96px) 24px 64px;color:#fff}
    .lm-hero-bg{position:absolute;inset:0;z-index:0}
    .lm-hero-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 40%;pointer-events:none}
    .lm-hero-overlay{position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,21,32,.55) 0%,rgba(10,21,32,.15) 55%,transparent 100%),linear-gradient(180deg,rgba(10,21,32,.45) 0%,rgba(10,21,32,.3) 40%,rgba(10,21,32,.65) 88%,rgba(14,26,36,.97) 100%)}
    .lm-hero-grid{position:relative;z-index:1;width:100%;max-width:1200px;margin:0 auto}
    #minipie-landing .lm-hero-content{padding:0;max-width:600px;margin:0}
    .lm-hero-content h1{font-size:clamp(2.6rem,5.2vw,4.6rem)!important}
    .lm-hero-content .hero-ctas{margin-bottom:28px}
    @media (prefers-reduced-motion: reduce){.lm-hero-video{display:none}}



    @media(max-width:1024px){
      .lm-hero{padding:calc(var(--mp-banner-h) + 84px) 20px 48px}
      #minipie-landing .lm-hero-content{max-width:none}
    }
    @media(max-width:768px){
      .lm-hero{padding:calc(var(--mp-banner-h) + 72px) 16px 40px}
      .lm-hero-content h1{font-size:clamp(2.4rem,11vw,3.4rem)!important}
      /* Celular: título arriba y centrado, tarjetas centradas y botones abajo */
      .lm-hero{align-items:stretch;padding-top:calc(var(--mp-banner-h) + 64px)!important;padding-bottom:100px!important}
      /* (abajo queda espacio para que Ali no tape los iconos) */
      .lm-hero-grid{display:flex;flex-direction:column}
      #minipie-landing .lm-hero-content{flex:1;display:flex;flex-direction:column;text-align:center}
      .lm-hero-content .hero-promo-badge{align-self:center}
      #minipie-landing .lm-hero-content .price-cards-row{justify-content:center}
      #minipie-landing .lm-hero-content .hero-ctas{margin-top:auto;margin-bottom:18px!important}
      #minipie-landing .hero-trust{display:grid!important;grid-template-columns:repeat(3,1fr);gap:8px!important;padding-top:16px!important}
      #minipie-landing .hero-trust>div{flex-direction:column!important;gap:6px!important;text-align:center;font-size:11px!important;line-height:1.25}
      .lm-trust-icon{width:34px;height:34px}
      .lm-trust-icon svg{width:16px;height:16px}
    }
  
    /* Iconos de la portada: círculo verde con icono blanco, como en el inicio */
    .lm-trust-icon{width:30px;height:30px;border-radius:50%;background:#4ba646;color:#fff;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 4px 12px rgba(75,166,70,.35);transition:transform .3s}
    .lm-trust-icon svg{width:15px;height:15px}
    #minipie-landing .hero-trust>div{color:rgba(255,255,255,.85)!important;font-weight:500!important}
    @media (hover:hover){.hero-trust>div:hover .lm-trust-icon{animation:lmBrinca .6s ease}}
    @keyframes lmBrinca{0%,100%{transform:translateY(0)}30%{transform:translateY(-7px)}50%{transform:translateY(0)}70%{transform:translateY(-3px)}}

    /* Beneficios con el estilo de "Estándar de urbanización" del inicio */
    #minipie-landing .lm-benefits{background:#f4f6fc!important;padding:72px 24px!important}
    #minipie-landing .lm-benefits .benefits-bar{gap:20px;border:none}
    #minipie-landing .lm-benefits .benefit-item{display:block;position:relative;overflow:hidden;cursor:pointer;background:#fff;border:2px solid rgba(118,216,69,.25);border-radius:18px;padding:0;box-shadow:0 8px 24px rgba(50,83,102,.07);outline:none}
    #minipie-landing .lm-benefits .benefit-item:hover{border-color:rgba(118,216,69,.6)}
    #minipie-landing .lm-benefits .lm-ben-cara>div:first-of-type{background:#4ba646!important;border-radius:14px!important;box-shadow:0 6px 16px rgba(75,166,70,.25)!important}
    #minipie-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(1){color:#1c2831!important}
    #minipie-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(2){color:#4ba646!important}
    #minipie-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(3){color:#64748b!important}
    @media(max-width:768px){
      #minipie-landing .lm-benefits{padding:48px 16px!important}
      #minipie-landing .lm-benefits .benefits-bar{gap:12px}
    }
  
    /* Lugares cercanos: tarjetas que giran, como en el inicio */
    .lm-lugares-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}
    .lm-lugar{position:relative;aspect-ratio:3/4;perspective:1400px;cursor:pointer;outline:none;border-radius:20px}
    .lm-lugar:focus-visible .lm-lugar-cara{box-shadow:0 0 0 3px rgba(75,166,70,.6)}
    .lm-lugar-flip{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .7s cubic-bezier(.2,.7,.2,1)}
    .lm-girada{transform:rotateY(180deg)}
    .lm-lugar-cara{position:absolute;inset:0;border-radius:20px;overflow:hidden;border:2px solid rgba(118,216,69,.4);-webkit-backface-visibility:hidden;backface-visibility:hidden;background:#1c2831}
    .lm-lugar-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .lm-lugar-grad{position:absolute;inset:0;background:linear-gradient(to top,rgba(10,18,28,.92) 0%,rgba(10,18,28,.3) 45%,transparent 100%)}
    .lm-lugar-badge{position:absolute;top:14px;left:14px;background:rgba(118,216,69,.9);border-radius:100px;padding:5px 12px;font:700 11px 'Montserrat',sans-serif;color:#fff;white-space:nowrap}
    .lm-lugar-mas{position:absolute;top:14px;right:14px;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.45);backdrop-filter:blur(6px);color:#fff;transition:background .25s,transform .25s}
    .lm-lugar-mas svg{width:16px;height:16px}
    @media (hover:hover){.lm-lugar:hover .lm-lugar-mas{background:#4ba646;transform:rotate(90deg)}}
    .lm-lugar-texto{position:absolute;bottom:0;left:0;right:0;padding:24px 20px}
    .lm-lugar-cat{font:700 10px 'Montserrat',sans-serif;color:rgba(255,255,255,.55);text-transform:uppercase;letter-spacing:.1em;margin-bottom:5px}
    .lm-lugar-titulo{font:800 22px/1.1 'Montserrat',sans-serif;color:#fff;margin-bottom:6px}
    .lm-lugar-desc{font:400 13px/1.5 'Roboto',sans-serif;color:rgba(255,255,255,.6)}
    .lm-lugar-reverso{transform:rotateY(180deg);display:flex;flex-direction:column;padding:22px 20px 18px}
    .lm-rev-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:16px}
    .lm-rev-top .lm-lugar-cat{margin:0;text-align:right}
    .lm-rev-badge{position:static}
    .lm-rev-titulo{font:800 22px/1.15 'Montserrat',sans-serif;letter-spacing:-.02em;color:#fff;margin-bottom:14px}
    #minipie-landing .lm-rev-lista{list-style:none;display:flex;flex-direction:column;gap:10px}
    .lm-rev-lista li{position:relative;padding-left:22px;font:400 14px/1.42 'Roboto',sans-serif;color:rgba(255,255,255,.72)}
    .lm-rev-lista li::before{content:'';position:absolute;left:0;top:.42em;width:10px;height:10px;border-radius:50%;background:linear-gradient(135deg,#76d845,#4ba646)}
    .lm-rev-hint{margin-top:auto;padding-top:12px;font:600 11px 'Montserrat',sans-serif;color:rgba(255,255,255,.45);text-transform:uppercase;letter-spacing:.1em}
    @media (prefers-reduced-motion: reduce){.lm-lugar-flip{transition:none}}
  
    /* Testimonios como en el inicio: fondo sólido y, en celular, cintillo de
       reseñas bajo el video que corre de izquierda a derecha. */
    #minipie-landing .lm-testimonios{background:#eef0ef!important}
    #minipie-landing .lm-testimonios>div[style*="radial-gradient"]{display:none}
    .lm-dup,.lm-solo-movil{display:none!important}
    #minipie-landing .lm-reviews-track{display:contents}
    @media(max-width:640px){
      #minipie-landing .testimonio-featured>div:nth-child(2){display:none!important}
      #minipie-landing .testimonials-grid{display:block!important;margin:0 -20px!important;overflow:hidden;padding:4px 0 8px;-webkit-mask-image:linear-gradient(to right,transparent,#000 5%,#000 95%,transparent);mask-image:linear-gradient(to right,transparent,#000 5%,#000 95%,transparent)}
      #minipie-landing .lm-reviews-track{display:flex;gap:14px;width:max-content;padding:0 7px;animation:lmReviews 34s linear infinite}
      #minipie-landing .lm-reviews-track:active{animation-play-state:paused}
      #minipie-landing .lm-reviews-track>.gr-card{width:260px;flex-shrink:0}
      .lm-dup,.lm-solo-movil{display:block!important}
    }
    @keyframes lmReviews{from{transform:translateX(-50%)}to{transform:translateX(0)}}
    @media(max-width:640px) and (prefers-reduced-motion: reduce){
      #minipie-landing .testimonials-grid{overflow-x:auto}
      #minipie-landing .lm-reviews-track{animation:none}
      .lm-dup{display:none!important}
    }
  
    /* Fondos de color sólido, como en el inicio: se ocultan las fotos de fondo,
       sus velos y los círculos decorativos de cada sección. */
    #minipie-landing section>div[style*="url("],
    #minipie-landing section>div[style*="radial-gradient"],
    #minipie-landing section>div[style*="linear-gradient(160deg"]{display:none!important}
    #minipie-landing #el-proyecto{background:#25333e!important}
  
    /* Cintillo de ubicación: fondo del cintillo del inicio e iconos destacados */
    .lm-cintillo{background:#365662;color:#fff;overflow:hidden;padding:20px 0}
    .lm-cintillo-pista{display:flex;width:max-content;animation:lmCintillo 45s linear infinite}
    .lm-cintillo:hover .lm-cintillo-pista{animation-play-state:paused}
    .lm-cintillo-grupo{display:flex;align-items:center;flex-shrink:0}
    .lm-cintillo-item{display:flex;align-items:center;gap:14px;padding-right:56px;white-space:nowrap}
    .lm-cintillo-icono{width:46px;height:46px;flex-shrink:0;border-radius:12px;display:flex;align-items:center;justify-content:center;background:rgba(118,216,69,.12);border:1px solid rgba(118,216,69,.4);box-shadow:0 0 18px rgba(118,216,69,.18)}
    .lm-cintillo-icono svg{width:20px;height:20px}
    .lm-cintillo-titulo{display:block;font:600 17px/1.25 'Montserrat',sans-serif;color:#fff}
    .lm-cintillo-sub{display:block;font:400 13px/1.3 'Roboto',sans-serif;color:rgba(255,255,255,.55)}
    @keyframes lmCintillo{from{transform:translateX(0)}to{transform:translateX(-50%)}}
    @media(max-width:640px){
      .lm-cintillo{padding:14px 0}
      .lm-cintillo-pista{animation-duration:38s}
      .lm-cintillo-item{gap:10px;padding-right:36px}
      .lm-cintillo-icono{width:38px;height:38px;border-radius:10px}
      .lm-cintillo-icono svg{width:17px;height:17px}
      .lm-cintillo-titulo{font-size:14px}
      .lm-cintillo-sub{font-size:11.5px}
    }
    @media (prefers-reduced-motion: reduce){.lm-cintillo-pista{animation:none}.lm-cintillo{overflow-x:auto}}
  
    /* Beneficios: al tocar, el contenido se desliza a la izquierda y aparece la ventaja */
    .lm-ben-pista{display:flex;width:200%;height:100%;transition:transform .55s cubic-bezier(.2,.7,.2,1)}
    .lm-ben-abierta .lm-ben-pista{transform:translateX(-50%)}
    .lm-ben-cara,.lm-ben-reverso{width:50%;flex-shrink:0;position:relative;padding:30px 24px}
    .lm-ben-cara{display:flex;flex-direction:column;gap:16px}
    .lm-ben-reverso{display:flex;flex-direction:column;justify-content:center;gap:14px;background:linear-gradient(135deg,#4ba646,#3d8f39);color:#fff}
    #minipie-landing .lm-ben-texto{font:500 15px/1.55 'Roboto',sans-serif;color:#fff}
    .lm-ben-volver{font:700 11px 'Montserrat',sans-serif;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.75)}
    .lm-ben-flecha{position:absolute;top:18px;right:18px;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(118,216,69,.14);color:#4ba646;font:700 15px 'Montserrat',sans-serif;transition:transform .25s,background .25s,color .25s}
    @media (hover:hover){.lm-ben:hover .lm-ben-flecha{background:#4ba646;color:#fff;transform:translateX(3px)}}
    .lm-ben:focus-visible{box-shadow:0 0 0 3px rgba(75,166,70,.5)!important}
    @media (prefers-reduced-motion: reduce){.lm-ben-pista{transition:none}}
    /* Celular: tarjetas más chicas para que la sección sea más corta */
    @media(max-width:768px){
      .lm-ben-cara,.lm-ben-reverso{padding:14px 12px}
      .lm-ben-cara{gap:8px}
      #minipie-landing .lm-benefits .lm-ben-cara>div:first-of-type{width:38px!important;height:38px!important;min-width:38px;border-radius:11px!important}
      .lm-benefits .lm-ben-cara>div:first-of-type svg{width:18px;height:18px}
      #minipie-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(1){font-size:15px!important;line-height:1.15!important}
      #minipie-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(2){font-size:9.5px!important;margin-bottom:3px!important}
      #minipie-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(3){font-size:11px!important;line-height:1.4!important}
      #minipie-landing .lm-ben-texto{font-size:12px;line-height:1.45}
      .lm-ben-volver{font-size:9.5px}
      .lm-ben-flecha{top:10px;right:10px;width:24px;height:24px;font-size:12px}
      .lm-ben-reverso{gap:8px}
    }

    /* Terreno 200 m² sobre foto aérea: el contorno se dibuja y se rellena, y se repite cada 5 s */
    #minipie-landing #terrenos{background:#25333e!important}
    .lm-aereo{position:absolute;inset:0;overflow:hidden}
    .lm-aereo-svg{width:100%;height:100%;display:block}
    .lm-aereo-zoom{transform-box:view-box;transform-origin:557px 635px;animation:lmAereoZoom 16s ease-in-out infinite alternate}
    .lm-lote-relleno{fill:rgba(118,216,69,.3);opacity:0}
    .lm-lote-borde{fill:none;stroke:#76d845;stroke-width:4;stroke-linejoin:round;stroke-dasharray:100;stroke-dashoffset:100;filter:drop-shadow(0 0 6px rgba(118,216,69,.9))}
    .lm-lote-punto{fill:#76d845;stroke:#fff;stroke-width:2.5;opacity:0;transition:opacity .4s ease 1.3s}
    .lm-lote-medida{opacity:0;transition:opacity .6s ease 1.6s}
    .lm-lote-medida-2{transition-delay:1.8s}
    .lm-lote-medida line{stroke:#fff;stroke-width:2.5;stroke-dasharray:6 5}
    .lm-lote-medida text{font:800 24px 'Montserrat',sans-serif;fill:#fff;text-anchor:middle;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))}
    .lm-aereo-ver .lm-lote-borde{animation:lmLoteBorde 5s ease-in-out infinite}
    .lm-aereo-ver .lm-lote-relleno{animation:lmLoteRelleno 5s ease-in-out infinite}
    .lm-aereo-ver .lm-lote-punto,.lm-aereo-ver .lm-lote-medida{opacity:1}
    .lm-aereo-nota{position:absolute;right:10px;bottom:8px;font:600 9px 'Montserrat',sans-serif;color:rgba(255,255,255,.85);background:rgba(0,0,0,.35);padding:2px 7px;border-radius:100px;letter-spacing:.04em}
    @keyframes lmAereoZoom{from{transform:scale(1)}to{transform:scale(1.07)}}
    @keyframes lmLoteBorde{0%{stroke-dashoffset:100;opacity:1}30%{stroke-dashoffset:0;opacity:1}85%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}
    @keyframes lmLoteRelleno{0%,25%{opacity:0}45%,85%{opacity:1}100%{opacity:0}}
    @media (prefers-reduced-motion:reduce){.lm-aereo-zoom{animation:none}.lm-aereo-ver .lm-lote-borde{animation:none;stroke-dashoffset:0}.lm-aereo-ver .lm-lote-relleno{animation:none;opacity:1}}

    /* Tarjetas de terreno: sin marco verde, botones como el resto del sitio y carrusel manual en celular */
    #minipie-landing #terrenos .terrenos-grid>div{border:1px solid rgba(255,255,255,.08)!important;box-shadow:0 8px 32px rgba(0,0,0,.3)!important}
    #minipie-landing #terrenos .terrenos-grid>div:hover{border-color:rgba(255,255,255,.16)!important;box-shadow:0 16px 44px rgba(0,0,0,.38)!important}
    #minipie-landing .lm-btn-terreno{background:linear-gradient(135deg,#76d845 0%,#4ba646 100%)!important;border-radius:14px!important;padding:15px!important;font:700 15px 'Montserrat',sans-serif!important;box-shadow:0 6px 28px rgba(118,216,69,.38)!important;transition:transform .2s,box-shadow .2s!important}
    #minipie-landing .lm-btn-terreno:hover{transform:translateY(-2px);box-shadow:0 10px 32px rgba(118,216,69,.5)!important}
    .lm-desliza{display:none}
    @media (max-width:768px){
      #minipie-landing #terrenos .terrenos-grid{display:flex!important;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding:0 16px;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;width:100vw;margin:0 0 0 calc(50% - 50vw)!important;padding:4px 20px 12px;scroll-padding:0 20px;scrollbar-width:none}
      #minipie-landing #terrenos .terrenos-grid::-webkit-scrollbar{display:none}
      #minipie-landing #terrenos .terrenos-grid>div{flex:0 0 86%;scroll-snap-align:start;min-width:0}
      #minipie-landing #terrenos .terrenos-grid>div>div:last-child{padding:20px!important}
      .lm-desliza{display:block;margin:10px 0 0;text-align:center;font:600 12px 'Montserrat',sans-serif;letter-spacing:.04em;color:rgba(255,255,255,.55)}
    }
    /* Tablet: caben las dos tarjetas completas, sin indicación de deslizar */
    @media (min-width:600px) and (max-width:768px){
      #minipie-landing #terrenos .terrenos-grid>div{flex-basis:calc(50% - 7px)}
      .lm-desliza{display:none}
    }

    /* Tarjetas de terreno: título y botón en una línea, características como iconos */
    #minipie-landing #terrenos .terrenos-grid h3{white-space:nowrap}
    #minipie-landing .lm-btn-terreno{white-space:nowrap}
    .lm-ter-caract{list-style:none;margin:0 0 20px;padding:14px 0;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;border-top:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.08)}
    .lm-ter-caract li{display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center}
    .lm-ter-icono{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#76d845,#4ba646);color:#fff;box-shadow:0 4px 12px rgba(75,166,70,.3)}
    .lm-ter-icono svg{width:19px;height:19px}
    .lm-ter-texto{font:600 11px/1.2 'Montserrat',sans-serif;color:rgba(255,255,255,.8);white-space:nowrap}
    @media (hover:hover){.lm-ter-caract li:hover .lm-ter-icono{animation:lmBrinca .6s ease}}
    .lm-ter-caract li:active .lm-ter-icono{animation:lmBrinca .6s ease}
    @media (max-width:768px){
      #minipie-landing #terrenos .terrenos-grid h3{font-size:24px!important}
      #minipie-landing .lm-btn-terreno{font-size:13.5px!important;padding:14px 10px!important}
      .lm-ter-icono{width:34px;height:34px}
      .lm-ter-icono svg{width:16px;height:16px}
      .lm-ter-texto{font-size:9.5px}
    }

    /* Menos aire al final de la sección de terrenos y botón siempre en una línea */
    @media (max-width:768px){
      #minipie-landing #terrenos{padding-bottom:28px!important}
      #minipie-landing #terrenos{padding-top:32px!important}
      #minipie-landing #terrenos>.footer-inner{padding-top:0!important}
      #minipie-landing #terrenos .footer-inner>div:first-child{margin-bottom:22px!important}
      .lm-desliza{margin:4px 0 0!important}
      #minipie-landing .lm-desliza+div{margin-top:10px!important}
      #minipie-landing .lm-desliza+div p{margin:0!important;font-size:12.5px!important;line-height:1.5!important}
      #minipie-landing .lm-btn-terreno{font-size:clamp(12px,3.6vw,13.5px)!important;padding:14px 8px!important;letter-spacing:0!important}
    }

    /* Galería */
    .lm-galeria{background:#25333e;padding:8px 20px 64px}
    .lm-gal-cab{text-align:center;margin:0 auto 22px;max-width:1160px}
    .lm-gal-kicker{display:inline-block;font:600 12px 'Montserrat',sans-serif;color:#76d845;text-transform:uppercase;letter-spacing:.12em;margin-bottom:8px}
    .lm-gal-titulo{font:800 clamp(1.5rem,3vw,2.1rem)/1.2 'Montserrat',sans-serif;color:#fff;margin:0}
    .lm-gal-pista{max-width:1160px;margin:0 auto;display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:220px;gap:14px}
    .lm-gal-1{grid-column:span 2;grid-row:span 2}
    /* PC: solo las 5 primeras (mosaico de 2 filas completo); en celular y tablet se ven las 7 en el carrusel */
    @media (min-width:769px){.lm-gal-6,.lm-gal-7{display:none}}
    .lm-gal-item{position:relative;margin:0;border-radius:18px;overflow:hidden;background:#1c2831}
    .lm-gal-item img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .8s ease}
    .lm-gal-item::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,transparent 45%,rgba(10,20,28,.78) 100%);pointer-events:none}
    .lm-gal-frase{position:absolute;left:16px;right:16px;bottom:14px;z-index:1;font:700 15px/1.3 'Montserrat',sans-serif;color:#fff;opacity:0;transform:translateY(14px);transition:opacity .7s ease .15s,transform .7s ease .15s;text-shadow:0 2px 8px rgba(0,0,0,.45)}
    .lm-gal-1 .lm-gal-frase{font-size:22px}
    .lm-gal-ver .lm-gal-frase{opacity:1;transform:none}
    .lm-gal-ver img{transform:scale(1.04)}
    .lm-gal-desliza{display:none}
    @media (max-width:768px){
      .lm-galeria{padding:4px 0 36px}
      .lm-gal-cab{margin-bottom:16px;padding:0 20px}
      .lm-gal-pista{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding:0 20px;padding:0 20px 6px;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;scrollbar-width:none}
      .lm-gal-pista::-webkit-scrollbar{display:none}
      .lm-gal-item{flex:0 0 78%;aspect-ratio:4/5;scroll-snap-align:start}
      .lm-gal-frase,.lm-gal-1 .lm-gal-frase{font-size:16px}
      .lm-gal-desliza{display:block;margin:8px 0 0;text-align:center;font:600 12px 'Montserrat',sans-serif;letter-spacing:.04em;color:rgba(255,255,255,.55)}
    }
    @media (min-width:600px) and (max-width:768px){.lm-gal-item{flex-basis:44%}}
    @media (prefers-reduced-motion:reduce){.lm-gal-frase{transition:none}.lm-gal-item img{transition:none}}

    /* Celular: video de la página de inicio en lugar de los videos de dron */
    .lm-video-movil{display:none}
    @media (max-width:768px){
      #minipie-landing .drone-grid{display:none!important}
      .lm-video-movil{display:block;position:relative;border-radius:20px;overflow:hidden;aspect-ratio:4/5;background:#071510;box-shadow:0 14px 34px rgba(0,0,0,.35)}
      .lm-video-movil video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
      .lm-video-movil-sombra{position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,21,32,0) 60%,rgba(10,21,32,.8) 100%);pointer-events:none}
      .lm-video-movil-texto{position:absolute;left:20px;right:20px;bottom:20px;pointer-events:none}
      .lm-video-movil-texto>div:first-child{font:800 22px 'Montserrat',sans-serif;color:#fff}
      .lm-video-movil-texto>div:last-child{font:400 13px 'Roboto',sans-serif;color:rgba(255,255,255,.75);margin-top:4px}
    }

    /* Sección del dron: agua, luz y portón como iconos; versión compacta en celular */
    .lm-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
    .lm-proy-iconos{display:flex;justify-content:center;gap:8px;margin-top:6px}
    .lm-proy-iconos>span[title]{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#76d845,#4ba646);color:#fff;box-shadow:0 3px 10px rgba(75,166,70,.3)}
    .lm-proy-iconos svg{width:14px;height:14px}
    @media (max-width:768px){
      #minipie-landing #el-proyecto{padding:32px 20px 36px!important}
      #minipie-landing #el-proyecto>div>div:first-child{margin-bottom:20px!important}
      #minipie-landing .lm-proy-datos{display:grid!important;grid-template-columns:1fr 1fr;gap:16px 10px!important;margin-top:22px!important;padding-top:20px!important}
      #minipie-landing .lm-proy-datos>div[style*="width"]{display:none}
      #minipie-landing .lm-proy-datos>div:first-child{grid-column:1/-1}
      #minipie-landing .lm-proy-datos>div>div:first-child{font-size:21px!important;margin-bottom:2px!important}
      #minipie-landing .lm-proy-datos>div>div:nth-child(2):not(.lm-proy-iconos){font-size:12px!important}
    }

    /* Todo lo que te espera: carrusel manual en celular y menos espacio arriba y abajo */
    .lm-lugares-desliza{display:none}
    @media (max-width:768px){
      #minipie-landing .lm-lugares{padding:32px 20px 30px!important}
      #minipie-landing .lm-lugares>div>div:first-child{margin-bottom:20px!important}
      #minipie-landing .lm-lugares-grid{display:flex!important;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding:0 20px;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;width:100vw;margin-left:calc(50% - 50vw);padding:0 20px 6px;scrollbar-width:none}
      #minipie-landing .lm-lugares-grid::-webkit-scrollbar{display:none}
      #minipie-landing .lm-lugares-grid>.lm-lugar{flex:0 0 76%;scroll-snap-align:start}
      #minipie-landing .lm-lugares-desliza+div{margin-top:16px!important}
      .lm-lugares-desliza{display:block;margin:8px 0 0;text-align:center;font:600 12px 'Montserrat',sans-serif;letter-spacing:.04em;color:#64748b}
    }
    @media (min-width:600px) and (max-width:768px){#minipie-landing .lm-lugares-grid>.lm-lugar{flex-basis:44%}}
    ` }} />

      {/* Barra superior con la propuesta permanente */}
      <div id="promo-banner">
        <div className="promo-inner">
          <div className="promo-copy">
            <span className="promo-dot"></span>
            <span className="promo-title">Promoción Navidad Minipie: pie desde $1.500.000</span>
            <span className="promo-sub">Tu terreno en Lomas del Mar · Cupos limitados</span>
          </div>

          <a href="/verano/lomas-del-mar" className="promo-cta crm-track-click" data-crm-name="Promoción Minipie - Barra superior Lomas" data-crm-category="Promoción">VER PROMOCIÓN →</a>
        </div>
      </div>

      {/* Body Content */}
      



{/* Portada con el mismo diseño del inicio: video de fondo y el contenido a la
    izquierda. El formulario va más abajo, en "Reserva tu terreno". */}
<section id="sticky-wrap" className="lm-hero">
  <div className="lm-hero-bg" aria-hidden="true">
    <video id="hero-video" className="lm-hero-video" muted loop playsInline preload="none"></video>
    <div className="lm-hero-overlay"></div>
    <DestellosNavidad />
  </div>
    <nav id="main-nav" style={{"position":"absolute","top":"var(--mp-banner-h)","left":"0","right":"0","zIndex":"20","background":"linear-gradient(to bottom,rgba(0,0,0,.52) 0%,transparent 100%)"}}>
      <div className="nav-inner">
        <div style={{"display":"flex","alignItems":"center","gap":"12px","flexShrink":"0"}}>
          <img src="/images/logo-alimin-imagotipo.webp" alt="Alimin SpA" style={{"height":"52px","width":"auto","objectFit":"contain","objectPosition":"left center","display":"block"}} />
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"8px"}}>
          <div className="nav-badge" style={{"background":"rgba(118,216,69,.15)","border":"1px solid rgba(118,216,69,.35)","borderRadius":"100px","padding":"4px 12px","font":"700 11px 'Montserrat',sans-serif","color":"#b8f07a"}}>✓ Crédito directo</div>
          <button onClick={toForm} className={`btn-destello ${BTN_NAVIDAD}`} style={{"background":"linear-gradient(135deg,#76d845,#4ba646)","color":"#fff","border":"none","padding":"10px 20px","borderRadius":"100px","font":"700 13px 'Montserrat',sans-serif","cursor":"pointer","whiteSpace":"nowrap","boxShadow":"0 4px 16px rgba(118,216,69,.4)"}}>
            Cotizar
          </button>
        </div>
      </div>
    </nav>
  <div className="lm-hero-grid">
    <div id="panel-hero" className="hero-panel-inner lm-hero-content">
        <div className="hero-promo-badge" style={{"animation":"fadeInUp .35s ease both","display":"inline-flex","alignItems":"center","gap":"8px","background":"rgba(118,216,69,.18)","border":"1px solid rgba(118,216,69,.4)","borderRadius":"100px","padding":"5px 14px","marginBottom":"16px"}}>
          <span style={{"width":"7px","height":"7px","background":"#76d845","borderRadius":"50%","display":"inline-block"}}></span>
          <span style={{"font":"700 12px 'Montserrat',sans-serif","color":"#b8f07a","textTransform":"uppercase","letterSpacing":".1em"}}>Lomas del Mar · El Tabo</span>
        </div>
        {/* El H1 de la variante es más largo que "TU TERRENO / SIN BANCO": va más chico para no tapar el menú ni empujar los precios. */}
        <h1 style={{"animation":"fadeInUp .35s ease both","font":variante ? "900 clamp(2.2rem,5.2vw,4rem)/1.02 'Montserrat',sans-serif" : "900 clamp(3rem,8.5vw,6.2rem)/1.0 'Montserrat',sans-serif","color":"#fff","letterSpacing":"-.035em","marginBottom":"18px"}}>
          {variante ? variante.h1.texto : 'TU TERRENO'}<br />
          <em style={{"fontStyle":"normal","background":"linear-gradient(90deg, rgb(118, 216, 69), rgb(75, 166, 70), rgb(118, 216, 69)) 0% 0% / 200% text","WebkitTextFillColor":"transparent","animation":"3s linear 0s infinite normal none running shimmerGold"}}>{variante ? variante.h1.destacado : 'SIN BANCO'}</em>&nbsp;</h1>
        <p className="m-ocultar" style={{"animation":"fadeInUp .35s ease both","font":"300 clamp(1rem,2.2vw,1.2rem)/1.7 'Roboto',sans-serif","color":"rgba(255,255,255,.65)","marginBottom":"32px","maxWidth":"540px"}}>
          Terrenos urbanizados con rol propio en el Litoral Central. Financiamiento directo con Alimin, en pesos y sin evaluación bancaria.
        </p>
        <div className="price-cards-row" style={{"animation":"fadeInUp .35s ease both","display":"flex","flexWrap":"wrap","gap":"12px","marginBottom":"40px"}}>


          <div role="button" onClick={select200} style={{"background":"rgba(0,0,0,.35)","border":"1px solid rgba(118,216,69,.35)","borderRadius":"14px","padding":"10px 16px","display":"flex","flexDirection":"column","gap":"3px","cursor":"pointer"}}>
            <div style={{"font":"700 10px 'Montserrat',sans-serif","color":"rgba(255,255,255,.45)","textTransform":"uppercase","letterSpacing":".08em"}}>200 m²</div>
            <div style={{"display":"flex","alignItems":"center","gap":"8px"}}>
              <span style={{"font":"600 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.45)"}}>Pie</span>
              <span style={{"font":"800 16px 'Montserrat',sans-serif","color":"#76d845"}}>$5.500.000</span>
            </div>
            <div style={{"font":"500 10px 'Roboto',sans-serif","color":"rgba(118,216,69,.7)"}}>56 cuotas desde $550.000</div>
          </div>


          <div role="button" onClick={select390} style={{"background":"rgba(0,0,0,.35)","border":"1px solid rgba(118,216,69,.35)","borderRadius":"14px","padding":"10px 16px","display":"flex","flexDirection":"column","gap":"3px","cursor":"pointer"}}>
            <div style={{"font":"700 10px 'Montserrat',sans-serif","color":"rgba(255,255,255,.45)","textTransform":"uppercase","letterSpacing":".08em"}}>390 m²</div>
            <div style={{"display":"flex","alignItems":"center","gap":"8px"}}>
              <span style={{"font":"600 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.45)"}}>Pie</span>
              <span style={{"font":"800 16px 'Montserrat',sans-serif","color":"#76d845"}}>$7.500.000</span>
            </div>
            <div style={{"font":"500 10px 'Roboto',sans-serif","color":"rgba(118,216,69,.7)"}}>68 cuotas desde $550.000</div>
          </div>

        </div>
        <div className="hero-ctas" style={{"animation":"fadeInUp .35s ease both"}}>
          <button onClick={toForm} className={`btn-destello ${BTN_NAVIDAD}`} style={{"background":"linear-gradient(135deg,#76d845 0%,#4ba646 100%)","color":"#fff","border":"none","padding":"15px 32px","borderRadius":"14px","font":"700 15px 'Montserrat',sans-serif","cursor":"pointer","boxShadow":"0 6px 28px rgba(118,216,69,.38)","transition":"transform .2s,box-shadow .2s","letterSpacing":".01em"}}>
            COTIZAR MI TERRENO →
          </button>
          <a href="#terrenos" style={{"background":"rgba(255,255,255,.09)","color":"rgba(255,255,255,.85)","border":"1px solid rgba(255,255,255,.18)","padding":"15px 26px","borderRadius":"14px","font":"600 15px 'Montserrat',sans-serif","cursor":"pointer","transition":"background .2s","display":"flex","alignItems":"center","gap":"6px"}}>
            Ver terrenos <span style={{"fontSize":"16px"}}>↓</span>
          </a>
        </div>
        <div className="hero-trust" style={{"animation":"fadeInUp .35s ease both"}}>
          <div style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.5)","display":"flex","alignItems":"center","gap":"7px"}}>
            <span className="lm-trust-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3"/></svg></span> Sin banco
          </div>
          <div style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.5)","display":"flex","alignItems":"center","gap":"7px"}}>
            <span className="lm-trust-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></span> Rol propio incluido
          </div>
          <div style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.5)","display":"flex","alignItems":"center","gap":"7px"}}>
            <span className="lm-trust-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2.69s-5 6.14-5 10.13a5 5 0 0 0 10 0c0-3.99-5-10.13-5-10.13z"/></svg></span> Agua certificada
          </div>
        </div>
    </div>
  </div>
</section>

{/* Cintillo con los datos de ubicación (mismo fondo que el cintillo del inicio). */}
<div className="lm-cintillo">
  <div className="lm-cintillo-pista">
    {[0, 1].map((copia) => (
      <div key={copia} className="lm-cintillo-grupo" aria-hidden={copia === 1 || undefined}>
        {UBICACION.map((u) => (
          <div key={u.titulo} className="lm-cintillo-item">
            <span className="lm-cintillo-icono">
              <svg viewBox="0 0 24 24" fill="none" stroke="#76d845" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">{u.icono}</svg>
            </span>
            <span>
              <span className="lm-cintillo-titulo">{u.titulo}</span>
              <span className="lm-cintillo-sub">{u.sub}</span>
            </span>
          </div>
        ))}
      </div>
    ))}
  </div>
</div>




<nav id="persistent-nav" style={{"position":"fixed","top":"var(--mp-banner-h)","left":"0","right":"0","zIndex":"200","background":"linear-gradient(135deg,#3a9e48 0%,#4ba646 40%,#62c247 100%)","backdropFilter":"blur(12px)","WebkitBackdropFilter":"blur(12px)","borderBottom":"2px solid rgba(255,255,255,.2)","transform":"translateY(-100%)","transition":"transform .4s cubic-bezier(.16,1,.3,1)","boxShadow":"0 4px 24px rgba(75,166,70,.5)"}}>
  <div style={{"maxWidth":"1160px","margin":"0 auto","padding":"0 24px","height":"68px","display":"flex","alignItems":"center","justifyContent":"space-between","gap":"12px"}}>
    <div style={{"display":"flex","alignItems":"center","gap":"12px","flexShrink":"0"}}>
      <img src="/images/logo-alimin-imagotipo.webp" alt="Alimin SpA" style={{"height":"48px","width":"auto","objectFit":"contain","objectPosition":"left center","display":"block"}} />
    </div>
    <div style={{"display":"flex","alignItems":"center","gap":"10px"}}>
      <div className="nav-badge" style={{"display":"flex","alignItems":"center","gap":"7px","background":"rgba(0,0,0,.18)","border":"1px solid rgba(255,255,255,.3)","borderRadius":"100px","padding":"5px 14px","font":"700 11px 'Montserrat',sans-serif","color":"#fff"}}>
        <span style={{"width":"7px","height":"7px","background":"#fff","borderRadius":"50%","display":"inline-block","opacity":".85"}}></span>
        SIN BANCO · SIN AVAL
      </div>
      <button onClick={toForm} style={{"background":"#fff","color":"#2d7a3a","border":"none","padding":"10px 20px","borderRadius":"100px","font":"700 13px 'Montserrat',sans-serif","cursor":"pointer","whiteSpace":"nowrap","boxShadow":"0 4px 16px rgba(0,0,0,.2)","letterSpacing":".01em"}}>
        Cotizar &rarr;
      </button>
    </div>
  </div>
  <GuirnaldaLuces />
</nav>

<section className="lm-benefits" style={{"position":"relative","overflow":"hidden","padding":"0","background":"#0e1a24"}}>

  <div className="benefits-bar" style={{"position":"relative","zIndex":"1","maxWidth":"1160px","margin":"0 auto"}}>

    
    <div className={`benefit-item lm-ben${beneficioAbierto === 0 ? ' lm-ben-abierta' : ''}`} style={{"textAlign":"left"}} data-animate="" role="button" tabIndex={0} aria-expanded={beneficioAbierto === 0} onClick={() => girarBeneficio(0)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); girarBeneficio(0) } }}>
      <div className="lm-ben-pista">
      <div className="lm-ben-cara" aria-hidden={beneficioAbierto === 0}>
      <span className="lm-ben-flecha" aria-hidden="true">→</span>
        <div style={{"width":"52px","height":"52px","background":"linear-gradient(135deg,#76d845,#4ba646)","borderRadius":"16px","display":"flex","alignItems":"center","justifyContent":"center","flexShrink":"0","boxShadow":"0 6px 20px rgba(118,216,69,.45)"}}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"><path d="M12 2L2 7l10 5 10-5-10-5z"></path><path d="M2 17l10 5 10-5"></path><path d="M2 12l10 5 10-5"></path></svg>
        </div>
        <div>
          <div style={{"font":"800 22px 'Montserrat',sans-serif","color":"#fff","lineHeight":"1","marginBottom":"3px"}}>Pie desde</div>
          <div style={{"font":"700 11px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".06em","marginBottom":"4px"}}>$5.500.000 CLP</div>
          <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","lineHeight":"1.5"}}>El resto en cuotas<br />mensuales en pesos</div>
        </div>
      </div>
      <div className="lm-ben-reverso" aria-hidden={beneficioAbierto !== 0}>
        <p className="lm-ben-texto">Con el pie aseguras tu terreno y el resto lo pagas en cuotas mensuales desde $550.000, directo con Alimin. La tabla de cuotas queda escrita en tu contrato desde el primer día.</p>
        <span className="lm-ben-volver">← Volver</span>
      </div>
      </div>
    </div>

    
    <div className={`benefit-item lm-ben${beneficioAbierto === 1 ? ' lm-ben-abierta' : ''}`} style={{"textAlign":"left"}} data-animate="" role="button" tabIndex={0} aria-expanded={beneficioAbierto === 1} onClick={() => girarBeneficio(1)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); girarBeneficio(1) } }}>
      <div className="lm-ben-pista">
      <div className="lm-ben-cara" aria-hidden={beneficioAbierto === 1}>
      <span className="lm-ben-flecha" aria-hidden="true">→</span>
        <div style={{"width":"52px","height":"52px","background":"linear-gradient(135deg,#76d845,#4ba646)","borderRadius":"16px","display":"flex","alignItems":"center","justifyContent":"center","flexShrink":"0","boxShadow":"0 6px 20px rgba(118,216,69,.45)"}}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
        </div>
        <div>
          <div style={{"font":"800 24px 'Montserrat',sans-serif","color":"#fff","lineHeight":"1","marginBottom":"3px"}}>Pesos</div>
          <div style={{"font":"700 11px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".06em","marginBottom":"4px"}}>No en UF</div>
          <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","lineHeight":"1.5"}}>Todo en pesos,<br />sin UF</div>
        </div>
      </div>
      <div className="lm-ben-reverso" aria-hidden={beneficioAbierto !== 1}>
        <p className="lm-ben-texto">Tus cuotas van en pesos chilenos, no en UF: no suben con la inflación y siempre sabes cuánto pagas cada mes.</p>
        <span className="lm-ben-volver">← Volver</span>
      </div>
      </div>
    </div>

    
    <div className={`benefit-item lm-ben${beneficioAbierto === 2 ? ' lm-ben-abierta' : ''}`} style={{"textAlign":"left"}} data-animate="" role="button" tabIndex={0} aria-expanded={beneficioAbierto === 2} onClick={() => girarBeneficio(2)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); girarBeneficio(2) } }}>
      <div className="lm-ben-pista">
      <div className="lm-ben-cara" aria-hidden={beneficioAbierto === 2}>
      <span className="lm-ben-flecha" aria-hidden="true">→</span>
        <div style={{"width":"52px","height":"52px","background":"linear-gradient(135deg,#76d845,#4ba646)","borderRadius":"16px","display":"flex","alignItems":"center","justifyContent":"center","flexShrink":"0","boxShadow":"0 6px 20px rgba(118,216,69,.45)"}}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
        </div>
        <div>
          <div style={{"font":"800 18px/1.2 'Montserrat',sans-serif","color":"#fff","marginBottom":"3px"}}>No nos importa<br />tu Dicom</div>
          <div style={{"font":"700 11px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".06em","marginBottom":"4px"}}>Sin evaluación bancaria</div>
          <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","lineHeight":"1.5"}}>Aprobación 100% propia</div>
        </div>
      </div>
      <div className="lm-ben-reverso" aria-hidden={beneficioAbierto !== 2}>
        <p className="lm-ben-texto">Evaluamos tu caso directamente, sin bancos ni informes comerciales. Aunque estés en Dicom, puedes acceder a tu terreno.</p>
        <span className="lm-ben-volver">← Volver</span>
      </div>
      </div>
    </div>

    
    <div className={`benefit-item lm-ben${beneficioAbierto === 3 ? ' lm-ben-abierta' : ''}`} style={{"textAlign":"left"}} data-animate="" role="button" tabIndex={0} aria-expanded={beneficioAbierto === 3} onClick={() => girarBeneficio(3)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); girarBeneficio(3) } }}>
      <div className="lm-ben-pista">
      <div className="lm-ben-cara" aria-hidden={beneficioAbierto === 3}>
      <span className="lm-ben-flecha" aria-hidden="true">→</span>
        <div style={{"width":"52px","height":"52px","background":"linear-gradient(135deg,#76d845,#4ba646)","borderRadius":"16px","display":"flex","alignItems":"center","justifyContent":"center","flexShrink":"0","boxShadow":"0 6px 20px rgba(118,216,69,.45)"}}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"><path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3"></path></svg>
        </div>
        <div>
          <div style={{"font":"800 22px 'Montserrat',sans-serif","color":"#fff","lineHeight":"1","marginBottom":"3px"}}>Crédito directo</div>
          <div style={{"font":"700 11px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".06em","marginBottom":"4px"}}>Sin banco</div>
          <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.65)","lineHeight":"1.5"}} data-comment-anchor-extra="8397cb5da8-div">Financiamiento 100% por parte de la inmobiliaria</div>
        </div>
      </div>
      <div className="lm-ben-reverso" aria-hidden={beneficioAbierto !== 3}>
        <p className="lm-ben-texto">Alimin financia tu terreno: sin crédito hipotecario, sin aval y sin trámites bancarios. Todo lo ves directamente con nosotros.</p>
        <span className="lm-ben-volver">← Volver</span>
      </div>
      </div>
    </div>

  </div>
</section>


<section id="terrenos" style={{"position":"relative","overflow":"hidden","padding":"72px 20px","background":"#0e1a24"}}>
  
  <div style={{"position":"absolute","inset":"0","background":"url('https://images.unsplash.com/photo-1505118380757-91f5f5632de0?w=1600&auto=format&fit=crop&q=80') center/cover no-repeat"}}></div>
  
  <div style={{"position":"absolute","inset":"0","background":"linear-gradient(160deg,rgba(10,25,40,.80) 0%,rgba(14,30,48,.72) 55%,rgba(8,20,32,.82) 100%)"}}></div>
  
  <div style={{"position":"absolute","top":"-120px","right":"-80px","width":"440px","height":"440px","background":"radial-gradient(circle,rgba(118,216,69,.08) 0%,transparent 70%)","borderRadius":"50%","pointerEvents":"none"}}></div>
  <div style={{"position":"absolute","bottom":"-80px","left":"-60px","width":"320px","height":"320px","background":"radial-gradient(circle,rgba(50,83,102,.2) 0%,transparent 70%)","borderRadius":"50%","pointerEvents":"none"}}></div>
  <div className="footer-inner" style={{"maxWidth":"1160px","margin":"0 auto"}}>
    
    <div style={{"textAlign":"center","marginBottom":"48px"}} data-animate="">
      <div style={{"display":"inline-flex","alignItems":"center","gap":"8px","marginBottom":"14px"}}>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#76d845,#4ba646)"}}></span>
        <span style={{"font":"600 12px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".12em"}}>Elige tu terreno</span>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#4ba646,#76d845)"}}></span>
      </div>
      <h2 style={{"font":"800 clamp(1.8rem,3.5vw,2.6rem)/1.2 'Montserrat',sans-serif","color":"#fff","marginBottom":"12px"}}>Tu terreno en el Litoral Central</h2>
      <p className="m-ocultar" style={{"font":"400 16px/1.7 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","maxWidth":"560px","margin":"0 auto"}}>Dos opciones de terreno, mismo precio de cuota mensual. Elige el que se adapta a tu proyecto de vida.</p>
    </div>

    
    <div className="terrenos-grid" data-animate-stagger="">

      
      {/* Toda la tarjeta elige el terreno: en Clarity el plano SVG, el pie y "Sin banco · Sin aval" eran lo más tocado y no respondían. */}
      <div onClick={select200} style={{"background":"rgba(14,26,36,.75)","backdropFilter":"blur(16px)","borderRadius":"22px","overflow":"hidden","border":card200Border,"boxShadow":card200Shadow,"transition":"border-color .3s,box-shadow .3s,transform .3s","cursor":"pointer"}} >
        
        <div style={{"background":"#2b3a2e","padding":"0","overflow":"hidden","position":"relative","height":"220px"}}>
          {/* Foto aérea real del loteo con el terreno de 200 m² marcado (10 × 20 m). El contorno se vuelve a dibujar cada 5 s.
              La foto viene recortada a la franja que muestran las dos tarjetas (x 0–940, y 340–860 de la original de 1254 px):
              pesa un tercio y las coordenadas de los lotes no cambian. */}
          <div className="lm-aereo" role="img" aria-label="Terreno de 200 m² (10 × 20 metros) marcado sobre una foto aérea de Lomas del Mar">
            <svg viewBox="187 430 740 420" preserveAspectRatio="xMidYMid slice" className="lm-aereo-svg" aria-hidden="true">
              <g className="lm-aereo-zoom">
                <image href="/assets/minipie/terreno-aereo-200-v2.webp" x="0" y="340" width="940" height="520" />
                <polygon className="lm-lote-relleno" points="380,640 475,535 735,630 640,735" />
                <polygon className="lm-lote-borde" points="380,640 475,535 735,630 640,735" pathLength={100} />
                <circle className="lm-lote-punto" cx="380" cy="640" r="6" />
                <circle className="lm-lote-punto" cx="475" cy="535" r="6" />
                <circle className="lm-lote-punto" cx="735" cy="630" r="6" />
                <circle className="lm-lote-punto" cx="640" cy="735" r="6" />
                <g className="lm-lote-medida">
                  <line x1="375.9" y1="651.3" x2="635.9" y2="746.3" />
                  <text x="498" y="722" transform="rotate(20.1 498 722)">20 metros</text>
                </g>
                <g className="lm-lote-medida lm-lote-medida-2">
                  <line x1="648.9" y1="743.1" x2="743.9" y2="638.1" />
                  <text x="713" y="707" transform="rotate(-47.9 713 707)">10 metros</text>
                </g>
              </g>
            </svg>
            <span className="lm-aereo-nota">Imagen referencial</span>
          </div>
          
          <div style={{"position":"absolute","top":"12px","left":"14px","background":"rgba(50,83,102,.9)","backdropFilter":"blur(8px)","color":"#fff","padding":"5px 12px","borderRadius":"100px","font":"700 11px 'Montserrat',sans-serif","display":"flex","alignItems":"center","gap":"5px"}}>
            <span style={{"width":"6px","height":"6px","background":"#76d845","borderRadius":"50%","display":"inline-block"}}></span> 200 M²
          </div>
        </div>

        
        <div style={{"padding":"28px"}}>
          
          <div style={{"display":"flex","alignItems":"center","gap":"10px","marginBottom":"16px","flexWrap":"wrap"}}>
            <div style={{"flex":"1","minWidth":"0"}}>
              <h3 style={{"font":"800 26px 'Montserrat',sans-serif","color":"#fff","lineHeight":"1","marginBottom":"2px"}}>200 M²</h3>
            </div>
            <div style={{"background":"rgba(0,0,0,.4)","border":"1px solid rgba(118,216,69,.3)","borderRadius":"12px","padding":"8px 14px","textAlign":"right"}}>
              <div style={{"font":"600 10px 'Montserrat',sans-serif","color":"rgba(255,255,255,.45)","textTransform":"uppercase","letterSpacing":".08em","marginBottom":"3px"}}>Pie desde</div>
              <div style={{"display":"flex","alignItems":"center","gap":"7px"}}>
                <span style={{"font":"900 20px 'Montserrat',sans-serif","color":"#76d845"}}>$5.500.000</span>
              </div>
              <div style={{"font":"500 10px 'Roboto',sans-serif","color":"rgba(118,216,69,.75)","marginTop":"2px"}}>Sin banco · Sin aval</div>
            </div>
          </div>

          
          <div style={{"background":"rgba(255,255,255,.07)","border":"1px solid rgba(255,255,255,.1)","borderRadius":"12px","padding":"16px","marginBottom":"18px"}}>
            <div style={{"font":"600 11px 'Montserrat',sans-serif","color":"rgba(255,255,255,.4)","textTransform":"uppercase","letterSpacing":".08em","marginBottom":"12px"}}>Detalle financiero</div>
            <div style={{"display":"flex","flexDirection":"column","gap":"9px"}}>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","paddingBottom":"8px","borderBottom":"1px solid rgba(255,255,255,.08)"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Valor total</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#fff"}}>$38.890.000</span>
              </div>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","paddingBottom":"8px","borderBottom":"1px solid rgba(255,255,255,.08)"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Pie</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#76d845"}}>$5.500.000</span>
              </div>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","paddingBottom":"8px","borderBottom":"1px solid rgba(255,255,255,.08)"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Cuota mensual desde</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#fff"}}>$550.000</span>
              </div>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","paddingBottom":"8px","borderBottom":"1px solid rgba(255,255,255,.08)"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Plazo</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#fff"}}>56 cuotas</span>
              </div>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Al contado</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#76d845"}}>$33.000.000</span>
              </div>
            </div>
          </div>

          
          <ul className="lm-ter-caract">
            {TERRENO_CARACT.map((c) => (
              <li key={c.texto}>
                <span className="lm-ter-icono" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{c.icono}</svg>
                </span>
                <span className="lm-ter-texto">{c.texto}</span>
              </li>
            ))}
          </ul>

          
          <button onClick={select200} className={`btn-destello lm-btn-terreno ${BTN_NAVIDAD}`} style={{"width":"100%","background":btn200Bg,"color":"#fff","border":"none","padding":"14px","borderRadius":"12px","font":"700 14px 'Montserrat',sans-serif","cursor":"pointer","transition":"background .25s,transform .2s,box-shadow .2s","letterSpacing":".01em","boxShadow":"0 4px 16px rgba(50,83,102,.3)"}}>
            Quiero el terreno de 200 m² →
          </button>
        </div>
      </div>

      
      <div onClick={select390} style={{"background":"rgba(14,26,36,.75)","backdropFilter":"blur(16px)","borderRadius":"22px","overflow":"hidden","border":card390Border,"boxShadow":card390Shadow,"transition":"border-color .3s,box-shadow .3s,transform .3s","position":"relative","cursor":"pointer"}} >
        
        <div style={{"position":"absolute","top":"14px","right":"14px","zIndex":"10","background":"linear-gradient(135deg,#76d845,#4ba646)","color":"#fff","padding":"5px 14px","borderRadius":"100px","font":"700 11px 'Montserrat',sans-serif","boxShadow":"0 4px 12px rgba(118,216,69,.5)"}}>
          ✦ MÁS POPULAR
        </div>

        
        <div style={{"background":"#2b3a2e","padding":"0","overflow":"hidden","position":"relative","height":"220px"}}>
          {/* Foto aérea real del loteo con el terreno de 390 m² marcado (15 × 26 m). El contorno se vuelve a dibujar cada 5 s. */}
          <div className="lm-aereo" role="img" aria-label="Terreno de 390 m² (15 × 26 metros) marcado sobre una foto aérea de Lomas del Mar">
            <svg viewBox="0 348 740 420" preserveAspectRatio="xMidYMid slice" className="lm-aereo-svg" aria-hidden="true">
              <g className="lm-aereo-zoom" style={{"transformOrigin":"365px 558px"}}>
                <image href="/assets/minipie/terreno-aereo-200-v2.webp" x="0" y="340" width="940" height="520" />
                <polygon className="lm-lote-relleno" points="150,560 260,440 580,556 470,676" />
                <polygon className="lm-lote-borde" points="150,560 260,440 580,556 470,676" pathLength={100} />
                <circle className="lm-lote-punto" cx="150" cy="560" r="6" />
                <circle className="lm-lote-punto" cx="260" cy="440" r="6" />
                <circle className="lm-lote-punto" cx="580" cy="556" r="6" />
                <circle className="lm-lote-punto" cx="470" cy="676" r="6" />
                <g className="lm-lote-medida">
                  <line x1="145.9" y1="571.3" x2="465.9" y2="687.3" />
                  <text x="298" y="652" transform="rotate(19.9 298 652)">26 metros</text>
                </g>
                <g className="lm-lote-medida lm-lote-medida-2">
                  <line x1="478.8" y1="684.1" x2="588.8" y2="564.1" />
                  <text x="549" y="639" transform="rotate(-47.5 549 639)">15 metros</text>
                </g>
              </g>
            </svg>
            <span className="lm-aereo-nota">Imagen referencial</span>
          </div>
          <div style={{"position":"absolute","top":"12px","left":"14px","background":"rgba(50,83,102,.88)","backdropFilter":"blur(8px)","color":"#fff","padding":"5px 12px","borderRadius":"100px","font":"700 11px 'Montserrat',sans-serif","display":"flex","alignItems":"center","gap":"5px"}}>
            <span style={{"width":"6px","height":"6px","background":"#FDE68A","borderRadius":"50%","display":"inline-block"}}></span> 390 M²
          </div>
        </div>

        
        <div style={{"padding":"28px"}}>
          
          <div style={{"display":"flex","alignItems":"center","gap":"10px","marginBottom":"16px","flexWrap":"wrap"}}>
            <div style={{"flex":"1","minWidth":"0"}}>
              <h3 style={{"font":"800 26px 'Montserrat',sans-serif","color":"#fff","lineHeight":"1","marginBottom":"2px"}}>390 M²</h3>
            </div>
            <div style={{"background":"rgba(0,0,0,.4)","border":"1px solid rgba(118,216,69,.3)","borderRadius":"12px","padding":"8px 14px","textAlign":"right"}}>
              <div style={{"font":"600 10px 'Montserrat',sans-serif","color":"rgba(255,255,255,.45)","textTransform":"uppercase","letterSpacing":".08em","marginBottom":"3px"}}>Pie desde</div>
              <div style={{"display":"flex","alignItems":"center","gap":"7px"}}>
                <span style={{"font":"900 20px 'Montserrat',sans-serif","color":"#76d845"}}>$7.500.000</span>
              </div>
              <div style={{"font":"500 10px 'Roboto',sans-serif","color":"rgba(118,216,69,.75)","marginTop":"2px"}}>Sin banco · Sin aval</div>
            </div>
          </div>

          
          <div style={{"background":"rgba(255,255,255,.07)","border":"1px solid rgba(255,255,255,.1)","borderRadius":"12px","padding":"16px","marginBottom":"18px"}}>
            <div style={{"font":"600 11px 'Montserrat',sans-serif","color":"rgba(255,255,255,.4)","textTransform":"uppercase","letterSpacing":".08em","marginBottom":"12px"}}>Detalle financiero</div>
            <div style={{"display":"flex","flexDirection":"column","gap":"9px"}}>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","paddingBottom":"8px","borderBottom":"1px solid rgba(255,255,255,.08)"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Valor total</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#fff"}}>$48.890.000</span>
              </div>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","paddingBottom":"8px","borderBottom":"1px solid rgba(255,255,255,.08)"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Pie</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#76d845"}}>$7.500.000</span>
              </div>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","paddingBottom":"8px","borderBottom":"1px solid rgba(255,255,255,.08)"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Cuota mensual desde</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#fff"}}>$550.000</span>
              </div>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","paddingBottom":"8px","borderBottom":"1px solid rgba(255,255,255,.08)"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Plazo</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#fff"}}>68 cuotas</span>
              </div>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Al contado</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#76d845"}}>$41.000.000</span>
              </div>
            </div>
          </div>

          <ul className="lm-ter-caract">
            {TERRENO_CARACT.map((c) => (
              <li key={c.texto}>
                <span className="lm-ter-icono" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{c.icono}</svg>
                </span>
                <span className="lm-ter-texto">{c.texto}</span>
              </li>
            ))}
          </ul>

          <button onClick={select390} className={`btn-destello lm-btn-terreno ${BTN_NAVIDAD}`} style={{"width":"100%","background":btn390Bg,"color":"#fff","border":"none","padding":"14px","borderRadius":"12px","font":"700 14px 'Montserrat',sans-serif","cursor":"pointer","transition":"background .25s,transform .2s,box-shadow .2s","letterSpacing":".01em","boxShadow":"0 4px 16px rgba(50,83,102,.35)"}}>
            Quiero el terreno de 390 m² →
          </button>
        </div>
      </div>
    </div>
    <p className="lm-desliza" aria-hidden="true">Desliza para ver el otro terreno →</p>

    
    <div style={{"textAlign":"center","marginTop":"24px"}} data-animate="">
      <p style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.4)"}}>Misma cuota mensual en ambos terrenos · Financiamiento directo Alimin · Sin banco · Sin aval</p>
    </div>
  </div>
</section>

{/* Galería de Lomas del Mar. Celular: carrusel manual hacia la izquierda. */}
<section className="lm-galeria" aria-label="Galería de Lomas del Mar">
  <div className="lm-gal-cab">
    <span className="lm-gal-kicker">Galería</span>
    <p className="lm-gal-titulo">Así se vive Lomas del Mar</p>
  </div>
  <div className="lm-gal-pista">
    {GALERIA.map((g, i) => (
      <figure key={g.img} className={`lm-gal-item lm-gal-${i + 1}`}>
        <img src={g.img} alt={g.alt} loading="lazy" decoding="async" />
        <figcaption className="lm-gal-frase">{g.frase}</figcaption>
      </figure>
    ))}
  </div>
  <p className="lm-gal-desliza" aria-hidden="true">Desliza para ver más →</p>
</section>

{/* Las variantes de /google/* van sin calculadora: son landings cortas de un solo formulario. */}
{!variante && <SeccionCalculadora origen="Lomas del Mar" planes={PLANES_CALCULADORA} />}


<section id="el-proyecto" style={{"position":"relative","overflow":"hidden","background":"#1a3d1a","padding":"80px 20px"}}>
  
  <div style={{"position":"absolute","inset":"0","background":"url('https://images.unsplash.com/photo-1448375240586-882707db888b?w=1600&auto=format&fit=crop&q=80') center/cover no-repeat"}}></div>
  <div style={{"position":"absolute","inset":"0","background":"linear-gradient(160deg,rgba(10,22,12,.82) 0%,rgba(118,216,69,.08) 50%,rgba(50,83,102,.55) 100%)"}}></div>
  
  <div style={{"position":"absolute","top":"-120px","right":"-80px","width":"420px","height":"420px","background":"radial-gradient(circle,rgba(118,216,69,.07) 0%,transparent 70%)","borderRadius":"50%","pointerEvents":"none"}}></div>
  <div style={{"position":"absolute","bottom":"-80px","left":"-60px","width":"320px","height":"320px","background":"radial-gradient(circle,rgba(50,83,102,.15) 0%,transparent 70%)","borderRadius":"50%","pointerEvents":"none"}}></div>

  <div style={{"maxWidth":"1280px","margin":"0 auto","position":"relative","zIndex":"1"}}>
    
    <div style={{"textAlign":"center","marginBottom":"48px"}} data-animate="">
      <div style={{"display":"inline-flex","alignItems":"center","gap":"8px","marginBottom":"14px"}}>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#76d845,#4ba646)"}}></span>
        <span style={{"font":"600 12px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".12em"}}>Vista desde dron</span>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#4ba646,#76d845)"}}></span>
      </div>
      <h2 style={{"font":"800 clamp(1.8rem,3.5vw,2.8rem)/1.2 'Montserrat',sans-serif","color":"#fff","marginBottom":"12px"}}>Lomas del Mar</h2>
      <p className="m-ocultar" style={{"font":"400 15px/1.7 'Roboto',sans-serif","color":"rgba(255,255,255,.55)","maxWidth":"520px","margin":"0 auto"}}>Recorre el proyecto desde el aire. Toca para activar el sonido y explorar cada detalle del terreno.</p>
    </div>

    
    <div className="drone-grid" data-animate-stagger="">

      
      <div style={{"position":"relative","borderRadius":"20px","overflow":"hidden","background":"#071510","boxShadow":"0 20px 60px rgba(0,0,0,.5)","border":"2px solid rgba(118,216,69,.4)","aspectRatio":"16/9","cursor":"pointer"}} id="vcard-1">
        <video id="drone-1" src="/assets/minipie/video_terreno_1.webm" style={{"position":"absolute","inset":"0","width":"100%","height":"100%","objectFit":"cover","display":"block"}} muted loop playsInline preload="none"></video>
        
        <div style={{"position":"absolute","inset":"0","background":"linear-gradient(to top,rgba(10,21,32,.75) 0%,transparent 45%)","pointerEvents":"none"}}></div>
        
        <div style={{"position":"absolute","top":"16px","left":"16px","display":"flex","alignItems":"center","gap":"7px","background":"rgba(118,216,69,.2)","border":"1px solid rgba(118,216,69,.4)","backdropFilter":"blur(8px)","borderRadius":"100px","padding":"5px 12px"}}>
          <span style={{"width":"7px","height":"7px","background":"#76d845","borderRadius":"50%","display":"inline-block","animation":"pulseGreen 2s ease-in-out infinite"}}></span>
          <span style={{"font":"700 10px 'Montserrat',sans-serif","color":"#b8f07a","textTransform":"uppercase","letterSpacing":".08em"}}>Vista 1 · Dron</span>
        </div>
        
        <button id="mute-1" style={{"position":"absolute","top":"14px","right":"14px","width":"36px","height":"36px","background":"rgba(0,0,0,.5)","border":"1px solid rgba(255,255,255,.2)","backdropFilter":"blur(8px)","borderRadius":"50%","display":"flex","alignItems":"center","justifyContent":"center","cursor":"pointer","zIndex":"5","color":"#fff","transition":"background .2s"}}>
          <svg id="icon-mute-1" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M23 9l-6 6M17 9l6 6"></path></svg>
        </button>
        
        <div style={{"position":"absolute","bottom":"20px","left":"20px","right":"60px","pointerEvents":"none"}}>
          <div style={{"font":"700 18px 'Montserrat',sans-serif","color":"#fff","marginBottom":"3px"}}>Terreno Lomas del Mar</div>
          <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.6)"}}>El Tabo · Litoral Central · Vista panorámica</div>
        </div>
      </div>

      
      <div style={{"position":"relative","borderRadius":"20px","overflow":"hidden","background":"#071510","boxShadow":"0 20px 60px rgba(0,0,0,.5)","border":"2px solid rgba(118,216,69,.4)","aspectRatio":"16/9","cursor":"pointer"}} id="vcard-2">
        <video id="drone-2" src="/assets/minipie/video_terreno_2.webm" style={{"position":"absolute","inset":"0","width":"100%","height":"100%","objectFit":"cover","display":"block"}} muted loop playsInline preload="none"></video>
        
        <div style={{"position":"absolute","inset":"0","background":"linear-gradient(to top,rgba(10,21,32,.75) 0%,transparent 45%)","pointerEvents":"none"}}></div>
        
        <div style={{"position":"absolute","top":"16px","left":"16px","display":"flex","alignItems":"center","gap":"7px","background":"rgba(118,216,69,.2)","border":"1px solid rgba(118,216,69,.4)","backdropFilter":"blur(8px)","borderRadius":"100px","padding":"5px 12px"}}>
          <span style={{"width":"7px","height":"7px","background":"#76d845","borderRadius":"50%","display":"inline-block","animation":"pulseGreen 2s ease-in-out infinite"}}></span>
          <span style={{"font":"700 10px 'Montserrat',sans-serif","color":"#b8f07a","textTransform":"uppercase","letterSpacing":".08em"}}>Vista 2 · Dron</span>
        </div>
        
        <button id="mute-2" style={{"position":"absolute","top":"14px","right":"14px","width":"36px","height":"36px","background":"rgba(0,0,0,.5)","border":"1px solid rgba(255,255,255,.2)","backdropFilter":"blur(8px)","borderRadius":"50%","display":"flex","alignItems":"center","justifyContent":"center","cursor":"pointer","zIndex":"5","color":"#fff","transition":"background .2s"}}>
          <svg id="icon-mute-2" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M23 9l-6 6M17 9l6 6"></path></svg>
        </button>
        
        <div style={{"position":"absolute","bottom":"20px","left":"20px","right":"60px","pointerEvents":"none"}}>
          <div style={{"font":"700 18px 'Montserrat',sans-serif","color":"#fff","marginBottom":"3px"}}>Acceso y Urbanización</div>
          <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.6)"}}>El Tabo · Litoral Central · Vista aérea del proyecto</div>
        </div>
      </div>
    </div>

    {/* Solo celular: video de Lomas del Mar de la página de inicio (reemplaza los dos videos de dron). */}
    <div className="lm-video-movil">
      <video id="lomas-video-movil" muted loop playsInline preload="none" poster="/assets/homepage-v2/video-lomas-del-mar-poster.webp"></video>
      <div className="lm-video-movil-sombra"></div>
      <div className="lm-video-movil-texto">
        <div>Terreno Lomas del Mar</div>
        <div>El Tabo · Litoral Central · Vista panorámica</div>
      </div>
    </div>

    
    <div className="lm-proy-datos" style={{"display":"flex","flexWrap":"wrap","justifyContent":"center","gap":"40px","marginTop":"44px","paddingTop":"40px","borderTop":"1px solid rgba(255,255,255,.07)"}} data-animate="">
      <div style={{"textAlign":"center"}}>
        <div style={{"font":"800 clamp(1.4rem,2.5vw,2rem) 'Montserrat',sans-serif","color":"#76d845","marginBottom":"4px"}}>Terrenos 200m² y 390m²</div>
        <div style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.45)"}}>Dos opciones de terreno disponibles</div>
      </div>
      <div style={{"width":"1px","background":"rgba(255,255,255,.1)","alignSelf":"stretch"}}></div>
      <div style={{"textAlign":"center"}}>
        <div style={{"font":"800 28px 'Montserrat',sans-serif","color":"#76d845","marginBottom":"4px"}}>El Tabo</div>
        <div style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.45)"}}>Litoral Central</div>
      </div>
      <div style={{"width":"1px","background":"rgba(255,255,255,.1)","alignSelf":"stretch"}}></div>
      <div style={{"textAlign":"center"}}>
        <div style={{"font":"800 28px 'Montserrat',sans-serif","color":"#76d845","marginBottom":"4px"}}>Urbanizado</div>
        <div className="lm-proy-iconos">
          <span className="lm-sr">Agua · Luz · Portón</span>
          <span title="Agua" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3.5c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0c0-3.1 2.5-6.3 6-10.5z" /></svg></span>
          <span title="Luz" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z" /></svg></span>
          <span title="Portón" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21V8l9-4.5L21 8v13" /><path d="M7 21v-9h10v9M10 12v9M14 12v9" /></svg></span>
        </div>
      </div>
    </div>
  </div>
</section>


<section className="lm-lugares" style={{"position":"relative","padding":"80px 20px","overflow":"hidden","background":"#f4f6fc"}}>
  
  <div style={{"position":"absolute","top":"-80px","right":"-60px","width":"360px","height":"360px","background":"radial-gradient(circle,rgba(118,216,69,.12) 0%,transparent 70%)","borderRadius":"50%","pointerEvents":"none"}}></div>
  <div style={{"maxWidth":"1280px","margin":"0 auto","position":"relative","zIndex":"1"}}>
    
    <div style={{"textAlign":"center","marginBottom":"52px"}} data-animate="">
      <div style={{"display":"inline-flex","alignItems":"center","gap":"8px","marginBottom":"14px"}}>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#76d845,#4ba646)"}}></span>
        <span style={{"font":"600 12px 'Montserrat',sans-serif","color":"#4ba646","textTransform":"uppercase","letterSpacing":".12em"}}>Zona de alta plusvalía</span>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#4ba646,#76d845)"}}></span>
      </div>
      <h2 style={{"font":"800 clamp(1.8rem,3.5vw,2.6rem)/1.2 'Montserrat',sans-serif","color":"#1c2831","marginBottom":"12px"}}>Todo lo que te espera<br />a minutos de tu terreno</h2>
      <p className="m-ocultar" style={{"font":"400 15px/1.7 'Roboto',sans-serif","color":"#64748b","maxWidth":"520px","margin":"0 auto"}}>Lomas del Mar está en El Tabo, a 12 minutos de Isla Negra, rodeado de los destinos más icónicos del Litoral Central de Chile.</p>
    </div>

    
    <div className="lm-lugares-grid" data-animate-stagger="">
      {LUGARES.map((l) => {
        const girada = lugarAbierto === l.titulo
        return (
          <div
            key={l.titulo}
            className="lm-lugar"
            role="button"
            tabIndex={0}
            aria-pressed={girada}
            aria-label={`${l.titulo}: ${girada ? 'volver a la foto' : 'ver qué encontrarás'}`}
            onClick={() => girarLugar(l.titulo)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); girarLugar(l.titulo) } }}
          >
            <div className={`lm-lugar-flip${girada ? ' lm-girada' : ''}`}>
              {/* Cara frontal: la foto */}
              <div className="lm-lugar-cara" aria-hidden={girada}>
                <img src={l.img} loading="lazy" decoding="async" alt={l.alt} className="lm-lugar-img" />
                <div className="lm-lugar-grad"></div>
                <div className="lm-lugar-badge">📍 {l.min}</div>
                <div className="lm-lugar-mas" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                </div>
                <div className="lm-lugar-texto">
                  <div className="lm-lugar-cat">{l.cat}</div>
                  <div className="lm-lugar-titulo">{l.titulo}</div>
                  <div className="lm-lugar-desc">{l.desc}</div>
                </div>
              </div>
              {/* Reverso: qué encontrará el cliente en el lugar */}
              <div className="lm-lugar-cara lm-lugar-reverso" aria-hidden={!girada}>
                <div className="lm-rev-top">
                  <span className="lm-lugar-badge lm-rev-badge">📍 {l.min}</span>
                  <span className="lm-lugar-cat">{l.cat}</span>
                </div>
                <div className="lm-rev-titulo">{l.titulo}</div>
                <ul className="lm-rev-lista">
                  {l.info.map((t) => <li key={t}>{t}</li>)}
                </ul>
                <div className="lm-rev-hint">Toca para volver</div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
    <p className="lm-lugares-desliza" aria-hidden="true">Desliza para ver más lugares →</p>

    <div style={{"textAlign":"center","marginTop":"52px"}} data-animate="">
      <button onClick={toForm} className={`btn-destello ${BTN_NAVIDAD}`} style={{"background":"linear-gradient(135deg,#76d845,#4ba646)","color":"#fff","border":"none","padding":"16px 40px","borderRadius":"14px","font":"700 16px 'Montserrat',sans-serif","cursor":"pointer","boxShadow":"0 8px 32px rgba(118,216,69,.4)","letterSpacing":".02em"}}>
        Quiero mi terreno aquí →
      </button>
      <p className="m-ocultar" style={{"font":"400 12px 'Roboto',sans-serif","color":"#64748b","marginTop":"12px"}}>Todo esto a minutos de Lomas del Mar</p>
    </div>
  </div>
</section>


<section id="registro" style={{"position":"relative","background":"#0a1520","padding":"80px 20px","overflow":"hidden"}}>
  
  <div style={{"position":"absolute","inset":"0","background":"url('https://images.unsplash.com/photo-1439405326854-014607f694d7?w=1600&auto=format&fit=crop&q=80') center/cover no-repeat"}}></div>
  <div style={{"position":"absolute","inset":"0","background":"rgba(10,21,32,.60)"}}></div>
  

  <div style={{"maxWidth":"1280px","margin":"0 auto","position":"relative","zIndex":"1"}}>
    
    <div style={{"textAlign":"center","marginBottom":"44px"}}>
      <div style={{"display":"inline-flex","alignItems":"center","gap":"10px","background":"rgba(118,216,69,.15)","border":"1px solid rgba(118,216,69,.3)","borderRadius":"100px","padding":"6px 18px","marginBottom":"18px"}}>
        <span style={{"width":"8px","height":"8px","background":"#76d845","borderRadius":"50%","animation":"pulseGreen 2s ease-in-out infinite","display":"inline-block"}}></span>
        <span style={{"font":"600 12px 'Montserrat',sans-serif","color":"#4ba646","letterSpacing":".08em","textTransform":"uppercase"}}>Cotiza sin compromiso</span>
      </div>
      <h2 style={{"font":"800 clamp(1.8rem,4vw,2.8rem)/1.1 'Montserrat',sans-serif","color":"#fff","marginBottom":"14px"}}>Reserva tu terreno en Lomas del Mar</h2>
      <p className="m-ocultar" style={{"font":"400 15px/1.6 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","maxWidth":"480px","margin":"0 auto"}}>Completa el formulario y un asesor te contactará en menos de 24 horas para guiarte en el proceso.</p>

      {/* Aviso para quienes llegan por links antiguos de la promo Mini Pie. En /google no: nadie llega buscándola. */}
      {!variante && <div className="m-ocultar" style={{"maxWidth":"620px","margin":"28px auto 0","background":"rgba(255,255,255,.06)","border":"1px solid rgba(255,255,255,.14)","borderRadius":"16px","padding":"18px 22px","textAlign":"left","display":"flex","gap":"14px","alignItems":"flex-start"}}>
        <span style={{"fontSize":"20px","lineHeight":"1.2","flexShrink":"0"}}>📌</span>
        <div>
          <div style={{"font":"700 14px 'Montserrat',sans-serif","color":"#fff","marginBottom":"5px"}}>¿Llegaste buscando el Minipie?</div>
          <p style={{"font":"400 13px/1.65 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","margin":"0"}}>
            Volvió con la oferta de verano, solo en Lomas del Mar: pie de $1.500.000 para 200 m²
            y de $3.500.000 para 390 m², con cuotas desde $550.000.{' '}
            <a href="/verano/lomas-del-mar" style={{"color":"#76d845","fontWeight":"600"}}>Ver los planes del Minipie →</a>
          </p>
        </div>
      </div>}
    </div>

    
    <div className="form-2col">

      
      <div>
        {formVisible && (
      <div style={{"background":"rgba(255,255,255,.96)","backdropFilter":"blur(24px)","border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"24px","padding":"40px","boxShadow":"0 24px 64px rgba(0,0,0,.25)"}}>
        
        {terrenoSelected && (
          <div style={{"display":"flex","alignItems":"center","gap":"8px","background":"#eaf7d8","border":"1.5px solid #4ba646","borderRadius":"10px","padding":"10px 16px","marginBottom":"24px"}}>
            <span style={{"fontSize":"16px"}}>✅</span>
            <span style={{"font":"600 13px 'Montserrat',sans-serif","color":"#325366"}}>Terreno seleccionado: {vTerreno}</span>
            <button onClick={clearTerreno} style={{"marginLeft":"auto","background":"none","border":"none","color":"#6B7280","font":"400 12px 'Roboto',sans-serif","cursor":"pointer"}}>Cambiar</button>
          </div>
        )}

        <form onSubmit={onSubmit}>
          
          <div className="form-fields">
            
            <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
              <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933"}}>Nombre completo *</label>
              <input type="text" value={vNombre} onInput={onNombre} placeholder="Tu nombre y apellido" required style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%"}} />
            </div>
            
            <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
              <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933"}}>Correo electrónico *</label>
              <input type="email" value={vEmail} onInput={onEmail} placeholder="ejemplo@correo.com" required style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%"}} />
            </div>
            
            <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
              <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933"}}>Teléfono / WhatsApp *</label>
              <input type="tel" value={vTelefono} onInput={onTelefono} placeholder="+56 9 1234 5678" required style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%"}} />
            </div>
            
            {/* Región, ciudad y "cómo nos conociste" no van en /google: en Clarity
                la mitad de los que llegaban al formulario se iba ahí. */}
            {!variante && (<>
            <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
              <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933"}}>Región *</label>
              <select value={vRegion} onChange={onRegion} required style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%","appearance":"none","WebkitAppearance":"none"}}>
                <option value="">Selecciona tu región</option>
                <option value="Arica y Parinacota">Arica y Parinacota</option>
                <option value="Tarapacá">Tarapacá</option>
                <option value="Antofagasta">Antofagasta</option>
                <option value="Atacama">Atacama</option>
                <option value="Coquimbo">Coquimbo</option>
                <option value="Valparaíso">Valparaíso</option>
                <option value="Metropolitana">Región Metropolitana</option>
                <option value="O&apos;Higgins">Lib. Gral. B. O&apos;Higgins</option>
                <option value="Maule">Maule</option>
                <option value="Ñuble">Ñuble</option>
                <option value="Biobío">Biobío</option>
                <option value="Araucanía">La Araucanía</option>
                <option value="Los Ríos">Los Ríos</option>
                <option value="Los Lagos">Los Lagos</option>
                <option value="Aysén">Aysén</option>
                <option value="Magallanes">Magallanes y Antártica</option>
              </select>
            </div>
            
            <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
              <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933"}}>Ciudad *</label>
              <input type="text" value={vCiudad} onInput={onCiudad} placeholder="¿Desde dónde nos escribes?" required style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%"}} />
            </div>
            
            <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
              <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933"}}>¿Cómo nos conociste?</label>
              <select value={vComo} onChange={onComo} style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%","appearance":"none","WebkitAppearance":"none"}}>
                <option value="">Selecciona una opción</option>
                <option value="Instagram">Instagram</option>
                <option value="Facebook">Facebook</option>
                <option value="TikTok">TikTok</option>
                <option value="Recomendación">Recomendación de un amigo</option>
                <option value="Google">Google / Búsqueda web</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Otro">Otro</option>
              </select>
            </div>
            </>)}
          </div>

          
          <div style={{"marginBottom":"24px"}}>
            <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933","display":"block","marginBottom":"10px"}}>Terreno de interés *</label>
            <div className="terreno-btns">
              <button type="button" onClick={onTerreno200} style={{"background":t200SelectedBg,"border":t200SelectedBorder,"borderRadius":"12px","padding":"14px 16px","cursor":"pointer","transition":"all .2s","textAlign":"left","backdropFilter":"blur(8px)"}}>
                <div style={{"font":"700 16px 'Montserrat',sans-serif","color":t200SelectedColor,"marginBottom":"2px"}}>200 m²</div>
                <div style={{"font":"400 12px 'Roboto',sans-serif","color":"#6B7280"}}>Pie $5.500.000 · 56 cuotas desde $550K</div>
              </button>
              <button type="button" onClick={onTerreno390} style={{"background":t390SelectedBg,"border":t390SelectedBorder,"borderRadius":"12px","padding":"14px 16px","cursor":"pointer","transition":"all .2s","textAlign":"left","backdropFilter":"blur(8px)"}}>
                <div style={{"font":"700 16px 'Montserrat',sans-serif","color":t390SelectedColor,"marginBottom":"2px"}}>390 m² ✦</div>
                <div style={{"font":"400 12px 'Roboto',sans-serif","color":"#6B7280"}}>Pie $7.500.000 · 68 cuotas desde $550K</div>
              </button>
            </div>
          </div>

          
          <ConsentimientoFormulario consentimiento={consentimiento} style={{ marginBottom: 14 }} />

          <button type="submit" disabled={submitDisabled} className={`btn-destello ${BTN_NAVIDAD}`} style={{"width":"100%","background":"linear-gradient(135deg,#76d845,#4ba646)","color":"#fff","border":"none","padding":"16px","borderRadius":"14px","font":"700 16px 'Montserrat',sans-serif","cursor":"pointer","letterSpacing":".02em","boxShadow":"0 6px 24px rgba(75,166,70,.35)","transition":"all .25s"}}>
            {submitText}
          </button>

          
          {statusError && (
            <div style={{"marginTop":"14px","padding":"12px 16px","background":"#FEF2F2","border":"1px solid #FECACA","borderRadius":"10px","font":"400 13px 'Roboto',sans-serif","color":"#991B1B","textAlign":"center"}}>
              ❌ Hubo un error. Por favor inténtalo de nuevo.
            </div>
          )}

          <p style={{"textAlign":"center","marginTop":"14px","font":"400 12px 'Roboto',sans-serif","color":"#6B7280"}}>🔒 Tus datos están seguros · Sin spam · <a href="/privacidad/derechos" style={{ color: 'inherit' }}>Tus derechos</a></p>
        </form>
      </div>
    )}

    
    {successVisible && (
      <div style={{"background":"rgba(255,255,255,.97)","borderRadius":"24px","padding":"60px 40px","textAlign":"center","boxShadow":"0 24px 64px rgba(0,0,0,.25)","animation":"scaleIn .5s ease both"}}>
        <div style={{"width":"72px","height":"72px","background":"linear-gradient(135deg,#eaf7d8,#C8E6CB)","borderRadius":"50%","margin":"0 auto 20px","display":"flex","alignItems":"center","justifyContent":"center","fontSize":"32px"}}>✅</div>
        <h3 style={{"font":"800 26px 'Montserrat',sans-serif","color":"#1a2b3d","marginBottom":"10px"}}>¡Registro exitoso!</h3>
        <p style={{"font":"400 15px 'Roboto',sans-serif","color":"#64748B"}}>Un asesor te contactará en breve. Redirigiendo a /gracias...</p>
      </div>
      )}
      </div>

      
      <div>
        
        {/* Se quitó el video de urbanización de esta sección. */}

        
        <div style={{"background":"rgba(118,216,69,.15)","border":"1.5px solid rgba(118,216,69,.3)","borderRadius":"16px","padding":"20px 24px","display":"flex","alignItems":"center","gap":"16px","marginBottom":"16px"}}>
          <div style={{"font":"900 36px/1 'Montserrat',sans-serif","color":"#76d845"}}>+50%</div>
          <div>
            <div style={{"font":"700 14px 'Montserrat',sans-serif","color":"#fff","marginBottom":"2px"}}>de terrenos ya vendidos</div>
            <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Quedan lotes disponibles · Consulta por el tuyo</div>
          </div>
        </div>

        
        <button onClick={openPlan} style={{"width":"100%","background":"rgba(255,255,255,.08)","border":"1.5px solid rgba(255,255,255,.2)","color":"#fff","padding":"14px 20px","borderRadius":"14px","font":"700 14px 'Montserrat',sans-serif","cursor":"pointer","display":"flex","alignItems":"center","justifyContent":"center","gap":"10px","transition":"background .25s"}} >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="18" height="18" rx="2"></rect><polyline points="3 9 21 9"></polyline><path d="M9 21V9"></path></svg>
          Ver plano del proyecto →
        </button>
      </div>

    </div>
    
  </div>
</section>


<section id="testimonios" className="lm-testimonios" style={{"position":"relative","overflow":"hidden","background":"#f5f9f0","padding":"72px 0 0"}}>
  
  <div style={{"position":"absolute","top":"-100px","left":"-80px","width":"380px","height":"380px","background":"radial-gradient(circle,rgba(118,216,69,.1) 0%,transparent 70%)","borderRadius":"50%","pointerEvents":"none"}}></div>
  <div style={{"position":"absolute","top":"200px","right":"-100px","width":"340px","height":"340px","background":"radial-gradient(circle,rgba(50,83,102,.08) 0%,transparent 70%)","borderRadius":"50%","pointerEvents":"none"}}></div>

  <div style={{"maxWidth":"1160px","margin":"0 auto","padding":"0 20px","position":"relative","zIndex":"1"}}>
    
    <div style={{"textAlign":"center","marginBottom":"40px"}} data-animate="">
      <div style={{"display":"inline-flex","alignItems":"center","gap":"8px","marginBottom":"14px"}}>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#76d845,#4ba646)"}}></span>
        <span style={{"font":"600 12px 'Montserrat',sans-serif","color":"#4ba646","textTransform":"uppercase","letterSpacing":".12em"}}>Clientes felices</span>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#4ba646,#76d845)"}}></span>
      </div>
      <h2 style={{"font":"800 clamp(1.8rem,3.5vw,2.6rem)/1.2 'Montserrat',sans-serif","color":"#1a2b3d","marginBottom":"18px"}}>Lo que dicen nuestros clientes</h2>
      
      <div style={{"display":"inline-flex","alignItems":"center","gap":"14px","background":"#fff","border":"1px solid #e3ebe0","borderRadius":"100px","padding":"10px 24px","boxShadow":"0 6px 20px rgba(50,83,102,.08)"}}>
        <svg viewBox="0 0 24 24" width="24" height="24" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
        <div style={{"textAlign":"left","borderLeft":"1px solid #eee","paddingLeft":"14px"}}>
          <div style={{"font":"600 14px 'Montserrat',sans-serif","color":"#1a2b3d"}}>Reseñas reales de Google</div>
          <div style={{"font":"400 11px 'Roboto',sans-serif","color":"#94A3B8"}}>Lo que dicen nuestros clientes</div>
        </div>
      </div>
    </div>

    
    <div className="testimonio-featured" style={{"display":"grid","gridTemplateColumns":"1fr 1fr","gap":"24px","marginBottom":"24px"}} data-animate="">

      
      <div style={{"position":"relative","borderRadius":"22px","overflow":"hidden","background":"#0e1a24","boxShadow":"0 16px 48px rgba(14,26,36,.28)","minHeight":"420px"}}>
        <video id="testimonial-video" src="/assets/minipie/testimonio-video.mp4" playsInline preload="none" poster="/assets/minipie/testimonio-video-poster.webp" style={{"width":"100%","height":"100%","objectFit":"cover","display":"block","position":"absolute","inset":"0"}}></video>
        
        <div id="video-overlay" onClick={playTestimonial} style={{"position":"absolute","inset":"0","zIndex":"2","cursor":"pointer","display":"flex","flexDirection":"column","justifyContent":"flex-end","background":"linear-gradient(to top,rgba(14,26,36,.85) 0%,rgba(14,26,36,.1) 45%,rgba(14,26,36,.35) 100%)","transition":"opacity .4s ease"}}>
          
          <div style={{"position":"absolute","top":"50%","left":"50%","transform":"translate(-50%,-50%)","width":"72px","height":"72px","background":"rgba(118,216,69,.95)","borderRadius":"50%","display":"flex","alignItems":"center","justifyContent":"center","boxShadow":"0 8px 28px rgba(118,216,69,.5)"}}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="#fff" style={{"marginLeft":"4px"}}><path d="M8 5v14l11-7z"></path></svg>
          </div>
          
          <div style={{"position":"relative","padding":"24px","zIndex":"1"}}>
            <div style={{"display":"inline-flex","alignItems":"center","gap":"6px","background":"rgba(118,216,69,.2)","border":"1px solid rgba(118,216,69,.4)","borderRadius":"100px","padding":"4px 12px","marginBottom":"10px"}}>
              <span style={{"width":"7px","height":"7px","background":"#76d845","borderRadius":"50%","display":"inline-block"}}></span>
              <span style={{"font":"700 10px 'Montserrat',sans-serif","color":"#b8f07a","textTransform":"uppercase","letterSpacing":".08em"}}>Video testimonio</span>
            </div>
            <div style={{"font":"800 19px 'Montserrat',sans-serif","color":"#fff","lineHeight":"1.2","marginBottom":"4px"}}>Un cliente de Arena y Sol</div>
            <div style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.7)"}}>Su experiencia invirtiendo con Alimin · Toca para reproducir</div>
          </div>
        </div>
      </div>

      
      <div style={{"background":"linear-gradient(155deg,#325366 0%,#1a2b3d 100%)","borderRadius":"22px","padding":"36px","display":"flex","flexDirection":"column","justifyContent":"space-between","boxShadow":"0 16px 48px rgba(50,83,102,.25)","position":"relative","overflow":"hidden","border":"2px solid rgba(118,216,69,.4)"}}>
        <div style={{"position":"absolute","top":"24px","right":"28px","font":"900 90px 'Montserrat',serif","color":"rgba(118,216,69,.14)","lineHeight":"1"}}>&ldquo;</div>
        <div style={{"position":"relative","zIndex":"1"}}>
          <div style={{"display":"flex","alignItems":"center","gap":"10px","marginBottom":"18px"}}>
            <span style={{"color":"#FBBC04","fontSize":"15px","letterSpacing":"1px"}}>★★★★★</span>
            <span style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.5)"}}>Hace 50 semanas</span>
          </div>
          <p style={{"font":"400 17px/1.7 'Roboto',sans-serif","color":"#fff","marginBottom":"24px"}}>&ldquo;Excelente lugar, amo mi terreno aquí en El Tabo. Desde que invertí con ustedes mi vida mejoró radicalmente. Me costó mucho confiar pero me atreví a dar el primer paso y ahora estoy feliz. ¡Muchas gracias por esta oportunidad!&rdquo;</p>
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"12px","position":"relative","zIndex":"1"}}>
          <div style={{"width":"46px","height":"46px","borderRadius":"50%","background":"linear-gradient(135deg,#6ac28f,#4ba646)","display":"flex","alignItems":"center","justifyContent":"center","font":"700 16px 'Montserrat',sans-serif","color":"#fff","flexShrink":"0"}}>SU</div>
          <div style={{"flex":"1"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"6px"}}>
              <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#fff"}}>Sebastián Ullbrish</span>
              <svg viewBox="0 0 24 24" width="15" height="15" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
            </div>
            <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.5)"}}>2 opiniones · 18 fotos</div>
          </div>
        </div>
      </div>
    </div>

    
    <div className="testimonials-grid" style={{"paddingBottom":"64px"}} data-animate-stagger="">
      <div className="lm-reviews-track">
      <div className="gr-card lm-solo-movil" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
        <div style={{"display":"flex","alignItems":"center","gap":"12px","marginBottom":"14px"}}>
          <div style={{"width":"44px","height":"44px","borderRadius":"50%","background":"linear-gradient(135deg,#4ba646,#325366)","display":"flex","alignItems":"center","justifyContent":"center","font":"700 15px 'Montserrat',sans-serif","color":"#fff","flexShrink":"0"}}>SU</div>
          <div style={{"flex":"1","minWidth":"0"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"5px"}}><span style={{"font":"600 14px 'Montserrat',sans-serif","color":"#1a2b3d"}}>Sebastián Ullbrish</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div style={{"font":"400 11px 'Roboto',sans-serif","color":"#94A3B8"}}>2 opiniones · 18 fotos</div>
          </div>
          <svg viewBox="0 0 24 24" width="20" height="20" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"8px","marginBottom":"10px"}}><span style={{"color":"#FBBC04","fontSize":"15px","letterSpacing":"1px"}}>★★★★★</span><span style={{"font":"400 12px 'Roboto',sans-serif","color":"#94A3B8"}}>Hace 50 semanas</span></div>
        <p style={{"font":"400 14px/1.6 'Roboto',sans-serif","color":"#4B5563"}}>Excelente lugar, amo mi terreno aquí en El Tabo. Me costó confiar al principio, pero di el primer paso y hoy estoy feliz con mi inversión.</p>
      </div>


      
      <div className="gr-card" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
        <div style={{"display":"flex","alignItems":"center","gap":"12px","marginBottom":"14px"}}>
          <div style={{"width":"44px","height":"44px","borderRadius":"50%","background":"linear-gradient(135deg,#4ba646,#325366)","display":"flex","alignItems":"center","justifyContent":"center","font":"700 15px 'Montserrat',sans-serif","color":"#fff","flexShrink":"0"}}>LB</div>
          <div style={{"flex":"1","minWidth":"0"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"5px"}}><span style={{"font":"600 14px 'Montserrat',sans-serif","color":"#1a2b3d"}}>Liz Beth</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div style={{"font":"400 11px 'Roboto',sans-serif","color":"#94A3B8"}}>Local Guide · 14 opiniones</div>
          </div>
          <svg viewBox="0 0 24 24" width="20" height="20" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"8px","marginBottom":"10px"}}><span style={{"color":"#FBBC04","fontSize":"15px","letterSpacing":"1px"}}>★★★★★</span><span style={{"font":"400 12px 'Roboto',sans-serif","color":"#94A3B8"}}>Hace 16 semanas</span></div>
        <p style={{"font":"400 14px/1.6 'Roboto',sans-serif","color":"#4B5563"}}>Excelente experiencia. Trámite rápido, ágil y muy confiable. Todo fue claro y bien gestionado 😊</p>
      </div>

      
      <div className="gr-card" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
        <div style={{"display":"flex","alignItems":"center","gap":"12px","marginBottom":"14px"}}>
          <div style={{"width":"44px","height":"44px","borderRadius":"50%","background":"linear-gradient(135deg,#76d845,#4ba646)","display":"flex","alignItems":"center","justifyContent":"center","font":"700 15px 'Montserrat',sans-serif","color":"#fff","flexShrink":"0"}}>RC</div>
          <div style={{"flex":"1","minWidth":"0"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"5px"}}><span style={{"font":"600 14px 'Montserrat',sans-serif","color":"#1a2b3d"}}>Romina Cabrera</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div style={{"font":"400 11px 'Roboto',sans-serif","color":"#94A3B8"}}>2 opiniones · 11 fotos</div>
          </div>
          <svg viewBox="0 0 24 24" width="20" height="20" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"8px","marginBottom":"10px"}}><span style={{"color":"#FBBC04","fontSize":"15px","letterSpacing":"1px"}}>★★★★★</span><span style={{"font":"400 12px 'Roboto',sans-serif","color":"#94A3B8"}}>Hace 16 semanas</span></div>
        <p style={{"font":"400 14px/1.6 'Roboto',sans-serif","color":"#4B5563"}}>Excelente experiencia, la gestión fue rápida y eficaz, me tenían al tanto de todo. ¡Feliz con mi inversión!</p>
      </div>

      
      <div className="gr-card" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
        <div style={{"display":"flex","alignItems":"center","gap":"12px","marginBottom":"14px"}}>
          <div style={{"width":"44px","height":"44px","borderRadius":"50%","background":"linear-gradient(135deg,#325366,#6ac28f)","display":"flex","alignItems":"center","justifyContent":"center","font":"700 15px 'Montserrat',sans-serif","color":"#fff","flexShrink":"0"}}>AP</div>
          <div style={{"flex":"1","minWidth":"0"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"5px"}}><span style={{"font":"600 14px 'Montserrat',sans-serif","color":"#1a2b3d"}}>Álvaro Pinto</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div style={{"font":"400 11px 'Roboto',sans-serif","color":"#94A3B8"}}>2 opiniones</div>
          </div>
          <svg viewBox="0 0 24 24" width="20" height="20" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"8px","marginBottom":"10px"}}><span style={{"color":"#FBBC04","fontSize":"15px","letterSpacing":"1px"}}>★★★★★</span><span style={{"font":"400 12px 'Roboto',sans-serif","color":"#94A3B8"}}>Hace 16 semanas</span></div>
        <p style={{"font":"400 14px/1.6 'Roboto',sans-serif","color":"#4B5563"}}>Muy responsables, todo genial. La gestión fue fantástica y el terreno está en perfectas condiciones. ¡Los recomiendo!</p>
      </div>

      
      <div className="gr-card" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
        <div style={{"display":"flex","alignItems":"center","gap":"12px","marginBottom":"14px"}}>
          <div style={{"width":"44px","height":"44px","borderRadius":"50%","background":"linear-gradient(135deg,#4ba646,#76d845)","display":"flex","alignItems":"center","justifyContent":"center","font":"700 15px 'Montserrat',sans-serif","color":"#fff","flexShrink":"0"}}>RB</div>
          <div style={{"flex":"1","minWidth":"0"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"5px"}}><span style={{"font":"600 14px 'Montserrat',sans-serif","color":"#1a2b3d"}}>Reina Barrios</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div style={{"font":"400 11px 'Roboto',sans-serif","color":"#94A3B8"}}>Local Guide · 16 opiniones</div>
          </div>
          <svg viewBox="0 0 24 24" width="20" height="20" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"8px","marginBottom":"10px"}}><span style={{"color":"#FBBC04","fontSize":"15px","letterSpacing":"1px"}}>★★★★★</span><span style={{"font":"400 12px 'Roboto',sans-serif","color":"#94A3B8"}}>Hace 3 meses</span></div>
        <p style={{"font":"400 14px/1.6 'Roboto',sans-serif","color":"#4B5563"}}>Muy buenos los proyectos, cerca al centro del Tabo, opciones de pago y fácil de llegar.</p>
      </div>
      {/* Copia para el loop del cintillo en celular */}
      <div aria-hidden="true" className="lm-dup gr-card lm-solo-movil" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
        <div style={{"display":"flex","alignItems":"center","gap":"12px","marginBottom":"14px"}}>
          <div style={{"width":"44px","height":"44px","borderRadius":"50%","background":"linear-gradient(135deg,#4ba646,#325366)","display":"flex","alignItems":"center","justifyContent":"center","font":"700 15px 'Montserrat',sans-serif","color":"#fff","flexShrink":"0"}}>SU</div>
          <div style={{"flex":"1","minWidth":"0"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"5px"}}><span style={{"font":"600 14px 'Montserrat',sans-serif","color":"#1a2b3d"}}>Sebastián Ullbrish</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div style={{"font":"400 11px 'Roboto',sans-serif","color":"#94A3B8"}}>2 opiniones · 18 fotos</div>
          </div>
          <svg viewBox="0 0 24 24" width="20" height="20" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"8px","marginBottom":"10px"}}><span style={{"color":"#FBBC04","fontSize":"15px","letterSpacing":"1px"}}>★★★★★</span><span style={{"font":"400 12px 'Roboto',sans-serif","color":"#94A3B8"}}>Hace 50 semanas</span></div>
        <p style={{"font":"400 14px/1.6 'Roboto',sans-serif","color":"#4B5563"}}>Excelente lugar, amo mi terreno aquí en El Tabo. Me costó confiar al principio, pero di el primer paso y hoy estoy feliz con mi inversión.</p>
      </div>


      
      <div aria-hidden="true" className="lm-dup gr-card" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
        <div style={{"display":"flex","alignItems":"center","gap":"12px","marginBottom":"14px"}}>
          <div style={{"width":"44px","height":"44px","borderRadius":"50%","background":"linear-gradient(135deg,#4ba646,#325366)","display":"flex","alignItems":"center","justifyContent":"center","font":"700 15px 'Montserrat',sans-serif","color":"#fff","flexShrink":"0"}}>LB</div>
          <div style={{"flex":"1","minWidth":"0"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"5px"}}><span style={{"font":"600 14px 'Montserrat',sans-serif","color":"#1a2b3d"}}>Liz Beth</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div style={{"font":"400 11px 'Roboto',sans-serif","color":"#94A3B8"}}>Local Guide · 14 opiniones</div>
          </div>
          <svg viewBox="0 0 24 24" width="20" height="20" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"8px","marginBottom":"10px"}}><span style={{"color":"#FBBC04","fontSize":"15px","letterSpacing":"1px"}}>★★★★★</span><span style={{"font":"400 12px 'Roboto',sans-serif","color":"#94A3B8"}}>Hace 16 semanas</span></div>
        <p style={{"font":"400 14px/1.6 'Roboto',sans-serif","color":"#4B5563"}}>Excelente experiencia. Trámite rápido, ágil y muy confiable. Todo fue claro y bien gestionado 😊</p>
      </div>

      
      <div aria-hidden="true" className="lm-dup gr-card" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
        <div style={{"display":"flex","alignItems":"center","gap":"12px","marginBottom":"14px"}}>
          <div style={{"width":"44px","height":"44px","borderRadius":"50%","background":"linear-gradient(135deg,#76d845,#4ba646)","display":"flex","alignItems":"center","justifyContent":"center","font":"700 15px 'Montserrat',sans-serif","color":"#fff","flexShrink":"0"}}>RC</div>
          <div style={{"flex":"1","minWidth":"0"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"5px"}}><span style={{"font":"600 14px 'Montserrat',sans-serif","color":"#1a2b3d"}}>Romina Cabrera</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div style={{"font":"400 11px 'Roboto',sans-serif","color":"#94A3B8"}}>2 opiniones · 11 fotos</div>
          </div>
          <svg viewBox="0 0 24 24" width="20" height="20" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"8px","marginBottom":"10px"}}><span style={{"color":"#FBBC04","fontSize":"15px","letterSpacing":"1px"}}>★★★★★</span><span style={{"font":"400 12px 'Roboto',sans-serif","color":"#94A3B8"}}>Hace 16 semanas</span></div>
        <p style={{"font":"400 14px/1.6 'Roboto',sans-serif","color":"#4B5563"}}>Excelente experiencia, la gestión fue rápida y eficaz, me tenían al tanto de todo. ¡Feliz con mi inversión!</p>
      </div>

      
      <div aria-hidden="true" className="lm-dup gr-card" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
        <div style={{"display":"flex","alignItems":"center","gap":"12px","marginBottom":"14px"}}>
          <div style={{"width":"44px","height":"44px","borderRadius":"50%","background":"linear-gradient(135deg,#325366,#6ac28f)","display":"flex","alignItems":"center","justifyContent":"center","font":"700 15px 'Montserrat',sans-serif","color":"#fff","flexShrink":"0"}}>AP</div>
          <div style={{"flex":"1","minWidth":"0"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"5px"}}><span style={{"font":"600 14px 'Montserrat',sans-serif","color":"#1a2b3d"}}>Álvaro Pinto</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div style={{"font":"400 11px 'Roboto',sans-serif","color":"#94A3B8"}}>2 opiniones</div>
          </div>
          <svg viewBox="0 0 24 24" width="20" height="20" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"8px","marginBottom":"10px"}}><span style={{"color":"#FBBC04","fontSize":"15px","letterSpacing":"1px"}}>★★★★★</span><span style={{"font":"400 12px 'Roboto',sans-serif","color":"#94A3B8"}}>Hace 16 semanas</span></div>
        <p style={{"font":"400 14px/1.6 'Roboto',sans-serif","color":"#4B5563"}}>Muy responsables, todo genial. La gestión fue fantástica y el terreno está en perfectas condiciones. ¡Los recomiendo!</p>
      </div>

      
      <div aria-hidden="true" className="lm-dup gr-card" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
        <div style={{"display":"flex","alignItems":"center","gap":"12px","marginBottom":"14px"}}>
          <div style={{"width":"44px","height":"44px","borderRadius":"50%","background":"linear-gradient(135deg,#4ba646,#76d845)","display":"flex","alignItems":"center","justifyContent":"center","font":"700 15px 'Montserrat',sans-serif","color":"#fff","flexShrink":"0"}}>RB</div>
          <div style={{"flex":"1","minWidth":"0"}}>
            <div style={{"display":"flex","alignItems":"center","gap":"5px"}}><span style={{"font":"600 14px 'Montserrat',sans-serif","color":"#1a2b3d"}}>Reina Barrios</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div style={{"font":"400 11px 'Roboto',sans-serif","color":"#94A3B8"}}>Local Guide · 16 opiniones</div>
          </div>
          <svg viewBox="0 0 24 24" width="20" height="20" style={{"flexShrink":"0"}}><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"></path><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"></path><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"></path><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"></path></svg>
        </div>
        <div style={{"display":"flex","alignItems":"center","gap":"8px","marginBottom":"10px"}}><span style={{"color":"#FBBC04","fontSize":"15px","letterSpacing":"1px"}}>★★★★★</span><span style={{"font":"400 12px 'Roboto',sans-serif","color":"#94A3B8"}}>Hace 3 meses</span></div>
        <p style={{"font":"400 14px/1.6 'Roboto',sans-serif","color":"#4B5563"}}>Muy buenos los proyectos, cerca al centro del Tabo, opciones de pago y fácil de llegar.</p>
      </div>
      </div>
    </div>
  </div>

  
  <div style={{"position":"relative","overflow":"hidden","background":"#edf7e0","padding":"48px 0 56px"}}>
    
    <div style={{"position":"absolute","inset":"0","background":"linear-gradient(160deg,#edf7e0 0%,#f2fce8 50%,#e4f5d4 100%)"}}></div>
    <div style={{"position":"relative","zIndex":"1","textAlign":"center","marginBottom":"28px","padding":"0 20px"}}>
      <h3 style={{"font":"800 clamp(1.4rem,3vw,2rem) 'Montserrat',sans-serif","color":"#1a2b1a"}}>Nuestros nuevos clientes en Lomas del Mar</h3>
    </div>
    <div id="client-marquee" style={{"position":"relative","zIndex":"1","overflow":"hidden","width":"100%","WebkitMaskImage":"linear-gradient(to right,transparent,#000 6%,#000 94%,transparent)","maskImage":"linear-gradient(to right,transparent,#000 6%,#000 94%,transparent)"}}>
      <div className="marquee-track" style={{"display":"flex","gap":"18px","width":"max-content","animation":"marqueeScroll 38s linear infinite","padding":"0 9px"}}>
        <img className="client-shot" src="/assets/minipie/testimonio-1.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-2.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-3.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-4.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-5.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-6.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-1.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-2.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-3.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-4.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-5.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-6.webp" loading="lazy" decoding="async" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
      </div>
    </div>
  </div>
</section>





{planVisible && (
  <div onClick={closePlan} style={{"position":"fixed","inset":"0","zIndex":"9999","background":"rgba(0,0,0,.88)","display":"flex","alignItems":"center","justifyContent":"center","padding":"20px","cursor":"zoom-out"}}>
    <div onClick={stopProp} style={{"position":"relative","maxWidth":"1100px","width":"100%","cursor":"default"}}>
      <img src="/assets/minipie/plano-loteo-v2.webp" decoding="async" alt="Plano Lomas del Mar" style={{"width":"100%","borderRadius":"16px","display":"block","boxShadow":"0 32px 80px rgba(0,0,0,.6)"}} />
      <button onClick={closePlan} style={{"position":"absolute","top":"-14px","right":"-14px","width":"40px","height":"40px","background":"#76d845","border":"none","borderRadius":"50%","cursor":"pointer","display":"flex","alignItems":"center","justifyContent":"center","font":"700 20px 'Montserrat',sans-serif","color":"#fff","boxShadow":"0 4px 16px rgba(0,0,0,.4)"}}>×</button>
      <div style={{"textAlign":"center","marginTop":"14px","font":"600 13px 'Montserrat',sans-serif","color":"rgba(255,255,255,.6)"}}>Plano del proyecto · Lomas del Mar · El Tabo · Toca fuera para cerrar</div>
    </div>
  </div>
)}


<section style={{"position":"relative","background":"#25333e","padding":"64px 20px 0","overflow":"hidden"}}>
  <div style={{"position":"absolute","inset":"0","background":"url('/assets/minipie/costa-fondo.webp') center/cover no-repeat"}}></div>
  <div style={{"position":"absolute","inset":"0","background":"linear-gradient(160deg,rgba(10,21,32,.72) 0%,rgba(12,28,44,.60) 50%,rgba(10,21,32,.72) 100%)"}}></div>
  <div style={{"maxWidth":"1160px","margin":"0 auto","position":"relative","zIndex":"1"}}>
    <div style={{"textAlign":"center","marginBottom":"36px"}} data-animate="">
      <div style={{"display":"inline-flex","alignItems":"center","gap":"8px","marginBottom":"12px"}}>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#76d845,#4ba646)"}}></span>
        <span style={{"font":"600 12px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".12em"}}>Dónde estamos</span>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#4ba646,#76d845)"}}></span>
      </div>
      <h2 style={{"font":"800 clamp(1.6rem,3vw,2.2rem)/1.2 'Montserrat',sans-serif","color":"#fff","marginBottom":"8px"}}>Lomas del Mar · El Tabo</h2>
      <p style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.45)"}}>📍 Litoral Central · Región de Valparaíso · 1 hora de Santiago</p>
    </div>
    <div style={{"borderRadius":"20px","overflow":"hidden","border":"2px solid rgba(118,216,69,.4)","boxShadow":"0 16px 48px rgba(0,0,0,.5)"}}>
      <iframe
        src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3328.7!2d-71.6181184!3d-33.4617574!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x966215007f8800b9%3A0x952d8553bda618e5!2sLomas%20Del%20Mar%20-%20Alimin!5e1!3m2!1ses!2scl!4v1719000000000"
        width="100%"
        height="480"
        style={{"border":"0","display":"block"}}
        allowFullScreen
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        title="Lomas del Mar - Alimin · El Tabo, Litoral Central"
      ></iframe>
    </div>
    <div style={{"display":"flex","flexWrap":"wrap","justifyContent":"center","gap":"24px","padding":"28px 0 64px"}}>
      <div style={{"display":"flex","alignItems":"center","gap":"8px","font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>
        <span style={{"color":"#76d845","fontSize":"15px"}}>🚗</span> 1 hora desde Santiago por Ruta 78
      </div>
      <div style={{"display":"flex","alignItems":"center","gap":"8px","font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>
        <span style={{"color":"#76d845","fontSize":"15px"}}>🏖</span> 10 min a playa El Tabo
      </div>
      <div style={{"display":"flex","alignItems":"center","gap":"8px","font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>
        <span style={{"color":"#76d845","fontSize":"15px"}}>🌲</span> Zona residencial tranquila
      </div>
      <div style={{"display":"flex","alignItems":"center","gap":"8px","font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>
        <span style={{"color":"#76d845","fontSize":"15px"}}>📈</span> Alta plusvalía del litoral central
      </div>
    </div>
  </div>
</section>


<section style={{"background":"#eef0ef","padding":"72px 20px"}}>
  <div style={{"maxWidth":"720px","margin":"0 auto"}}>
    <div style={{"textAlign":"center","marginBottom":"44px"}} data-animate="">
      <div style={{"display":"inline-flex","alignItems":"center","gap":"8px","marginBottom":"14px"}}>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#76d845,#4ba646)"}}></span>
        <span style={{"font":"600 12px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".12em"}}>Preguntas frecuentes</span>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#4ba646,#76d845)"}}></span>
      </div>
      <h2 style={{"font":"800 clamp(1.8rem,3.5vw,2.6rem)/1.2 'Montserrat',sans-serif","color":"#1a2b3d"}}>¿Tienes dudas?</h2>
    </div>
    <div style={{"display":"flex","flexDirection":"column","gap":"8px"}} data-animate-stagger="">
      
      <div hidden={!!variante} style={{"background":faq0bg,"borderRadius":"14px","border":"1.5px solid #e0eecc","overflow":"hidden","transition":"background .25s"}}>
        <button onClick={toggleFaq0} style={{"width":"100%","display":"flex","justifyContent":"space-between","alignItems":"center","padding":"18px 22px","background":"none","border":"none","cursor":"pointer","textAlign":"left","gap":"12px"}}>
          <span style={{"font":"600 15px 'Montserrat',sans-serif","color":"#1a2b3d"}}>¿Volvió el Minipie?</span>
          <span style={{"font":"700 22px 'Montserrat',sans-serif","color":"#4ba646","flexShrink":"0","transition":"transform .3s"}}>{faq0icon}</span>
        </button>
        <div style={{"maxHeight":faq0h,"overflow":"hidden","transition":"max-height .35s cubic-bezier(.16,1,.3,1)"}}>
          <p style={{"padding":"0 22px 18px","font":"400 14px/1.7 'Roboto',sans-serif","color":"#4B5563"}}>Sí. El Minipie volvió con la oferta de verano y es solo para Lomas del Mar: en 200 m² pagas $1.500.000 de pie y 71 cuotas desde $550.000, y en 390 m² pagas $3.500.000 de pie y 81 cuotas desde $550.000. También puedes comprar con pie normal: $5.500.000 para 200 m² y $7.500.000 para 390 m², con financiamiento directo Alimin.</p>
        </div>
      </div>
      
      <div style={{"background":faq1bg,"borderRadius":"14px","border":"1.5px solid #e0eecc","overflow":"hidden","transition":"background .25s"}}>
        <button onClick={toggleFaq1} style={{"width":"100%","display":"flex","justifyContent":"space-between","alignItems":"center","padding":"18px 22px","background":"none","border":"none","cursor":"pointer","textAlign":"left","gap":"12px"}}>
          <span style={{"font":"600 15px 'Montserrat',sans-serif","color":"#1a2b3d"}}>¿Cómo funciona el financiamiento?</span>
          <span style={{"font":"700 22px 'Montserrat',sans-serif","color":"#4ba646","flexShrink":"0"}}>{faq1icon}</span>
        </button>
        <div style={{"maxHeight":faq1h,"overflow":"hidden","transition":"max-height .35s cubic-bezier(.16,1,.3,1)"}}>
          <p style={{"padding":"0 22px 18px","font":"400 14px/1.7 'Roboto',sans-serif","color":"#4B5563"}}>Pagas el pie inicial y el saldo se financia directamente con Alimin. Sin banco, sin aval. El saldo se paga en cuotas mensuales desde $550.000: 56 cuotas para 200 m² y 68 cuotas para 390 m². La cuota se ajusta una vez al año según la tabla del contrato.</p>
        </div>
      </div>
      
      <div style={{"background":faq2bg,"borderRadius":"14px","border":"1.5px solid #e0eecc","overflow":"hidden","transition":"background .25s"}}>
        <button onClick={toggleFaq2} style={{"width":"100%","display":"flex","justifyContent":"space-between","alignItems":"center","padding":"18px 22px","background":"none","border":"none","cursor":"pointer","textAlign":"left","gap":"12px"}}>
          <span style={{"font":"600 15px 'Montserrat',sans-serif","color":"#1a2b3d"}}>¿Puedo comprar sin historial crediticio?</span>
          <span style={{"font":"700 22px 'Montserrat',sans-serif","color":"#4ba646","flexShrink":"0"}}>{faq2icon}</span>
        </button>
        <div style={{"maxHeight":faq2h,"overflow":"hidden","transition":"max-height .35s cubic-bezier(.16,1,.3,1)"}}>
          <p style={{"padding":"0 22px 18px","font":"400 14px/1.7 'Roboto',sans-serif","color":"#4B5563"}}>Sí. El financiamiento es directo con Alimin, sin evaluación bancaria. No importa si tienes DICOM u otro historial crediticio complejo. Nuestro equipo evalúa cada caso de forma personalizada para encontrar la solución ideal.</p>
        </div>
      </div>
      
      <div style={{"background":faq3bg,"borderRadius":"14px","border":"1.5px solid #e0eecc","overflow":"hidden","transition":"background .25s"}}>
        <button onClick={toggleFaq3} style={{"width":"100%","display":"flex","justifyContent":"space-between","alignItems":"center","padding":"18px 22px","background":"none","border":"none","cursor":"pointer","textAlign":"left","gap":"12px"}}>
          <span style={{"font":"600 15px 'Montserrat',sans-serif","color":"#1a2b3d"}}>¿Qué incluye la urbanización de Lomas del Mar?</span>
          <span style={{"font":"700 22px 'Montserrat',sans-serif","color":"#4ba646","flexShrink":"0"}}>{faq3icon}</span>
        </button>
        <div style={{"maxHeight":faq3h,"overflow":"hidden","transition":"max-height .35s cubic-bezier(.16,1,.3,1)"}}>
          <p style={{"padding":"0 22px 18px","font":"400 14px/1.7 'Roboto',sans-serif","color":"#4B5563"}}>Cada terreno incluye: rol propio inscrito en el Conservador de Bienes Raíces, agua potable certificada por SEREMI de Salud, empalme eléctrico en el frontis del lote, portón automático de acceso y calle interior pavimentada.</p>
        </div>
      </div>
      
      <div style={{"background":faq4bg,"borderRadius":"14px","border":"1.5px solid #e0eecc","overflow":"hidden","transition":"background .25s"}}>
        <button onClick={toggleFaq4} style={{"width":"100%","display":"flex","justifyContent":"space-between","alignItems":"center","padding":"18px 22px","background":"none","border":"none","cursor":"pointer","textAlign":"left","gap":"12px"}}>
          <span style={{"font":"600 15px 'Montserrat',sans-serif","color":"#1a2b3d"}}>¿Puedo visitar el terreno antes de comprar?</span>
          <span style={{"font":"700 22px 'Montserrat',sans-serif","color":"#4ba646","flexShrink":"0"}}>{faq4icon}</span>
        </button>
        <div style={{"maxHeight":faq4h,"overflow":"hidden","transition":"max-height .35s cubic-bezier(.16,1,.3,1)"}}>
          <p style={{"padding":"0 22px 18px","font":"400 14px/1.7 'Roboto',sans-serif","color":"#4B5563"}}>¡Por supuesto! Coordinamos visitas guiadas con nuestro equipo de asesores. Puedes ver el proyecto en persona y elegir tu lote favorito. Solo regístrate y uno de nuestros asesores te agenda la visita.</p>
        </div>
      </div>
    </div>
  </div>
</section>


<section style={{"position":"relative","overflow":"hidden","background":"#25333e","padding":"72px 20px"}}>
  
  <div style={{"position":"absolute","inset":"0","background":"url('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1600&auto=format&fit=crop&q=80') center/cover no-repeat"}}></div>
  
  <div style={{"maxWidth":"1160px","margin":"0 auto","position":"relative","zIndex":"1"}}>
    <div style={{"textAlign":"center","marginBottom":"44px"}} data-animate="">
      <div style={{"display":"inline-flex","alignItems":"center","gap":"8px","marginBottom":"14px"}}>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#76d845,#4ba646)"}}></span>
        <span style={{"font":"600 12px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".12em"}}>Equipo comercial</span>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#4ba646,#76d845)"}}></span>
      </div>
      <h2 style={{"font":"800 clamp(1.8rem,3.5vw,2.6rem)/1.2 'Montserrat',sans-serif","color":"#fff","marginBottom":"12px"}}>Habla con un asesor ahora</h2>
      <p className="m-ocultar" style={{"font":"400 15px 'Roboto',sans-serif","color":"rgba(255,255,255,.5)","maxWidth":"480px","margin":"0 auto"}}>Contáctanos directamente por WhatsApp. Respondemos en minutos.</p>
    </div>
    <div className="advisors-grid" data-animate-stagger="">

      
      <div style={{"background":"rgba(255,255,255,.06)","border":"1px solid rgba(255,255,255,.12)","borderRadius":"22px","overflow":"hidden","transition":"all .3s"}} >
        
        <div style={{"position":"relative","height":"360px","overflow":"hidden"}}>
          <img src="/assets/minipie/Marcela.webp" loading="lazy" decoding="async" alt="Marcela Escobar" style={{"width":"100%","height":"100%","objectFit":"contain","objectPosition":"center bottom","display":"block","background":"#0a1a26"}} />
          <div style={{"position":"absolute","inset":"0","background":"linear-gradient(to top,rgba(14,26,36,.92) 0%,rgba(14,26,36,.1) 55%,transparent 100%)"}}></div>
          <div style={{"position":"absolute","bottom":"20px","left":"22px"}}>
            <div style={{"font":"600 10px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".1em","marginBottom":"4px"}}>Asesora inmobiliaria</div>
            <div style={{"font":"800 22px 'Montserrat',sans-serif","color":"#fff"}}>Marcela Escobar</div>
          </div>
        </div>
        
        <div style={{"padding":"22px"}}>
          <p className="m-ocultar" style={{"font":"400 13px/1.6 'Roboto',sans-serif","color":"rgba(255,255,255,.55)","marginBottom":"16px"}}>Te asesora con soluciones rápidas y transparentes para asegurar tu inversión en Lomas del Mar.</p>
          <div style={{"display":"flex","alignItems":"center","gap":"7px","marginBottom":"16px"}}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#76d845" strokeWidth="2.5" strokeLinecap="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13.6 19.79 19.79 0 0 1 1.62 5a2 2 0 0 1 1.99-2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 10.09"></path></svg>
            <span style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.45)"}}>+56 9 5665 4833</span>
          </div>
          <a href="https://wa.me/56956654833?text=Hola%20Marcela%2C%20vengo%20de%20la%20web%20y%20quiero%20informaci%C3%B3n%20sobre%20los%20terrenos%20%F0%9F%8C%B2%20de%20Lomas%20del%20Mar" target="_blank" rel="noopener noreferrer" style={{"display":"flex","alignItems":"center","justifyContent":"center","gap":"8px","width":"100%","background":"linear-gradient(135deg,#25D366,#1aad54)","color":"#fff","padding":"13px","borderRadius":"12px","font":"700 14px 'Montserrat',sans-serif","boxShadow":"0 4px 16px rgba(37,211,102,.3)","transition":"all .25s"}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"></path></svg>
            WhatsApp con Marcela
          </a>
        </div>
      </div>

      
      <div style={{"background":"rgba(255,255,255,.06)","border":"1px solid rgba(255,255,255,.12)","borderRadius":"22px","overflow":"hidden","transition":"all .3s"}} >
        
        <div style={{"position":"relative","height":"360px","overflow":"hidden"}}>
          <img src="/assets/minipie/Orlando.webp" loading="lazy" decoding="async" alt="Orlando Costa" style={{"width":"100%","height":"100%","objectFit":"contain","objectPosition":"center bottom","display":"block","background":"#0a1a26"}} />
          <div style={{"position":"absolute","inset":"0","background":"linear-gradient(to top,rgba(14,26,36,.92) 0%,rgba(14,26,36,.1) 55%,transparent 100%)"}}></div>
          <div style={{"position":"absolute","bottom":"20px","left":"22px"}}>
            <div style={{"font":"600 10px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".1em","marginBottom":"4px"}}>Asesor inmobiliario</div>
            <div style={{"font":"800 22px 'Montserrat',sans-serif","color":"#fff"}}>Orlando Costa</div>
          </div>
        </div>
        
        <div style={{"padding":"22px"}}>
          <p className="m-ocultar" style={{"font":"400 13px/1.6 'Roboto',sans-serif","color":"rgba(255,255,255,.55)","marginBottom":"16px"}}>Te acompaña paso a paso para encontrar el lote ideal para tu familia en Lomas del Mar.</p>
          <div style={{"display":"flex","alignItems":"center","gap":"7px","marginBottom":"16px"}}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#76d845" strokeWidth="2.5" strokeLinecap="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13.6 19.79 19.79 0 0 1 1.62 5a2 2 0 0 1 1.99-2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 10.09"></path></svg>
            <span style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.45)"}}>+56 9 7307 7128</span>
          </div>
          <a href="https://wa.me/56973077128?text=Hola%20Orlando%2C%20vengo%20de%20la%20web%20y%20quiero%20informaci%C3%B3n%20sobre%20los%20terrenos%20%F0%9F%8C%B2%20de%20Lomas%20del%20Mar" target="_blank" rel="noopener noreferrer" style={{"display":"flex","alignItems":"center","justifyContent":"center","gap":"8px","width":"100%","background":"linear-gradient(135deg,#25D366,#1aad54)","color":"#fff","padding":"13px","borderRadius":"12px","font":"700 14px 'Montserrat',sans-serif","boxShadow":"0 4px 16px rgba(37,211,102,.3)","transition":"all .25s"}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"></path></svg>
            WhatsApp con Orlando
          </a>
        </div>
      </div>
    </div>

</div></section>


<HorizonteNavidad />
<footer style={{"background":"#4ba646","padding":"48px 20px 36px","borderTop":"2px solid rgba(255,255,255,.15)"}}>
  <div className="footer-inner" style={{"maxWidth":"1160px","margin":"0 auto"}}>
    
    <div className="footer-top">
      
      <div style={{"display":"flex","alignItems":"center","gap":"14px"}}>
        <img src="/assets/minipie/favicon (1).png" alt="Alimin" style={{"width":"54px","height":"54px","objectFit":"contain","display":"block"}} />
        <div>
          <div style={{"font":"900 28px/1 'Montserrat',sans-serif","color":"#fff","letterSpacing":"-.02em"}}>ALIMIN</div>
          <div style={{"font":"700 12px 'Roboto',sans-serif","color":"#0a2a0a","marginTop":"3px"}}>Inmobiliaria SpA</div>
          <div style={{"font":"600 11px 'Roboto',sans-serif","color":"rgba(255,255,255,.9)","marginTop":"1px"}}>Litoral Central, Chile</div>
        </div>
      </div>
      
      <div style={{"display":"flex","flexDirection":"column","gap":"14px"}}>
        <div style={{"display":"flex","alignItems":"center","gap":"9px"}}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#76d845" strokeWidth="2" strokeLinecap="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
          <a href="mailto:bienesraices@aliminspa.cl" style={{"font":"700 14px 'Roboto',sans-serif","color":"#fff","textDecoration":"none"}}>bienesraices@aliminspa.cl</a>
        </div>
        
        <div style={{"display":"flex","gap":"12px","alignItems":"center"}}>
          <span style={{"font":"700 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.9)"}}>Síguenos:</span>
          <a href="https://www.instagram.com/aliminspa" target="_blank" rel="noopener" style={{"width":"36px","height":"36px","background":"rgba(255,255,255,.08)","border":"1px solid rgba(255,255,255,.12)","borderRadius":"10px","display":"flex","alignItems":"center","justifyContent":"center","color":"#fff","transition":"background .2s"}} >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="2" y="2" width="20" height="20" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"></circle></svg>
          </a>
          <a href="https://www.facebook.com/aliminspa" target="_blank" rel="noopener" style={{"width":"36px","height":"36px","background":"rgba(255,255,255,.08)","border":"1px solid rgba(255,255,255,.12)","borderRadius":"10px","display":"flex","alignItems":"center","justifyContent":"center","color":"#fff","transition":"background .2s"}} >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg>
          </a>
          <a href="https://www.tiktok.com/@aliminspa" target="_blank" rel="noopener" style={{"width":"36px","height":"36px","background":"rgba(255,255,255,.08)","border":"1px solid rgba(255,255,255,.12)","borderRadius":"10px","display":"flex","alignItems":"center","justifyContent":"center","color":"#fff","transition":"background .2s"}} >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.81a8.2 8.2 0 0 0 4.77 1.51V6.87a4.86 4.86 0 0 1-1-.18z"></path></svg>
          </a>
        </div>
      </div>
    </div>
    
    <div className="footer-bottom">
      <span style={{"font":"600 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.85)"}}>© 2026 Alimin SpA · aliminspa.cl/minipie · Todos los derechos reservados</span>
      <span style={{"font":"600 11px 'Roboto',sans-serif","color":"rgba(255,255,255,.7)"}}>Valores referenciales sujetos a disponibilidad de terrenos</span>
    </div>
  </div>
</footer>


{/* El botón flotante de WhatsApp se retiró: lo reemplaza el chat de Ali,
    que queda como único widget fijo. WhatsApp sigue a un toque desde el botón
    "⋯" del chat y en los CTA de contacto repartidos por la página. */}


      {/* ── Chat en vivo de Ali ──
          Único widget fijo de la página, anclado abajo a la derecha igual que
          en el resto del sitio. */}
      <AliFloatingCharacter utmPorDefecto={utmPorDefecto} />
    </div>
  )
}
