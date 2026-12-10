'use client'

import Image from 'next/image'
import styles from './Testimonials.module.css'

const REVIEWS = [
    {
        initials: 'LB',
        name: 'Liz Beth',
        meta: 'Local Guide · 14 opiniones',
        time: 'Hace 16 semanas',
        gradient: 'linear-gradient(135deg,#4ba646,#325366)',
        text: 'Excelente experiencia. Trámite rápido, ágil y muy confiable. Todo fue claro y bien gestionado 😊',
    },
    {
        initials: 'RC',
        name: 'Romina Cabrera',
        meta: '2 opiniones · 11 fotos',
        time: 'Hace 16 semanas',
        gradient: 'linear-gradient(135deg,#76d845,#4ba646)',
        text: 'Excelente experiencia, la gestión fue rápida y eficaz, me tenían al tanto de todo. ¡Feliz con mi inversión!',
    },
    {
        initials: 'AP',
        name: 'Álvaro Pinto',
        meta: '2 opiniones',
        time: 'Hace 16 semanas',
        gradient: 'linear-gradient(135deg,#325366,#6ac28f)',
        text: 'Muy responsables, todo genial. La gestión fue fantástica y el terreno está en perfectas condiciones.',
    },
    {
        initials: 'RB',
        name: 'Reina Barrios',
        meta: 'Local Guide · 16 opiniones',
        time: 'Hace 3 meses',
        gradient: 'linear-gradient(135deg,#4ba646,#76d845)',
        text: 'Muy buenos los proyectos, cerca al centro del Tabo, opciones de pago y fácil de llegar.',
    },
]

// El comentario de Sebastián va junto a los demás (arriba solo van los videos).
const RESENA_DESTACADA = {
    initials: 'SU',
    name: 'Sebastián Ullbrish',
    meta: '2 opiniones · 18 fotos',
    time: 'Hace 50 semanas',
    gradient: 'linear-gradient(135deg,#4ba646,#76d845)',
    text: 'Excelente lugar, amo mi terreno aquí en El Tabo. Me costó confiar al principio, pero di el primer paso y hoy estoy feliz con mi inversión.',
}

const CINTILLO = [RESENA_DESTACADA, ...REVIEWS]

const CLIENT_PHOTOS = [1, 2, 3, 4, 5, 6]

// En celular los dos videos van en un carrusel horizontal.
const VIDEOS: { src: string; poster: string; titulo?: string; sub?: string }[] = [
    {
        src: '/assets/homepage-v2/video-testimonio-cliente.mp4',
        poster: '/assets/homepage-v2/video-testimonio-cliente-poster.webp',
        titulo: 'Un cliente de Arena y Sol',
        sub: 'Su experiencia invirtiendo con Alimin',
    },
    // La portada de Soledad ya trae su nombre y la pregunta grabados en el cuadro,
    // así que la tarjeta no repite el título encima (Nicolás, 10-12-2026).
    {
        src: '/videos/arena-y-sol/testimonio-soledad.mp4',
        poster: '/videos/arena-y-sol/testimonio-soledad-poster.webp',
    },
]

export default function Testimonials() {
    // Al reproducir uno se pausa el otro, para que no suenen los dos a la vez.
    const toggleVideo = (n: number) => {
        VIDEOS.forEach((_, i) => {
            const el = document.getElementById(`inicio-testimonio-${i}`) as HTMLVideoElement | null
            if (!el) return
            if (i !== n) { el.pause(); return }
            if (el.paused) el.play().catch(() => {}); else el.pause()
        })
    }

    return (
        <section className={styles.section} id="testimonios">
            <div className={styles.orb} />
            <div className={`container ${styles.inner}`}>
                <div className={styles.header}>
                    <span className={styles.kicker}>Clientes felices</span>
                    <h2 className={styles.title}>Lo que dicen nuestros clientes</h2>
                </div>

                <div className={styles.featuredGrid}>
                    {VIDEOS.map((v, i) => (
                        <div key={v.src} className={styles.videoCard}>
                            <video
                                id={`inicio-testimonio-${i}`}
                                src={v.src}
                                poster={v.poster}
                                preload="none"
                                playsInline
                                className={styles.video}
                            />
                            <div className={styles.videoClickArea} onClick={() => toggleVideo(i)} />
                            <div className={styles.videoGradient} />
                            <div className={styles.playBtn} onClick={() => toggleVideo(i)}>
                                <svg width="28" height="28" viewBox="0 0 24 24" fill="#fff" style={{ marginLeft: 4 }}>
                                    <path d="M8 5v14l11-7z" />
                                </svg>
                            </div>
                            {v.titulo && (
                                <div className={styles.videoCaption}>
                                    <div className={styles.videoCaptionTitle}>{v.titulo}</div>
                                    <div className={styles.videoCaptionDesc}>{v.sub}</div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
                <p className={styles.desliza} aria-hidden="true">Desliza para ver el otro video →</p>

                {/* PC: grilla de comentarios. Celular: cintillo que corre de izquierda a
                    derecha bajo el video (la copia extra solo sirve para el loop y va oculta). */}
                <div className={styles.reviewsGrid}>
                    <div className={styles.reviewsTrack}>
                    {[...CINTILLO, ...CINTILLO].map((r, i) => (
                        <div
                            key={i}
                            className={`${styles.reviewCard} ${i >= CINTILLO.length ? styles.reviewDup : ''}`}
                            aria-hidden={i >= CINTILLO.length ? true : undefined}
                        >
                            <div className={styles.reviewHeader}>
                                <div className={styles.reviewAvatar} style={{ background: r.gradient }}>
                                    {r.initials}
                                </div>
                                <div>
                                    <div className={styles.reviewName}>{r.name}</div>
                                    <div className={styles.reviewMeta}>{r.meta}</div>
                                </div>
                            </div>
                            <p className={styles.reviewText}>{r.text}</p>
                            <div className={styles.reviewTime}>{r.time}</div>
                        </div>
                    ))}
                    </div>
                </div>
            </div>

            <div className={styles.marqueeBand}>
                <h3 className={styles.marqueeTitle}>Nuestros nuevos clientes en Lomas del Mar</h3>
                <div className={styles.marqueeMask}>
                    <div className={styles.marqueeTrack}>
                        {[...CLIENT_PHOTOS, ...CLIENT_PHOTOS].map((n, i) => (
                            <div key={i} className={styles.marqueeCard}>
                                <Image
                                    src={`/assets/venta-terrenos/clients/testimonio-${n}.webp`}
                                    alt="Cliente Alimin en Lomas del Mar"
                                    width={200}
                                    height={250}
                                    className={styles.marqueeImg}
                                />
                                <div className={styles.marqueeGradient} />
                                <div className={styles.marqueeTag}>
                                    <span className={styles.marqueeTagDot} />
                                    Cliente verificado
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    )
}
