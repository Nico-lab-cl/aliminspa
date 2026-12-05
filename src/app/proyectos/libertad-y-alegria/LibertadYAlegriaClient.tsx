'use client'

import { useState, useEffect } from 'react'
import { getUtmParams, newEventId, trackGoogleAdsLead } from '@/lib/track'
import AliFloatingCharacter from '@/components/layout/AliFloatingCharacter'
import { BTN_NAVIDAD, DestellosNavidad, GuirnaldaLuces, HorizonteNavidad } from '@/components/navidad/Navidad'
import ConsentimientoFormulario, { useConsentimiento } from '@/components/consent/ConsentimientoFormulario'

/* Landing de Libertad y Alegría — mismo diseño que Lomas del Mar y Arena y Sol
   (src/app/proyectos/arena-y-sol/ArenaYSolClient.tsx), adaptado a lo que vende
   este proyecto: los últimos terrenos de 400 m², solo al contado. Por eso no
   lleva pie, cuotas ni calculadora de crédito.
   La página trae su propio nav y footer y vive fuera del grupo (main), así
   que el chat de Ali se monta acá a mano. */

/* UTM con las que se abre el chat cuando la URL no trae ninguna. Son las mismas
   del formulario: el chat y el lead de esta página quedan bajo el mismo origen
   en el CRM, que es la única señal de procedencia que recibe el asesor. */
const UTM_CHAT = {
  utm_source: 'libertadyalegria_landing',
  utm_medium: 'web',
  utm_campaign: 'libertadyalegria_2026',
}

// ── Datos comerciales. Único lugar donde se editan. ──
// Proyecto casi vendido: quedan los últimos terrenos de 400 m², solo al contado.
const VENDIDOS_PCT = 95
const SUPERFICIE = '400 m²'
const VALOR_CONTADO = 56_990_000
const clp = (n: number) => '$' + n.toLocaleString('es-CL')

const WA_MARCELA = '56956654833'
const WA_ORLANDO = '56973077128'
const wa = (phone: string, message: string) =>
  `https://wa.me/${phone}?text=${encodeURIComponent(message)}`

// Videos de "Lo que dicen nuestros clientes". Se reproducen al tocarlos, con sonido.
const VIDEOS_TESTIMONIO = [
  { src: '/assets/minipie/testimonio-video.mp4', poster: '/assets/minipie/testimonio-video-poster.webp',
    titulo: 'Un cliente de Arena y Sol', sub: 'Su experiencia invirtiendo con Alimin · Toca para reproducir' },
  { src: '/videos/arena-y-sol/testimonio-soledad.mp4', poster: '/videos/arena-y-sol/testimonio-soledad-poster.webp',
    titulo: 'Soledad, clienta de Arena y Sol', sub: 'Por qué confió en Alimin · Toca para reproducir' },
]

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

