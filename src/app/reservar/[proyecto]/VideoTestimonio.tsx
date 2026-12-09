'use client'

import { useRef, useState } from 'react'
import s from './reserva.module.css'

const ASSET = '/assets/venta-terrenos/video'

/** Video del cliente de Arena y Sol: no se descarga hasta que lo tocan. */
export default function VideoTestimonio() {
    const ref = useRef<HTMLVideoElement>(null)
    const [jugando, setJugando] = useState(false)

    const reproducir = () => {
        const v = ref.current
        if (!v) return
        setJugando(true)
        v.muted = false
        v.play().catch(() => setJugando(false))
    }

    return (
        <div className={s.video}>
            <video ref={ref} playsInline preload="none" poster={`${ASSET}/testimonio-poster.webp`} controls={jugando}>
                <source src={`${ASSET}/testimonio.mp4`} type="video/mp4" />
            </video>
            {!jugando ? (
                <button type="button" className={s.videoTapa} onClick={reproducir} aria-label="Ver el testimonio en video">
                    <span className={s.play} aria-hidden="true">▶</span>
                    <span className={s.videoTexto}>
                        <b>Un cliente de Arena y Sol</b>
                        Su experiencia con Alimin · toca para ver
                    </span>
                </button>
            ) : null}
        </div>
    )
}
