'use client'

import { useEffect, useRef } from 'react'
import styles from './Hero.module.css'

const VIDEO_PC = '/assets/homepage-v2/hero-pc.mp4'
const VIDEO_MOVIL = '/assets/homepage-v2/hero-movil.mp4'

type ConAhorroDeDatos = Navigator & { connection?: { saveData?: boolean } }

// Video de fondo de la portada. No lleva `src` en el HTML: se pide cuando la
// página terminó de cargar, y solo la pieza que corresponde (horizontal en PC,
// vertical en celular y tablet). Hasta que empieza se ve la imagen de fondo,
// que es su primer cuadro. No se descarga con movimiento reducido ni ahorro de datos.
export default function HeroVideo({ mediaPc }: { mediaPc: string }) {
    const ref = useRef<HTMLVideoElement>(null)

    useEffect(() => {
        const video = ref.current
        if (!video) return
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        if ((navigator as ConAhorroDeDatos).connection?.saveData) return

        let observer: IntersectionObserver | undefined

        const cargar = () => {
            // React no siempre deja `muted` en el HTML; sin él, iOS no reproduce.
            video.muted = true
            video.src = window.matchMedia(mediaPc).matches ? VIDEO_PC : VIDEO_MOVIL
            observer = new IntersectionObserver(([entry]) => {
                if (entry.isIntersecting) {
                    video.play().catch(() => {
                        // Autoplay bloqueado (ahorro de batería): queda la imagen.
                    })
                } else {
                    video.pause()
                }
            })
            observer.observe(video)
        }

        if (document.readyState === 'complete') cargar()
        else window.addEventListener('load', cargar, { once: true })

        return () => {
            window.removeEventListener('load', cargar)
            observer?.disconnect()
        }
    }, [mediaPc])

    return (
        <video
            ref={ref}
            className={styles.bgVideo}
            muted
            loop
            playsInline
            preload="none"
            aria-hidden="true"
            tabIndex={-1}
            onPlaying={(e) => {
                e.currentTarget.style.opacity = '1'
            }}
        />
    )
}