// Lugares cercanos: al tocar la tarjeta gira y muestra qué encontrará el cliente.
// Tiempos de referencia desde El Tabo (pendientes de validar para este proyecto).
const LUGARES = [
  { img: '/assets/minipie/pasted-1782761706285-0.webp', alt: 'Playa El Tabo', min: '10 min', cat: 'Playa', titulo: 'El Tabo',
    desc: 'Playa icónica del litoral con arena extensa y aguas del Pacífico',
    info: ['Playa extensa de arena y costanera para caminar', 'Supermercados, comercio y restaurantes', 'Consultorio, bancos y bencineras', 'Centro del pueblo y feria'] },
  { img: '/assets/minipie/pasted-1782761902415-0.webp', alt: 'Quebrada de Córdova', min: '12 min', cat: 'Naturaleza', titulo: 'Quebrada de Córdova',
    desc: 'Paisaje natural único donde el río se une al océano Pacífico',
    info: ['Santuario de la naturaleza con senderos', 'Bosque nativo y un estero que llega al mar', 'Avistamiento de aves', 'Ideal para caminatas y fotografía'] },
  { img: '/assets/minipie/pasted-1782761935471-0.webp', alt: 'Isla Negra — Casa de Pablo Neruda', min: '15 min', cat: 'Cultura · Patrimonio', titulo: 'Isla Negra',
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
  { titulo: 'Condominio cerrado', sub: 'Portón automático y áreas verdes', icono: <><path d="M3 21V8l9-4.5L21 8v13" /><path d="M7 21v-9h10v9M10 12v9M14 12v9" /></> },
  { titulo: 'Sector de alta plusvalía', sub: 'Mayor valorización costera de Chile', icono: <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></> },
]

// Características de la tarjeta del terreno: icono blanco en círculo verde y texto pequeño debajo.
const TERRENO_CARACT: { texto: string; icono: React.ReactNode }[] = [
  { texto: 'Rol propio', icono: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h4" /></> },
  { texto: 'Agua cert.', icono: <path d="M12 3.5c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0c0-3.1 2.5-6.3 6-10.5z" /> },
  { texto: 'Luz eléctrica', icono: <path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z" /> },
  { texto: 'Portón auto.', icono: <><path d="M3 21V8l9-4.5L21 8v13" /><path d="M7 21v-9h10v9M10 12v9M14 12v9" /></> },
]

// Galería bajo el terreno: cuadros del video del condominio, cada uno con una frase corta.
// En PC se ven las 5 primeras (mosaico de 2 filas, la 1ª en grande); en celular, todas en el carrusel.
const GALERIA = [
  { img: '/images/libertad-y-alegria/galeria/areas-verdes.webp', alt: 'Áreas verdes con juegos y cancha dentro del condominio Libertad y Alegría', frase: 'Áreas verdes para compartir.' },
  { img: '/images/libertad-y-alegria/galeria/condominio-familia.webp', alt: 'Senderos y pasto en el área común del condominio', frase: 'Un condominio pensado para la familia.' },
  { img: '/images/libertad-y-alegria/galeria/calle-veredas.webp', alt: 'Calle interior del condominio con vereda y postes', frase: 'Calles interiores con veredas.' },
  { img: '/images/libertad-y-alegria/galeria/cierres-vecinos.webp', alt: 'Terrenos con cierres de vecinos dentro del condominio', frase: 'Tus vecinos ya construyeron su lugar.' },
  { img: '/images/libertad-y-alegria/galeria/tendido-electrico.webp', alt: 'Calle del condominio con tendido eléctrico', frase: 'Con tendido eléctrico instalado.' },
  { img: '/images/libertad-y-alegria/galeria/bosque-calles.webp', alt: 'Calle del condominio rodeada de bosque', frase: 'Rodeado de bosque, a minutos del mar.' },
]

export default function LibertadYAlegriaClient() {
  // Form State
  const [form, setForm] = useState({
    nombre: '',
    email: '',
    telefono: '',
    region: '',
    ciudad: '',
    como: '',
  })

  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const consentimiento = useConsentimiento()
  // Tarjeta de beneficio abierta (se desliza y muestra la ventaja). Una a la vez.
  const [beneficioAbierto, setBeneficioAbierto] = useState<number | null>(null)
  const girarBeneficio = (i: number) => setBeneficioAbierto((prev) => (prev === i ? null : i))
  // Tarjeta de lugar girada (muestra la información). Solo una a la vez.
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

  // Los inputs usan onInput y los selects onChange, así que el tipo tiene que
  // cubrir ambos: FormEvent es el ancestro común de InputEvent y ChangeEvent.
  const handleField = (field: string) => (e: React.FormEvent<HTMLInputElement | HTMLSelectElement>) => {
    // El valor se lee ANTES de setForm: React deja currentTarget en null apenas
    // termina el handler, y el updater puede ejecutarse después (fase de render).
    const value = e.currentTarget.value
    setForm(prev => ({ ...prev, [field]: value }))
  }

  // Reproduce el video testimonio n (con controles y sonido) y pausa el otro.
  const playTestimonial = (n: number) => {
    VIDEOS_TESTIMONIO.forEach((_, i) => {
      const v = document.getElementById(`testimonial-video-${i}`) as HTMLVideoElement | null
      if (!v) return
      if (i !== n) { v.pause(); return }
      v.setAttribute('controls', 'controls')
      v.muted = false
      v.play().catch(() => {})
      const o = document.getElementById(`video-overlay-${i}`)
      if (o) {
        o.style.opacity = '0'
        o.style.pointerEvents = 'none'
      }
    })
  }

  const toForm = () => {
    const el = document.getElementById('registro')
    if (el) {
      const bannerH = document.getElementById('promo-banner')?.offsetHeight ?? 0
      const y = el.getBoundingClientRect().top + window.pageYOffset - 64 - bannerH
      window.scrollTo({ top: y, behavior: 'smooth' })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (status === 'loading') return
    setStatus('loading')

    try {
      const getCookie = (name: string) => {
        if (typeof document === 'undefined') return undefined
        const value = '; ' + document.cookie
        const parts = value.split('; ' + name + '=')
        if (parts.length === 2) return parts.pop()?.split(';').shift()
        return undefined
      }

      const utm_data = getUtmParams(UTM_CHAT)

      // Compartido entre el Pixel del navegador y la CAPI del servidor para
      // que Meta deduplique ambos envíos en un solo Lead.
      const eventId = newEventId()

      const payload = {
        nombre: form.nombre,
        email: form.email,
        celular: form.telefono,
        // La tabla leads no tiene columna de región: se adjunta a la ciudad para que el asesor la vea.
        ciudad: form.ciudad + (form.region ? ' (' + form.region + ')' : ''),
        proyecto: 'Libertad y Alegría',
        como_conocio: form.como || null,
        ...utm_data,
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

      // Conversión de Google Ads (solo con consentimiento de marketing).
      trackGoogleAdsLead(eventId, { email: form.email, telefono: form.telefono })

      // Lead del Pixel en el navegador. Su par server-side lo manda /api/leads
      // con el mismo eventId, así Meta se queda con uno solo de los dos.
      const w = window as unknown as TrackingWindow
      w.fbq?.('track', 'Lead', {
        content_name: 'Libertad y Alegría',
        content_category: 'Real Estate',
        currency: 'CLP',
      }, { eventID: eventId })

      if (w.AliminCRM) {
        const nameParts = form.nombre.trim().split(/\s+/)
        w.AliminCRM.identify({
          email: form.email,
          firstName: nameParts[0] || '',
          lastName: nameParts.slice(1).join(' ') || '',
          phone: form.telefono,
          project: 'Libertad y Alegría',
          source: 'Sitio Web',
        }).catch((err: unknown) => console.error('CRM Identify Error:', err))
      }

      setStatus('success')
      setForm({ nombre: '', email: '', telefono: '', region: '', ciudad: '', como: '' })
    } catch (err) {
      console.error(err)
      setStatus('error')
      setTimeout(() => setStatus('idle'), 4000)
    }
  }

  const isLoading = status === 'loading'
  const formVisible = status !== 'success'
  const successVisible = status === 'success'
  const statusError = status === 'error'
  const submitText = isLoading ? 'Enviando...' : 'QUIERO QUE ME CONTACTEN →'

  // Sticky scrolltelling logic and element registration
  useEffect(() => {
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

    // El hero elige la pieza según el dispositivo (horizontal en PC, vertical
    // en celular) y baja una sola. El poster pinta la portada al instante.
    const heroEnMovil = window.matchMedia('(max-width:768px)').matches
    const heroEl = document.getElementById('hero-video') as HTMLVideoElement | null
    if (heroEl) {
      heroEl.poster = heroEnMovil
        ? '/videos/libertad-y-alegria/hero-mobile-poster.webp'
        : '/videos/libertad-y-alegria/hero-desktop-poster.webp'
    }
    // El video se pide cuando la página terminó de cargar, para no competir
    // con el formulario. Mientras tanto se ve el poster.
    const cargarHero = () => setupVideo(
      'hero-video',
      heroEnMovil ? '/videos/libertad-y-alegria/hero-mobile.mp4' : '/videos/libertad-y-alegria/hero-desktop.mp4',
      true
    )
    if (document.readyState === 'complete') cargarHero()
    else window.addEventListener('load', cargarHero, { once: true })
    // Los demás videos se piden recién cuando la persona se acerca a ellos.
    const cuandoCerca = (id: string, fn: () => void) => {
      const el = document.getElementById(id)
      if (!el || typeof IntersectionObserver === 'undefined') { fn(); return }
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn() }
      }, { rootMargin: '600px 0px' })
      io.observe(el)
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
    <div id="lya-landing">
      {/* Scope Styles */}
      <style dangerouslySetInnerHTML={{ __html: `
    #lya-landing *{box-sizing:border-box}
    :where(#lya-landing) *{margin:0;padding:0}
    #lya-landing-html-not-used{scroll-behavior:smooth;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
    #lya-landing{font-family:'Roboto',sans-serif;background:#fff;color:#2C3E50;overflow-x:clip;--mp-banner-h:56px}
    #lya-landing a{color:inherit;text-decoration:none}
    #lya-landing img{max-width:100%;display:block}
    #lya-landing input,#lya-landing select{font-family:'Roboto',sans-serif;font-size:1rem;transition:border-color .2s,box-shadow .2s}
    #lya-landing input:focus,#lya-landing select:focus{border-color:#4ba646!important;box-shadow:0 0 0 3px rgba(75,166,70,.15)!important;outline:none!important}
    #lya-landing button:hover{opacity:.93}
    #lya-landing ::-webkit-scrollbar{width:5px}
    #lya-landing ::-webkit-scrollbar-thumb{background:#76d845;border-radius:3px}
    #lya-landing ::selection{background:rgba(118,216,69,.25)}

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
    #promo-banner{position:fixed;top:0;left:0;right:0;z-index:300;height:var(--mp-banner-h);background:linear-gradient(135deg,#2d7a3a 0%,#4ba646 45%,#76d845 100%);border-bottom:1px solid rgba(255,255,255,.22);box-shadow:0 4px 22px rgba(0,0,0,.42)}
    .promo-inner{max-width:1220px;margin:0 auto;height:100%;padding:0 20px;display:flex;align-items:center;justify-content:center;gap:20px}
    .promo-copy{display:flex;align-items:center;gap:9px;min-width:0}
    .promo-dot{width:8px;height:8px;border-radius:50%;background:#fff;flex-shrink:0;animation:promoDot 1.2s ease-in-out infinite}
    .promo-title{font:800 13px 'Montserrat',sans-serif;color:#fff;text-transform:uppercase;letter-spacing:.06em;white-space:nowrap}
    .promo-sub{font:400 12px 'Roboto',sans-serif;color:rgba(255,255,255,.82);white-space:nowrap}
    .promo-cta{background:#fff;color:#2d7a3a;border:none;padding:9px 18px;border-radius:100px;font:700 12px 'Montserrat',sans-serif;cursor:pointer;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.25);flex-shrink:0}
    /* Los anclas (#terrenos, #registro…) no deben quedar bajo el banner fijo */
    #lya-landing section[id]{scroll-margin-top:calc(var(--mp-banner-h) + 8px)}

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
    @media (min-width:1100px){#lya-landing .testimonials-grid{grid-template-columns:repeat(5,1fr)} #lya-landing .testimonials-grid .gr-card{padding:20px 18px!important}}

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
      #lya-landing{--mp-banner-h:52px}
      .promo-inner{padding:0 12px;gap:10px;justify-content:space-between}
      .promo-title{font-size:11px;letter-spacing:.04em;white-space:normal;line-height:1.25}
      .promo-sub{display:none}
      .promo-cta{padding:8px 14px;font-size:11px}

      /* Nav */
      .nav-inner{padding:0 16px;height:56px}
      .nav-badge{display:none}
      .nav-cta{padding:8px 14px!important;font-size:12px!important}
      #main-nav #lya-landing img{width:auto!important;height:34px!important}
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
      .testimonio-featured>.lya-vid-testimonio{min-height:0!important;aspect-ratio:4/5}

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
      .hero-ctas>button,.hero-ctas>#lya-landing a{font-size:13px!important;padding:13px 16px!important}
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
      #main-nav #lya-landing img{width:auto!important;height:60px!important}
      .hero-panel-inner{padding:160px 60px 120px}
    }

    /* ── Portada como la del inicio ── */
    .lm-hero{position:relative;min-height:100dvh;display:flex;align-items:center;background:#0e1a24;overflow:hidden;padding:calc(var(--mp-banner-h) + 96px) 24px 64px;color:#fff}
    .lm-hero-bg{position:absolute;inset:0;z-index:0}
    .lm-hero-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 40%;pointer-events:none}
    .lm-hero-overlay{position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,21,32,.55) 0%,rgba(10,21,32,.15) 55%,transparent 100%),linear-gradient(180deg,rgba(10,21,32,.45) 0%,rgba(10,21,32,.3) 40%,rgba(10,21,32,.65) 88%,rgba(14,26,36,.97) 100%)}
    .lm-hero-grid{position:relative;z-index:1;width:100%;max-width:1200px;margin:0 auto}
    #lya-landing .lm-hero-content{padding:0;max-width:600px;margin:0}
    .lm-hero-content h1{font-size:clamp(2.6rem,5.2vw,4.6rem)!important}
    .lm-hero-content .hero-ctas{margin-bottom:28px}
    @media (prefers-reduced-motion: reduce){.lm-hero-video{display:none}}



    @media(max-width:1024px){
      .lm-hero{padding:calc(var(--mp-banner-h) + 84px) 20px 48px}
      #lya-landing .lm-hero-content{max-width:none}
    }
    @media(max-width:768px){
      .lm-hero{padding:calc(var(--mp-banner-h) + 72px) 16px 40px}
      .lm-hero-content h1{font-size:clamp(2.4rem,11vw,3.4rem)!important}
      /* Celular: título arriba y centrado, tarjetas centradas y botones abajo */
      .lm-hero{align-items:stretch;padding-top:calc(var(--mp-banner-h) + 64px)!important;padding-bottom:100px!important}
      /* (abajo queda espacio para que Ali no tape los iconos) */
      .lm-hero-grid{display:flex;flex-direction:column}
      #lya-landing .lm-hero-content{flex:1;display:flex;flex-direction:column;text-align:center}
      .lm-hero-content .hero-promo-badge{align-self:center}
      #lya-landing .lm-hero-content .price-cards-row{justify-content:center}
      #lya-landing .lm-hero-content .hero-ctas{margin-top:auto;margin-bottom:18px!important}
      #lya-landing .hero-trust{display:grid!important;grid-template-columns:repeat(3,1fr);gap:8px!important;padding-top:16px!important}
      #lya-landing .hero-trust>div{flex-direction:column!important;gap:6px!important;text-align:center;font-size:11px!important;line-height:1.25}
      .lm-trust-icon{width:34px;height:34px}
      .lm-trust-icon svg{width:16px;height:16px}
    }
  
    /* Iconos de la portada: círculo verde con icono blanco, como en el inicio */
    .lm-trust-icon{width:30px;height:30px;border-radius:50%;background:#4ba646;color:#fff;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 4px 12px rgba(75,166,70,.35);transition:transform .3s}
    .lm-trust-icon svg{width:15px;height:15px}
    #lya-landing .hero-trust>div{color:rgba(255,255,255,.85)!important;font-weight:500!important}
    @media (hover:hover){.hero-trust>div:hover .lm-trust-icon{animation:lmBrinca .6s ease}}
    @keyframes lmBrinca{0%,100%{transform:translateY(0)}30%{transform:translateY(-7px)}50%{transform:translateY(0)}70%{transform:translateY(-3px)}}

    /* Beneficios con el estilo de "Estándar de urbanización" del inicio */
    #lya-landing .lm-benefits{background:#f4f6fc!important;padding:72px 24px!important}
    #lya-landing .lm-benefits .benefits-bar{gap:20px;border:none}
    #lya-landing .lm-benefits .benefit-item{display:block;position:relative;overflow:hidden;cursor:pointer;background:#fff;border:2px solid rgba(118,216,69,.25);border-radius:18px;padding:0;box-shadow:0 8px 24px rgba(50,83,102,.07);outline:none}
    #lya-landing .lm-benefits .benefit-item:hover{border-color:rgba(118,216,69,.6)}
    #lya-landing .lm-benefits .lm-ben-cara>div:first-of-type{background:#4ba646!important;border-radius:14px!important;box-shadow:0 6px 16px rgba(75,166,70,.25)!important}
    #lya-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(1){color:#1c2831!important}
    #lya-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(2){color:#4ba646!important}
    #lya-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(3){color:#64748b!important}
    @media(max-width:768px){
      #lya-landing .lm-benefits{padding:48px 16px!important}
      #lya-landing .lm-benefits .benefits-bar{gap:12px}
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
    #lya-landing .lm-rev-lista{list-style:none;display:flex;flex-direction:column;gap:10px}
    .lm-rev-lista li{position:relative;padding-left:22px;font:400 14px/1.42 'Roboto',sans-serif;color:rgba(255,255,255,.72)}
    .lm-rev-lista li::before{content:'';position:absolute;left:0;top:.42em;width:10px;height:10px;border-radius:50%;background:linear-gradient(135deg,#76d845,#4ba646)}
    .lm-rev-hint{margin-top:auto;padding-top:12px;font:600 11px 'Montserrat',sans-serif;color:rgba(255,255,255,.45);text-transform:uppercase;letter-spacing:.1em}
    @media (prefers-reduced-motion: reduce){.lm-lugar-flip{transition:none}}
  
    /* Testimonios como en el inicio: fondo sólido y, en celular, cintillo de
       reseñas bajo el video que corre de izquierda a derecha. */
    #lya-landing .lm-testimonios{background:#eef0ef!important}
    #lya-landing .lm-testimonios>div[style*="radial-gradient"]{display:none}
    .lm-dup{display:none!important}
    #lya-landing .lm-reviews-track{display:contents}
    @media(max-width:640px){
      #lya-landing .testimonials-grid{display:block!important;margin:0 -20px!important;overflow:hidden;padding:4px 0 8px;-webkit-mask-image:linear-gradient(to right,transparent,#000 5%,#000 95%,transparent);mask-image:linear-gradient(to right,transparent,#000 5%,#000 95%,transparent)}
      #lya-landing .lm-reviews-track{display:flex;gap:14px;width:max-content;padding:0 7px;animation:lmReviews 34s linear infinite}
      #lya-landing .lm-reviews-track:active{animation-play-state:paused}
      #lya-landing .lm-reviews-track>.gr-card{width:260px;flex-shrink:0}
      .lm-dup{display:block!important}
    }
    @keyframes lmReviews{from{transform:translateX(-50%)}to{transform:translateX(0)}}
    @media(max-width:640px) and (prefers-reduced-motion: reduce){
      #lya-landing .testimonials-grid{overflow-x:auto}
      #lya-landing .lm-reviews-track{animation:none}
      .lm-dup{display:none!important}
    }
  
    /* Fondos de color sólido, como en el inicio: se ocultan las fotos de fondo,
       sus velos y los círculos decorativos de cada sección. */
    #lya-landing section>div[style*="url("],
    #lya-landing section>div[style*="radial-gradient"],
    #lya-landing section>div[style*="linear-gradient(160deg"]{display:none!important}
    #lya-landing #el-proyecto{background:#25333e!important}
  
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
    #lya-landing .lm-ben-texto{font:500 15px/1.55 'Roboto',sans-serif;color:#fff}
    .lm-ben-volver{font:700 11px 'Montserrat',sans-serif;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.75)}
    .lm-ben-flecha{position:absolute;top:18px;right:18px;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(118,216,69,.14);color:#4ba646;font:700 15px 'Montserrat',sans-serif;transition:transform .25s,background .25s,color .25s}
    @media (hover:hover){.lm-ben:hover .lm-ben-flecha{background:#4ba646;color:#fff;transform:translateX(3px)}}
    .lm-ben:focus-visible{box-shadow:0 0 0 3px rgba(75,166,70,.5)!important}
    @media (prefers-reduced-motion: reduce){.lm-ben-pista{transition:none}}
    /* Celular: tarjetas más chicas para que la sección sea más corta */
    @media(max-width:768px){
      .lm-ben-cara,.lm-ben-reverso{padding:14px 12px}
      .lm-ben-cara{gap:8px}
      #lya-landing .lm-benefits .lm-ben-cara>div:first-of-type{width:38px!important;height:38px!important;min-width:38px;border-radius:11px!important}
      .lm-benefits .lm-ben-cara>div:first-of-type svg{width:18px;height:18px}
      #lya-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(1){font-size:15px!important;line-height:1.15!important}
      #lya-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(2){font-size:9.5px!important;margin-bottom:3px!important}
      #lya-landing .lm-benefits .lm-ben-cara>div:last-child>div:nth-child(3){font-size:11px!important;line-height:1.4!important}
      #lya-landing .lm-ben-texto{font-size:12px;line-height:1.45}
      .lm-ben-volver{font-size:9.5px}
      .lm-ben-flecha{top:10px;right:10px;width:24px;height:24px;font-size:12px}
      .lm-ben-reverso{gap:8px}
    }

    /* Terreno sobre foto aérea (estilos heredados de Arena y Sol): el contorno se dibuja y se rellena, y se repite cada 5 s */
    #lya-landing #terrenos{background:#25333e!important}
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
    #lya-landing #terrenos .terrenos-grid>div{border:1px solid rgba(255,255,255,.08)!important;box-shadow:0 8px 32px rgba(0,0,0,.3)!important}
    #lya-landing #terrenos .terrenos-grid>div:hover{border-color:rgba(255,255,255,.16)!important;box-shadow:0 16px 44px rgba(0,0,0,.38)!important}
    #lya-landing .lm-btn-terreno{background:linear-gradient(135deg,#76d845 0%,#4ba646 100%)!important;border-radius:14px!important;padding:15px!important;font:700 15px 'Montserrat',sans-serif!important;box-shadow:0 6px 28px rgba(118,216,69,.38)!important;transition:transform .2s,box-shadow .2s!important}
    #lya-landing .lm-btn-terreno:hover{transform:translateY(-2px);box-shadow:0 10px 32px rgba(118,216,69,.5)!important}
    .lm-desliza{display:none}
    @media (max-width:768px){
      #lya-landing #terrenos .terrenos-grid{display:flex!important;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding:0 16px;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;width:100vw;margin:0 0 0 calc(50% - 50vw)!important;padding:4px 20px 12px;scroll-padding:0 20px;scrollbar-width:none}
      #lya-landing #terrenos .terrenos-grid::-webkit-scrollbar{display:none}
      #lya-landing #terrenos .terrenos-grid>div{flex:0 0 86%;scroll-snap-align:start;min-width:0}
      #lya-landing #terrenos .terrenos-grid>div>div:last-child{padding:20px!important}
      .lm-desliza{display:block;margin:10px 0 0;text-align:center;font:600 12px 'Montserrat',sans-serif;letter-spacing:.04em;color:rgba(255,255,255,.55)}
    }
    /* Tablet: caben las dos tarjetas completas, sin indicación de deslizar */
    @media (min-width:600px) and (max-width:768px){
      #lya-landing #terrenos .terrenos-grid>div{flex-basis:calc(50% - 7px)}
      .lm-desliza{display:none}
    }

    /* Tarjetas de terreno: título y botón en una línea, características como iconos */
    #lya-landing #terrenos .terrenos-grid h3{white-space:nowrap}
    #lya-landing .lm-btn-terreno{white-space:nowrap}
    .lm-ter-caract{list-style:none;margin:0 0 20px;padding:14px 0;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;border-top:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.08)}
    .lm-ter-caract li{display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center}
    .lm-ter-icono{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#76d845,#4ba646);color:#fff;box-shadow:0 4px 12px rgba(75,166,70,.3)}
    .lm-ter-icono svg{width:19px;height:19px}
    .lm-ter-texto{font:600 11px/1.2 'Montserrat',sans-serif;color:rgba(255,255,255,.8);white-space:nowrap}
    @media (hover:hover){.lm-ter-caract li:hover .lm-ter-icono{animation:lmBrinca .6s ease}}
    .lm-ter-caract li:active .lm-ter-icono{animation:lmBrinca .6s ease}
    @media (max-width:768px){
      #lya-landing #terrenos .terrenos-grid h3{font-size:24px!important}
      #lya-landing .lm-btn-terreno{font-size:13.5px!important;padding:14px 10px!important}
      .lm-ter-icono{width:34px;height:34px}
      .lm-ter-icono svg{width:16px;height:16px}
      .lm-ter-texto{font-size:9.5px}
    }

    /* Menos aire al final de la sección de terrenos y botón siempre en una línea */
    @media (max-width:768px){
      #lya-landing #terrenos{padding-bottom:28px!important}
      #lya-landing #terrenos{padding-top:32px!important}
      #lya-landing #terrenos>.footer-inner{padding-top:0!important}
      #lya-landing #terrenos .footer-inner>div:first-child{margin-bottom:22px!important}
      .lm-desliza{margin:4px 0 0!important}
      #lya-landing .lm-desliza+div{margin-top:10px!important}
      #lya-landing .lm-desliza+div p{margin:0!important;font-size:12.5px!important;line-height:1.5!important}
      #lya-landing .lm-btn-terreno{font-size:clamp(12px,3.6vw,13.5px)!important;padding:14px 8px!important;letter-spacing:0!important}
    }

    /* Galería */
    .lm-galeria{background:#25333e;padding:8px 20px 64px}
    .lm-gal-cab{text-align:center;margin:0 auto 22px;max-width:1160px}
    .lm-gal-kicker{display:inline-block;font:600 12px 'Montserrat',sans-serif;color:#76d845;text-transform:uppercase;letter-spacing:.12em;margin-bottom:8px}
    .lm-gal-titulo{font:800 clamp(1.5rem,3vw,2.1rem)/1.2 'Montserrat',sans-serif;color:#fff;margin:0}
    .lm-gal-pista{max-width:1160px;margin:0 auto;display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:220px;gap:14px}
    .lm-gal-1{grid-column:span 2;grid-row:span 2}
    /* PC: solo las 5 primeras (mosaico de 2 filas completo); en celular y tablet se ven las 7 en el carrusel */
    @media (min-width:769px){.lm-gal-6,.lm-gal-7,.lm-gal-8,.lm-gal-9{display:none}}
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
      #lya-landing .drone-grid{display:none!important}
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
      #lya-landing #el-proyecto{padding:32px 20px 36px!important}
      #lya-landing #el-proyecto>div>div:first-child{margin-bottom:20px!important}
      #lya-landing .lm-proy-datos{display:grid!important;grid-template-columns:1fr 1fr;gap:16px 10px!important;margin-top:22px!important;padding-top:20px!important}
      #lya-landing .lm-proy-datos>div[style*="width"]{display:none}
      #lya-landing .lm-proy-datos>div:first-child{grid-column:1/-1}
      #lya-landing .lm-proy-datos>div>div:first-child{font-size:21px!important;margin-bottom:2px!important}
      #lya-landing .lm-proy-datos>div>div:nth-child(2):not(.lm-proy-iconos){font-size:12px!important}
    }

    /* Todo lo que te espera: carrusel manual en celular y menos espacio arriba y abajo */
    .lm-lugares-desliza{display:none}
    @media (max-width:768px){
      #lya-landing .lm-lugares{padding:32px 20px 30px!important}
      #lya-landing .lm-lugares>div>div:first-child{margin-bottom:20px!important}
      #lya-landing .lm-lugares-grid{display:flex!important;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding:0 20px;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;width:100vw;margin-left:calc(50% - 50vw);padding:0 20px 6px;scrollbar-width:none}
      #lya-landing .lm-lugares-grid::-webkit-scrollbar{display:none}
      #lya-landing .lm-lugares-grid>.lm-lugar{flex:0 0 76%;scroll-snap-align:start}
      #lya-landing .lm-lugares-desliza+div{margin-top:16px!important}
      .lm-lugares-desliza{display:block;margin:8px 0 0;text-align:center;font:600 12px 'Montserrat',sans-serif;letter-spacing:.04em;color:#64748b}
    }
    @media (min-width:600px) and (max-width:768px){#lya-landing .lm-lugares-grid>.lm-lugar{flex-basis:44%}}

    /* Un solo tipo de terreno (400 m²): la tarjeta va centrada y, en
       celular, a todo el ancho en vez de carrusel. */
    #lya-landing #terrenos .terrenos-grid{grid-template-columns:minmax(0,600px);justify-content:center}
    @media (max-width:768px){
      #lya-landing #terrenos .terrenos-grid{display:grid!important;grid-template-columns:1fr;width:auto;margin:0!important;padding:0;overflow:visible}
      #lya-landing #terrenos .terrenos-grid>div{flex:none}
    }
    /* Celular: los videos van en un carrusel horizontal (como la galería) para acortar la página */
    .lya-vid-desliza{display:none}
    @media (max-width:768px){
      #lya-landing .testimonio-featured{display:flex!important;gap:12px!important;overflow-x:auto;scroll-snap-type:x mandatory;scroll-padding:0 20px;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;width:100vw;margin:0 0 0 calc(50% - 50vw)!important;padding:0 20px 6px;scrollbar-width:none}
      #lya-landing .testimonio-featured::-webkit-scrollbar{display:none}
      #lya-landing .testimonio-featured>div{flex:0 0 78%;scroll-snap-align:start}
      .lya-vid-desliza{display:block;margin:8px 0 20px;text-align:center;font:600 12px 'Montserrat',sans-serif;letter-spacing:.04em;color:#64748b}
    }
    @media (min-width:600px) and (max-width:768px){#lya-landing .testimonio-featured>div{flex-basis:44%}}
    .lm-lote-etiqueta{font:800 26px 'Montserrat',sans-serif;fill:#fff;text-anchor:middle;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
    ` }} />

      {/* Barra superior con la propuesta permanente */}
      <div id="promo-banner">
        <div className="promo-inner">
          <div className="promo-copy">
            <span className="promo-dot"></span>
            <span className="promo-title">Últimos terrenos en Libertad y Alegría</span>
            <span className="promo-sub">400 m² · Rol propio · A 10 min de la playa</span>
          </div>

          <button onClick={toForm} className="promo-cta">COTIZAR MI TERRENO →</button>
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
          <div className="nav-badge" style={{"background":"rgba(118,216,69,.15)","border":"1px solid rgba(118,216,69,.35)","borderRadius":"100px","padding":"4px 12px","font":"700 11px 'Montserrat',sans-serif","color":"#b8f07a"}}>✓ Rol propio</div>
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
          <span style={{"font":"700 12px 'Montserrat',sans-serif","color":"#b8f07a","textTransform":"uppercase","letterSpacing":".1em"}}>Libertad y Alegría · El Tabo</span>
        </div>
        <h1 style={{"animation":"fadeInUp .35s ease both","font":"900 clamp(3rem,8.5vw,6.2rem)/1.0 'Montserrat',sans-serif","color":"#fff","letterSpacing":"-.035em","marginBottom":"18px"}}>
          TU LUGAR<br />
          <em style={{"fontStyle":"normal","background":"linear-gradient(90deg, rgb(118, 216, 69), rgb(75, 166, 70), rgb(118, 216, 69)) 0% 0% / 200% text","WebkitTextFillColor":"transparent","animation":"3s linear 0s infinite normal none running shimmerGold"}}>EN EL TABO</em>&nbsp;</h1>
        <p className="m-ocultar" style={{"animation":"fadeInUp .35s ease both","font":"300 clamp(1rem,2.2vw,1.2rem)/1.7 'Roboto',sans-serif","color":"rgba(255,255,255,.65)","marginBottom":"32px","maxWidth":"540px"}}>
          Últimos terrenos 100% urbanizados de 400 m² en un condominio cerrado, a 10 minutos de la playa de El Tabo. Rol propio, agua certificada y luz eléctrica.
        </p>
        <div className="price-cards-row" style={{"animation":"fadeInUp .35s ease both","display":"flex","flexWrap":"wrap","gap":"12px","marginBottom":"40px"}}>


          <div role="button" onClick={toForm} style={{"background":"rgba(0,0,0,.35)","border":"1px solid rgba(118,216,69,.35)","borderRadius":"14px","padding":"10px 16px","display":"flex","flexDirection":"column","gap":"3px","cursor":"pointer"}}>
            <div style={{"font":"700 10px 'Montserrat',sans-serif","color":"rgba(255,255,255,.45)","textTransform":"uppercase","letterSpacing":".08em"}}>{SUPERFICIE}</div>
            <div style={{"display":"flex","alignItems":"center","gap":"8px"}}>
              <span style={{"font":"600 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.45)"}}>Contado</span>
              <span style={{"font":"800 16px 'Montserrat',sans-serif","color":"#76d845"}}>{clp(VALOR_CONTADO)}</span>
            </div>
            <div style={{"font":"500 10px 'Roboto',sans-serif","color":"rgba(118,216,69,.7)"}}>Últimos terrenos disponibles</div>
          </div>

        </div>
        <div className="hero-ctas" style={{"animation":"fadeInUp .35s ease both"}}>
          <button onClick={toForm} className={`btn-destello ${BTN_NAVIDAD}`} style={{"background":"linear-gradient(135deg,#76d845 0%,#4ba646 100%)","color":"#fff","border":"none","padding":"15px 32px","borderRadius":"14px","font":"700 15px 'Montserrat',sans-serif","cursor":"pointer","boxShadow":"0 6px 28px rgba(118,216,69,.38)","transition":"transform .2s,box-shadow .2s","letterSpacing":".01em"}}>
            COTIZAR MI TERRENO →
          </button>
          <a href="#terrenos" style={{"background":"rgba(255,255,255,.09)","color":"rgba(255,255,255,.85)","border":"1px solid rgba(255,255,255,.18)","padding":"15px 26px","borderRadius":"14px","font":"600 15px 'Montserrat',sans-serif","cursor":"pointer","transition":"background .2s","display":"flex","alignItems":"center","gap":"6px"}}>
            Ver el terreno <span style={{"fontSize":"16px"}}>↓</span>
          </a>
        </div>
        <div className="hero-trust" style={{"animation":"fadeInUp .35s ease both"}}>
          <div style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.5)","display":"flex","alignItems":"center","gap":"7px"}}>
            <span className="lm-trust-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3.5c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0c0-3.1 2.5-6.3 6-10.5z"/></svg></span> Agua certificada
          </div>
          <div style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.5)","display":"flex","alignItems":"center","gap":"7px"}}>
            <span className="lm-trust-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></span> Rol propio
          </div>
          <div style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.5)","display":"flex","alignItems":"center","gap":"7px"}}>
            <span className="lm-trust-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z"/></svg></span> Luz eléctrica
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
        ÚLTIMOS TERRENOS · 400 M²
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
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h18v10H3z"></path><circle cx="12" cy="12" r="2.5"></circle><path d="M6 10v4M18 10v4"></path></svg>
        </div>
        <div>
          <div style={{"font":"800 22px 'Montserrat',sans-serif","color":"#fff","lineHeight":"1","marginBottom":"3px"}}>Al contado</div>
          <div style={{"font":"700 11px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".06em","marginBottom":"4px"}}>{clp(VALOR_CONTADO)}</div>
          <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","lineHeight":"1.5"}}>Precio final<br />del terreno</div>
        </div>
      </div>
      <div className="lm-ben-reverso" aria-hidden={beneficioAbierto !== 0}>
        <p className="lm-ben-texto">Pagas el valor del terreno una sola vez, sin créditos ni cuotas, y queda a tu nombre. Un asesor te acompaña en todo el proceso.</p>
        <span className="lm-ben-volver">← Volver</span>
      </div>
      </div>
    </div>

    <div className={`benefit-item lm-ben${beneficioAbierto === 1 ? ' lm-ben-abierta' : ''}`} style={{"textAlign":"left"}} data-animate="" role="button" tabIndex={0} aria-expanded={beneficioAbierto === 1} onClick={() => girarBeneficio(1)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); girarBeneficio(1) } }}>
      <div className="lm-ben-pista">
      <div className="lm-ben-cara" aria-hidden={beneficioAbierto === 1}>
      <span className="lm-ben-flecha" aria-hidden="true">→</span>
        <div style={{"width":"52px","height":"52px","background":"linear-gradient(135deg,#76d845,#4ba646)","borderRadius":"16px","display":"flex","alignItems":"center","justifyContent":"center","flexShrink":"0","boxShadow":"0 6px 20px rgba(118,216,69,.45)"}}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path><path d="M14 3v5h5"></path><path d="M9 13h6M9 17h4"></path></svg>
        </div>
        <div>
          <div style={{"font":"800 22px 'Montserrat',sans-serif","color":"#fff","lineHeight":"1","marginBottom":"3px"}}>Rol propio</div>
          <div style={{"font":"700 11px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".06em","marginBottom":"4px"}}>Escritura a tu nombre</div>
          <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","lineHeight":"1.5"}}>Tu terreno,<br />independiente</div>
        </div>
      </div>
      <div className="lm-ben-reverso" aria-hidden={beneficioAbierto !== 1}>
        <p className="lm-ben-texto">Cada terreno tiene su propio rol inscrito en el Conservador de Bienes Raíces, para que lo escritures a tu nombre.</p>
        <span className="lm-ben-volver">← Volver</span>
      </div>
      </div>
    </div>

    <div className={`benefit-item lm-ben${beneficioAbierto === 2 ? ' lm-ben-abierta' : ''}`} style={{"textAlign":"left"}} data-animate="" role="button" tabIndex={0} aria-expanded={beneficioAbierto === 2} onClick={() => girarBeneficio(2)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); girarBeneficio(2) } }}>
      <div className="lm-ben-pista">
      <div className="lm-ben-cara" aria-hidden={beneficioAbierto === 2}>
      <span className="lm-ben-flecha" aria-hidden="true">→</span>
        <div style={{"width":"52px","height":"52px","background":"linear-gradient(135deg,#76d845,#4ba646)","borderRadius":"16px","display":"flex","alignItems":"center","justifyContent":"center","flexShrink":"0","boxShadow":"0 6px 20px rgba(118,216,69,.45)"}}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3.5c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0c0-3.1 2.5-6.3 6-10.5z"></path></svg>
        </div>
        <div>
          <div style={{"font":"800 20px/1.15 'Montserrat',sans-serif","color":"#fff","marginBottom":"3px"}}>Agua certificada</div>
          <div style={{"font":"700 11px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".06em","marginBottom":"4px"}}>Por la SEREMI</div>
          <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","lineHeight":"1.5"}}>Y luz eléctrica<br />en el condominio</div>
        </div>
      </div>
      <div className="lm-ben-reverso" aria-hidden={beneficioAbierto !== 2}>
        <p className="lm-ben-texto">El condominio cuenta con agua certificada por la SEREMI de Salud y con luz eléctrica, para que puedas construir tu lugar.</p>
        <span className="lm-ben-volver">← Volver</span>
      </div>
      </div>
    </div>

    <div className={`benefit-item lm-ben${beneficioAbierto === 3 ? ' lm-ben-abierta' : ''}`} style={{"textAlign":"left"}} data-animate="" role="button" tabIndex={0} aria-expanded={beneficioAbierto === 3} onClick={() => girarBeneficio(3)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); girarBeneficio(3) } }}>
      <div className="lm-ben-pista">
      <div className="lm-ben-cara" aria-hidden={beneficioAbierto === 3}>
      <span className="lm-ben-flecha" aria-hidden="true">→</span>
        <div style={{"width":"52px","height":"52px","background":"linear-gradient(135deg,#76d845,#4ba646)","borderRadius":"16px","display":"flex","alignItems":"center","justifyContent":"center","flexShrink":"0","boxShadow":"0 6px 20px rgba(118,216,69,.45)"}}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21V8l9-4.5L21 8v13"></path><path d="M7 21v-9h10v9M10 12v9M14 12v9"></path></svg>
        </div>
        <div>
          <div style={{"font":"800 20px/1.15 'Montserrat',sans-serif","color":"#fff","marginBottom":"3px"}}>Recinto cerrado</div>
          <div style={{"font":"700 11px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".06em","marginBottom":"4px"}}>Portón automático</div>
          <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","lineHeight":"1.5"}}>Áreas verdes<br />y calles interiores</div>
        </div>
      </div>
      <div className="lm-ben-reverso" aria-hidden={beneficioAbierto !== 3}>
        <p className="lm-ben-texto">Libertad y Alegría es un condominio cerrado, con portón automático en el acceso, áreas verdes y calles interiores con veredas.</p>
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
        <span style={{"font":"600 12px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".12em"}}>Tu terreno</span>
        <span style={{"display":"inline-block","width":"32px","height":"2px","background":"linear-gradient(90deg,#4ba646,#76d845)"}}></span>
      </div>
      <h2 style={{"font":"800 clamp(1.8rem,3.5vw,2.6rem)/1.2 'Montserrat',sans-serif","color":"#fff","marginBottom":"12px"}}>Tu terreno en el Litoral Central</h2>
      <p className="m-ocultar" style={{"font":"400 16px/1.7 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","maxWidth":"560px","margin":"0 auto"}}>Terrenos 100% urbanizados de 400 m² con rol propio, a 10 minutos de la playa de El Tabo.</p>
    </div>

    
    <div className="terrenos-grid" data-animate-stagger="">

      {/* Toda la tarjeta lleva al formulario. */}
      <div onClick={toForm} style={{"background":"rgba(14,26,36,.75)","backdropFilter":"blur(16px)","borderRadius":"22px","overflow":"hidden","transition":"border-color .3s,box-shadow .3s,transform .3s","cursor":"pointer"}} >

        <div style={{"background":"#2b3a2e","padding":"0","overflow":"hidden","position":"relative","height":"240px"}}>
          {/* Foto aérea del condominio con el terreno de 400 m² marcado (viene marcado en la foto). */}
          <img src="/images/libertad-y-alegria/aerea-terreno-400.webp" alt="Terreno de 400 m² marcado sobre una foto aérea del condominio Libertad y Alegría" loading="lazy" decoding="async" style={{"width":"100%","height":"100%","objectFit":"cover","display":"block"}} />
          <span className="lm-aereo-nota">Imagen referencial</span>

          <div style={{"position":"absolute","top":"12px","left":"14px","background":"rgba(50,83,102,.9)","backdropFilter":"blur(8px)","color":"#fff","padding":"5px 12px","borderRadius":"100px","font":"700 11px 'Montserrat',sans-serif","display":"flex","alignItems":"center","gap":"5px"}}>
            <span style={{"width":"6px","height":"6px","background":"#76d845","borderRadius":"50%","display":"inline-block"}}></span> 400 M²
          </div>
          <div style={{"position":"absolute","top":"14px","right":"14px","zIndex":"10","background":"linear-gradient(135deg,#76d845,#4ba646)","color":"#fff","padding":"5px 14px","borderRadius":"100px","font":"700 11px 'Montserrat',sans-serif","boxShadow":"0 4px 12px rgba(118,216,69,.5)"}}>
            ✦ ÚLTIMOS DISPONIBLES
          </div>
        </div>


        <div style={{"padding":"28px"}}>

          <div style={{"display":"flex","alignItems":"center","gap":"10px","marginBottom":"16px","flexWrap":"wrap"}}>
            <div style={{"flex":"1","minWidth":"0"}}>
              <h3 style={{"font":"800 26px 'Montserrat',sans-serif","color":"#fff","lineHeight":"1","marginBottom":"2px"}}>400 M²</h3>
            </div>
            <div style={{"background":"rgba(0,0,0,.4)","border":"1px solid rgba(118,216,69,.3)","borderRadius":"12px","padding":"8px 14px","textAlign":"right"}}>
              <div style={{"font":"600 10px 'Montserrat',sans-serif","color":"rgba(255,255,255,.45)","textTransform":"uppercase","letterSpacing":".08em","marginBottom":"3px"}}>Al contado</div>
              <div style={{"display":"flex","alignItems":"center","gap":"7px"}}>
                <span style={{"font":"900 20px 'Montserrat',sans-serif","color":"#76d845"}}>{clp(VALOR_CONTADO)}</span>
              </div>
              <div style={{"font":"500 10px 'Roboto',sans-serif","color":"rgba(118,216,69,.75)","marginTop":"2px"}}>Precio final del terreno</div>
            </div>
          </div>


          <div style={{"background":"rgba(255,255,255,.07)","border":"1px solid rgba(255,255,255,.1)","borderRadius":"12px","padding":"16px","marginBottom":"18px"}}>
            <div style={{"font":"600 11px 'Montserrat',sans-serif","color":"rgba(255,255,255,.4)","textTransform":"uppercase","letterSpacing":".08em","marginBottom":"12px"}}>Detalle del terreno</div>
            <div style={{"display":"flex","flexDirection":"column","gap":"9px"}}>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","paddingBottom":"8px","borderBottom":"1px solid rgba(255,255,255,.08)"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Superficie</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#fff"}}>{SUPERFICIE}</span>
              </div>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","paddingBottom":"8px","borderBottom":"1px solid rgba(255,255,255,.08)"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Valor al contado</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#76d845"}}>{clp(VALOR_CONTADO)}</span>
              </div>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center","paddingBottom":"8px","borderBottom":"1px solid rgba(255,255,255,.08)"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Ubicación</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#fff"}}>El Tabo</span>
              </div>
              <div style={{"display":"flex","justifyContent":"space-between","alignItems":"center"}}>
                <span style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>A la playa</span>
                <span style={{"font":"700 15px 'Montserrat',sans-serif","color":"#fff"}}>10 minutos</span>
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


          <button onClick={toForm} className={`btn-destello lm-btn-terreno ${BTN_NAVIDAD}`} style={{"width":"100%","color":"#fff","border":"none","padding":"14px","borderRadius":"12px","font":"700 14px 'Montserrat',sans-serif","cursor":"pointer","transition":"background .25s,transform .2s,box-shadow .2s","letterSpacing":".01em"}}>
            Quiero mi terreno de 400 m² →
          </button>
        </div>
      </div>
    </div>

    
    <div style={{"textAlign":"center","marginTop":"24px"}} data-animate="">
      <p style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.4)"}}>Pago al contado · Rol propio · Agua certificada · Luz eléctrica</p>
    </div>
  </div>
</section>

{/* Galería con fotos reales del loteo. Celular: carrusel manual hacia la izquierda. */}
<section className="lm-galeria" aria-label="Galería de Libertad y Alegría">
  <div className="lm-gal-cab">
    <span className="lm-gal-kicker">El condominio</span>
    <p className="lm-gal-titulo">Así se ve Libertad y Alegría hoy</p>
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
      <p className="m-ocultar" style={{"font":"400 15px/1.7 'Roboto',sans-serif","color":"#64748b","maxWidth":"520px","margin":"0 auto"}}>Libertad y Alegría está en El Tabo, a 10 minutos de la playa, rodeado de los destinos más icónicos del Litoral Central de Chile.</p>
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
      <p className="m-ocultar" style={{"font":"400 12px 'Roboto',sans-serif","color":"#64748b","marginTop":"12px"}}>Todo esto a minutos de Libertad y Alegría</p>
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
      <h2 style={{"font":"800 clamp(1.8rem,4vw,2.8rem)/1.1 'Montserrat',sans-serif","color":"#fff","marginBottom":"14px"}}>Reserva tu terreno en Libertad y Alegría</h2>
      <p className="m-ocultar" style={{"font":"400 15px/1.6 'Roboto',sans-serif","color":"rgba(255,255,255,.6)","maxWidth":"480px","margin":"0 auto"}}>Completa el formulario y un asesor te contactará en menos de 24 horas para guiarte en el proceso.</p>

    </div>

    
    <div className="form-2col">

      
      <div>
        {formVisible && (
      <div style={{"background":"rgba(255,255,255,.96)","backdropFilter":"blur(24px)","border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"24px","padding":"40px","boxShadow":"0 24px 64px rgba(0,0,0,.25)"}}>
        
        <form onSubmit={handleSubmit}>
          
          <div className="form-fields">
            
            <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
              <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933"}}>Nombre completo *</label>
              <input type="text" value={form.nombre} onInput={handleField('nombre')} placeholder="Tu nombre y apellido" required style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%"}} />
            </div>
            
            <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
              <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933"}}>Correo electrónico *</label>
              <input type="email" value={form.email} onInput={handleField('email')} placeholder="ejemplo@correo.com" required style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%"}} />
            </div>
            
            <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
              <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933"}}>Teléfono / WhatsApp *</label>
              <input type="tel" value={form.telefono} onInput={handleField('telefono')} placeholder="+56 9 1234 5678" required style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%"}} />
            </div>
            
            <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
              <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933"}}>Región *</label>
              <select value={form.region} onChange={handleField('region')} required style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%","appearance":"none","WebkitAppearance":"none"}}>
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
              <input type="text" value={form.ciudad} onInput={handleField('ciudad')} placeholder="¿Desde dónde nos escribes?" required style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%"}} />
            </div>
            
            <div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>
              <label style={{"font":"500 13px 'Montserrat',sans-serif","color":"#1f2933"}}>¿Cómo nos conociste?</label>
              <select value={form.como} onChange={handleField('como')} style={{"border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"10px","padding":"12px 14px","color":"#1a2b3d","background":"#fff","width":"100%","appearance":"none","WebkitAppearance":"none"}}>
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
          </div>

          
          {/* Un solo terreno: en vez de elegir, se muestra el que se cotiza. */}
          <div style={{"display":"flex","alignItems":"center","gap":"10px","background":"#f5f9f0","border":"1.5px solid rgba(118,216,69,.55)","borderRadius":"12px","padding":"12px 16px","marginBottom":"20px"}}>
            <span style={{"fontSize":"16px"}}>🏡</span>
            <div>
              <div style={{"font":"700 15px 'Montserrat',sans-serif","color":"#1f2933"}}>Terreno de {SUPERFICIE}</div>
              <div style={{"font":"400 12px 'Roboto',sans-serif","color":"#6B7280"}}>Al contado {clp(VALOR_CONTADO)}</div>
            </div>
          </div>

          <ConsentimientoFormulario consentimiento={consentimiento} style={{ marginBottom: 14 }} />

          <button type="submit" disabled={isLoading} className={`btn-destello ${BTN_NAVIDAD}`} style={{"width":"100%","background":"linear-gradient(135deg,#76d845,#4ba646)","color":"#fff","border":"none","padding":"16px","borderRadius":"14px","font":"700 16px 'Montserrat',sans-serif","cursor":"pointer","letterSpacing":".02em","boxShadow":"0 6px 24px rgba(75,166,70,.35)","transition":"all .25s"}}>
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
        <p style={{"font":"400 15px 'Roboto',sans-serif","color":"#64748B"}}>Un asesor te va a contactar hoy mismo con la disponibilidad real de Libertad y Alegría.</p>
      </div>
      )}
      </div>

      
      <div>
        
        <div style={{"background":"rgba(118,216,69,.15)","border":"1.5px solid rgba(118,216,69,.3)","borderRadius":"16px","padding":"20px 24px","display":"flex","alignItems":"center","gap":"16px","marginBottom":"16px"}}>
          <div style={{"font":"900 36px/1 'Montserrat',sans-serif","color":"#76d845"}}>{VENDIDOS_PCT}%</div>
          <div>
            <div style={{"font":"700 14px 'Montserrat',sans-serif","color":"#fff","marginBottom":"2px"}}>de terrenos ya vendidos</div>
            <div style={{"font":"400 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>Últimos terrenos disponibles · Consulta por el tuyo</div>
          </div>
        </div>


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

      
      {VIDEOS_TESTIMONIO.map((t, i) => (
      <div key={t.src} className="lya-vid-testimonio" style={{"position":"relative","borderRadius":"22px","overflow":"hidden","background":"#0e1a24","boxShadow":"0 16px 48px rgba(14,26,36,.28)","minHeight":"460px"}}>
        <video id={`testimonial-video-${i}`} src={t.src} playsInline preload="none" poster={t.poster} style={{"width":"100%","height":"100%","objectFit":"cover","display":"block","position":"absolute","inset":"0"}}></video>

        <div id={`video-overlay-${i}`} onClick={() => playTestimonial(i)} style={{"position":"absolute","inset":"0","zIndex":"2","cursor":"pointer","display":"flex","flexDirection":"column","justifyContent":"flex-end","background":"linear-gradient(to top,rgba(14,26,36,.85) 0%,rgba(14,26,36,.1) 45%,rgba(14,26,36,.35) 100%)","transition":"opacity .4s ease"}}>

          <div style={{"position":"absolute","top":"50%","left":"50%","transform":"translate(-50%,-50%)","width":"72px","height":"72px","background":"rgba(118,216,69,.95)","borderRadius":"50%","display":"flex","alignItems":"center","justifyContent":"center","boxShadow":"0 8px 28px rgba(118,216,69,.5)"}}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="#fff" style={{"marginLeft":"4px"}}><path d="M8 5v14l11-7z"></path></svg>
          </div>

          <div style={{"position":"relative","padding":"24px","zIndex":"1"}}>
            <div style={{"display":"inline-flex","alignItems":"center","gap":"6px","background":"rgba(118,216,69,.2)","border":"1px solid rgba(118,216,69,.4)","borderRadius":"100px","padding":"4px 12px","marginBottom":"10px"}}>
              <span style={{"width":"7px","height":"7px","background":"#76d845","borderRadius":"50%","display":"inline-block"}}></span>
              <span style={{"font":"700 10px 'Montserrat',sans-serif","color":"#b8f07a","textTransform":"uppercase","letterSpacing":".08em"}}>Video testimonio</span>
            </div>
            <div style={{"font":"800 19px 'Montserrat',sans-serif","color":"#fff","lineHeight":"1.2","marginBottom":"4px"}}>{t.titulo}</div>
            <div style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.7)"}}>{t.sub}</div>
          </div>
        </div>
      </div>
      ))}

    </div>
    <p className="lya-vid-desliza" aria-hidden="true">Desliza para ver el otro video →</p>

    
    <div className="testimonials-grid" style={{"paddingBottom":"64px"}} data-animate-stagger="">
      <div className="lm-reviews-track">
      <div className="gr-card" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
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
      <div aria-hidden="true" className="lm-dup gr-card" style={{"background":"#fff","borderRadius":"18px","padding":"26px","boxShadow":"0 4px 20px rgba(50,83,102,.07)","border":"1px solid #eef3ec"}}>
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
      <h3 style={{"font":"800 clamp(1.4rem,3vw,2rem) 'Montserrat',sans-serif","color":"#1a2b1a"}}>Nuestros clientes en El Tabo</h3>
    </div>
    <div id="client-marquee" style={{"position":"relative","zIndex":"1","overflow":"hidden","width":"100%","WebkitMaskImage":"linear-gradient(to right,transparent,#000 6%,#000 94%,transparent)","maskImage":"linear-gradient(to right,transparent,#000 6%,#000 94%,transparent)"}}>
      <div className="marquee-track" style={{"display":"flex","gap":"18px","width":"max-content","animation":"marqueeScroll 38s linear infinite","padding":"0 9px"}}>
        <img className="client-shot" src="/assets/minipie/testimonio-1.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-2.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-3.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-4.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-5.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-6.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-1.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-2.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-3.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-4.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-5.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
        <img className="client-shot" src="/assets/minipie/testimonio-6.webp" alt="Cliente Alimin" style={{"width":"236px","height":"295px","objectFit":"cover","borderRadius":"16px","flexShrink":"0","boxShadow":"0 8px 28px rgba(0,0,0,.35)"}} />
      </div>
    </div>
  </div>
</section>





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
      <h2 style={{"font":"800 clamp(1.6rem,3vw,2.2rem)/1.2 'Montserrat',sans-serif","color":"#fff","marginBottom":"8px"}}>Libertad y Alegría · El Tabo</h2>
      <p style={{"font":"400 14px 'Roboto',sans-serif","color":"rgba(255,255,255,.45)"}}>📍 Litoral Central · Región de Valparaíso · 1 hora de Santiago</p>
    </div>
    <div style={{"borderRadius":"20px","overflow":"hidden","border":"2px solid rgba(118,216,69,.4)","boxShadow":"0 16px 48px rgba(0,0,0,.5)"}}>
      <iframe
        src="https://maps.google.com/maps?q=-33.455037,-71.625641&z=15&output=embed"
        width="100%"
        height="480"
        style={{"border":"0","display":"block"}}
        allowFullScreen
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        title="Libertad y Alegría - Alimin · El Tabo, Litoral Central"
      ></iframe>
    </div>
    <div style={{"display":"flex","flexWrap":"wrap","justifyContent":"center","gap":"24px","padding":"28px 0 64px"}}>
      <div style={{"display":"flex","alignItems":"center","gap":"8px","font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>
        <span style={{"color":"#76d845","fontSize":"15px"}}>🚗</span> 1 hora desde Santiago por Ruta 78
      </div>
      <div style={{"display":"flex","alignItems":"center","gap":"8px","font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>
        <span style={{"color":"#76d845","fontSize":"15px"}}>🏖</span> 10 min a la playa de El Tabo
      </div>
      <div style={{"display":"flex","alignItems":"center","gap":"8px","font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>
        <span style={{"color":"#76d845","fontSize":"15px"}}>🌲</span> Condominio cerrado y tranquilo
      </div>
      <div style={{"display":"flex","alignItems":"center","gap":"8px","font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.55)"}}>
        <span style={{"color":"#76d845","fontSize":"15px"}}>📈</span> Alta plusvalía del litoral central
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
          <img src="/images/arena_y_sol/asesores/marcela.webp" loading="lazy" decoding="async" alt="Marcela Escobar" style={{"width":"100%","height":"100%","objectFit":"contain","objectPosition":"center bottom","display":"block","background":"#0a1a26"}} />
          <div style={{"position":"absolute","inset":"0","background":"linear-gradient(to top,rgba(14,26,36,.92) 0%,rgba(14,26,36,.1) 55%,transparent 100%)"}}></div>
          <div style={{"position":"absolute","bottom":"20px","left":"22px"}}>
            <div style={{"font":"600 10px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".1em","marginBottom":"4px"}}>Asesora inmobiliaria</div>
            <div style={{"font":"800 22px 'Montserrat',sans-serif","color":"#fff"}}>Marcela Escobar</div>
          </div>
        </div>
        
        <div style={{"padding":"22px"}}>
          <p className="m-ocultar" style={{"font":"400 13px/1.6 'Roboto',sans-serif","color":"rgba(255,255,255,.55)","marginBottom":"16px"}}>Te asesora con soluciones rápidas y transparentes para asegurar tu terreno en Libertad y Alegría.</p>
          <div style={{"display":"flex","alignItems":"center","gap":"7px","marginBottom":"16px"}}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#76d845" strokeWidth="2.5" strokeLinecap="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13.6 19.79 19.79 0 0 1 1.62 5a2 2 0 0 1 1.99-2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 10.09"></path></svg>
            <span style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.45)"}}>+56 9 5665 4833</span>
          </div>
          <a href={wa(WA_MARCELA, 'Hola Marcela, vengo de la página de Libertad y Alegría y quiero info del terreno de 400 m2')} target="_blank" rel="noopener noreferrer" style={{"display":"flex","alignItems":"center","justifyContent":"center","gap":"8px","width":"100%","background":"linear-gradient(135deg,#25D366,#1aad54)","color":"#fff","padding":"13px","borderRadius":"12px","font":"700 14px 'Montserrat',sans-serif","boxShadow":"0 4px 16px rgba(37,211,102,.3)","transition":"all .25s"}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"></path></svg>
            WhatsApp con Marcela
          </a>
        </div>
      </div>

      
      <div style={{"background":"rgba(255,255,255,.06)","border":"1px solid rgba(255,255,255,.12)","borderRadius":"22px","overflow":"hidden","transition":"all .3s"}} >
        
        <div style={{"position":"relative","height":"360px","overflow":"hidden"}}>
          <img src="/images/arena_y_sol/asesores/orlando.webp" loading="lazy" decoding="async" alt="Orlando Costa" style={{"width":"100%","height":"100%","objectFit":"contain","objectPosition":"center bottom","display":"block","background":"#0a1a26"}} />
          <div style={{"position":"absolute","inset":"0","background":"linear-gradient(to top,rgba(14,26,36,.92) 0%,rgba(14,26,36,.1) 55%,transparent 100%)"}}></div>
          <div style={{"position":"absolute","bottom":"20px","left":"22px"}}>
            <div style={{"font":"600 10px 'Montserrat',sans-serif","color":"#76d845","textTransform":"uppercase","letterSpacing":".1em","marginBottom":"4px"}}>Asesor inmobiliario</div>
            <div style={{"font":"800 22px 'Montserrat',sans-serif","color":"#fff"}}>Orlando Costa</div>
          </div>
        </div>
        
        <div style={{"padding":"22px"}}>
          <p className="m-ocultar" style={{"font":"400 13px/1.6 'Roboto',sans-serif","color":"rgba(255,255,255,.55)","marginBottom":"16px"}}>Te acompaña paso a paso y coordina tu visita al condominio en El Tabo.</p>
          <div style={{"display":"flex","alignItems":"center","gap":"7px","marginBottom":"16px"}}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#76d845" strokeWidth="2.5" strokeLinecap="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13.6 19.79 19.79 0 0 1 1.62 5a2 2 0 0 1 1.99-2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 10.09"></path></svg>
            <span style={{"font":"400 13px 'Roboto',sans-serif","color":"rgba(255,255,255,.45)"}}>+56 9 7307 7128</span>
          </div>
          <a href={wa(WA_ORLANDO, 'Hola Orlando, vengo de la página de Libertad y Alegría y quiero coordinar una visita al condominio')} target="_blank" rel="noopener noreferrer" style={{"display":"flex","alignItems":"center","justifyContent":"center","gap":"8px","width":"100%","background":"linear-gradient(135deg,#25D366,#1aad54)","color":"#fff","padding":"13px","borderRadius":"12px","font":"700 14px 'Montserrat',sans-serif","boxShadow":"0 4px 16px rgba(37,211,102,.3)","transition":"all .25s"}}>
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
      <span style={{"font":"600 12px 'Roboto',sans-serif","color":"rgba(255,255,255,.85)"}}>© 2026 Alimin SpA · aliminspa.cl/proyectos/libertad-y-alegria · Todos los derechos reservados</span>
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
      <AliFloatingCharacter utmPorDefecto={UTM_CHAT} />
    </div>
  )
}
