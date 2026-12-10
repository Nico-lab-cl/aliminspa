import type { CSSProperties } from 'react'
import Link from 'next/link'
import s from './Navidad.module.css'

/* Decoración navideña. Todo es visual (aria-hidden) y no toca contenido ni SEO.
   Para quitarla después de Reyes basta con dejar NAVIDAD_ACTIVA en false. */
export const NAVIDAD_ACTIVA: boolean = true

/** Clase que pone en rojo un botón principal. Vacía cuando se apaga la Navidad. */
export const BTN_NAVIDAD = NAVIDAD_ACTIVA ? s.rojo : ''

const COLORES = ['#ffd766', '#f2453d', '#7be04f', '#fff1c2']

function Gorro() {
    return (
        <svg viewBox="0 0 64 52" width="100%" height="100%" focusable="false">
            <path d="M9 40C13 17 27 5 40 7c10 1 15 9 17 19-5-5-10-6-13-5 5 6 7 12 8 19z" fill="#d7262b" />
            <path d="M9 40C13 17 27 5 40 7c-9 4-16 14-18 33z" fill="#ef4a45" opacity=".55" />
            <rect x="4" y="36" width="53" height="13" rx="6.5" fill="#fff" />
            <path d="M10 46h41" stroke="#d9e2e6" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="57" cy="28" r="6" fill="#fff" />
        </svg>
    )
}

/** Gorro sobre el logo del menú. El contenedor debe ser position: relative. */
export function GorroLogo({ className = '' }: { className?: string }) {
    if (!NAVIDAD_ACTIVA) return null
    return <span className={`${s.gorroLogo} ${className}`} aria-hidden="true"><Gorro /></span>
}

/** Gorro de Ali: se ubica en porcentaje para acompañar todos sus tamaños. */
export function GorroAli() {
    if (!NAVIDAD_ACTIVA) return null
    return <span className={s.gorroAli} aria-hidden="true"><Gorro /></span>
}

/** Luces que cuelgan del borde inferior del menú. */
export function GuirnaldaLuces() {
    if (!NAVIDAD_ACTIVA) return null
    return (
        <span className={s.guirnalda} aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => (
                <span key={i} className={s.tramo}>
                    <svg className={s.cable} viewBox="0 0 100 12" preserveAspectRatio="none" focusable="false">
                        <path d="M0 0Q50 20 100 0" fill="none" stroke="#1f4d28" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                    </svg>
                    <span
                        className={s.ampolleta}
                        style={{ '--luz': COLORES[i % COLORES.length], animationDelay: `${(i % 4) * -0.7}s` } as CSSProperties}
                    />
                </span>
            ))}
        </span>
    )
}

/** Cintillo sobre el menú: Promoción Navidad Minipie, lleva a la landing
    (Nicolás, 10-12-2026). data-nosnippet: los buscadores no lo usan en el resumen. */
/* marcar=false en las landings con encabezado propio: así no se aplica el ajuste
   global de alto del menú (--navbar-height y #hero), que es solo para el Navbar. */
export function CintilloNavidad({ marcar = true, className = '' }: { marcar?: boolean; className?: string } = {}) {
    if (!NAVIDAD_ACTIVA) return null
    return (
        <Link
            href="/verano/lomas-del-mar"
            className={`${s.cintillo} crm-track-click ${className}`}
            data-nosnippet=""
            data-navidad-cintillo={marcar ? '' : undefined}
            data-crm-name="Promoción Minipie - Cintillo Navidad"
            data-crm-category="Promoción"
        >
            <span className={s.cintilloLargo} aria-hidden="true">✦</span>
            <b className={s.cintilloLargo}>Promoción Navidad Minipie: tu terreno en Lomas del Mar con pie desde $1.500.000</b>
            <b className={s.cintilloCorto}>Promo Navidad Minipie · pie desde $1.500.000</b>
            <em className={s.cintilloCta}>
                <i className={s.cintilloLargo}>Ver promoción </i>→
            </em>
        </Link>
    )
}

/** Destellos dorados lentos. Va dentro de una sección position: relative. */
export function DestellosNavidad() {
    if (!NAVIDAD_ACTIVA) return null
    return (
        <span className={s.destellos} aria-hidden="true">
            {Array.from({ length: 16 }, (_, i) => (
                <span
                    key={i}
                    className={s.destello}
                    style={{
                        left: `${(i * 37 + 5) % 97}%`,
                        top: `${(i * 23 + 16) % 88}%`,
                        '--t': `${5 + (i % 5)}s`,
                        '--d': `${-(i * 1.3)}s`,
                        '--tam': `${7 + (i % 4) * 3}px`,
                    } as CSSProperties}
                />
            ))}
        </span>
    )
}

/** Moño de regalo en la esquina superior derecha de una tarjeta. */
export function MonoNavidad() {
    if (!NAVIDAD_ACTIVA) return null
    return (
        <span className={s.mono} aria-hidden="true">
            <svg viewBox="0 0 100 100" width="100%" height="100%" focusable="false">
                <path d="M32 0H52L100 48V68z" fill="#c91f26" />
                <path d="M37 0h3l60 60v3z" fill="#ffd766" />
                <path d="M66 35C50 12 34 18 40 30c4 8 16 8 26 5z" fill="#e6353a" />
                <path d="M66 35C90 50 84 67 72 61c-8-4-8-16-6-26z" fill="#e6353a" />
                <path d="M62 33C52 22 44 22 46 28c2 4 9 6 16 5zM68 39c11 10 11 18 5 16-4-2-6-9-5-16z" fill="#a3161c" />
                <path d="M64 38L44 52l10 2 2 10 12-25z" fill="#d7262b" />
                <circle cx="66" cy="35" r="7" fill="#f2514e" />
            </svg>
        </span>
    )
}

/** Separador entre secciones: pino, estrellas de mar y conchitas. */
export function SeparadorNavidad({ fondo = 'transparent' }: { fondo?: string }) {
    if (!NAVIDAD_ACTIVA) return null
    const rama = (
        <g stroke="#3c8f43" strokeWidth="2.6" strokeLinecap="round" fill="none">
            <path d="M0 24H112" stroke="#6b4a2c" />
            {Array.from({ length: 13 }, (_, i) => (
                <path key={i} d={`M${10 + i * 8} 24l-9 -${7 + (i % 3) * 2}M${10 + i * 8} 24l-9 ${7 + (i % 3) * 2}`} />
            ))}
        </g>
    )
    return (
        <div className={s.separador} style={{ background: fondo }} aria-hidden="true">
            <svg viewBox="0 0 360 48" focusable="false">
                <g transform="translate(12 0)">{rama}</g>
                <g transform="translate(348 0) scale(-1 1)">{rama}</g>
                <circle cx="62" cy="31" r="5" fill="#d7262b" />
                <circle cx="298" cy="31" r="5" fill="#d7262b" />
                <g transform="translate(142 25)">
                    <path d="M-12 8C-14-6-6-13 0-13S14-6 12 8L0 13z" fill="#f6d9b8" stroke="#d3a577" strokeWidth="1.5" />
                    <path d="M0 11V-11M-2 11L-8-7M2 11L8-7" stroke="#d3a577" strokeWidth="1.3" />
                </g>
                <path d="M180 3c4 0 5 11 8 14s14 3 15 6-9 9-10 12 4 12 1 14-10-5-14-5-11 7-14 5 2-10 1-14-11-9-10-12 12-3 15-6 4-14 8-14z" fill="#ffc94d" stroke="#e0a020" strokeWidth="1.5" />
                <g fill="#e0a020"><circle cx="180" cy="26" r="2" /><circle cx="180" cy="14" r="1.5" /><circle cx="191" cy="24" r="1.5" /><circle cx="169" cy="24" r="1.5" /></g>
                <g transform="translate(218 25)">
                    <path d="M-12 8C-14-6-6-13 0-13S14-6 12 8L0 13z" fill="#f6d9b8" stroke="#d3a577" strokeWidth="1.5" />
                    <path d="M0 11V-11M-2 11L-8-7M2 11L8-7" stroke="#d3a577" strokeWidth="1.3" />
                </g>
            </svg>
        </div>
    )
}

/** Horizonte de playa con una palmera iluminada, justo encima del footer. */
export function HorizonteNavidad() {
    if (!NAVIDAD_ACTIVA) return null
    const luces = [[92, 92], [97, 78], [94, 64], [99, 50], [72, 40], [56, 50], [126, 38], [142, 50], [84, 27], [116, 25], [46, 38], [152, 38]]
    return (
        <div className={s.horizonte} aria-hidden="true">
            <svg className={s.mar} viewBox="0 0 1200 130" preserveAspectRatio="none" focusable="false">
                <path d="M0 62H1200V130H0z" fill="#1f6b7d" />
                <path d="M0 76Q150 68 300 76T600 76T900 76T1200 76V130H0z" fill="#2b8798" />
                <path d="M0 100Q200 86 420 98T820 98T1200 92V130H0z" fill="#e9cf9f" />
            </svg>
            <span className={s.sol} />
            <svg className={s.palmera} viewBox="0 0 200 130" focusable="false">
                <path d="M86 122Q104 78 96 34l8 0Q114 80 100 122z" fill="#5a3d26" />
                <g fill="none" stroke="#2f7d3a" strokeWidth="8" strokeLinecap="round">
                    <path d="M100 34Q74 22 44 46" /><path d="M100 34Q124 20 156 46" /><path d="M100 34Q84 8 52 18" /><path d="M100 34Q116 6 148 18" /><path d="M100 34Q96 14 100 8" /><path d="M100 34Q82 40 70 62" /><path d="M100 34Q120 40 130 62" />
                </g>
                {luces.map(([x, y], i) => (
                    <circle key={i} className={s.luzPalma} cx={x} cy={y} r="3.4" fill={COLORES[i % 4]} style={{ animationDelay: `${i * -0.45}s` }} />
                ))}
                <path d="M100 -1l2.6 6.2 6.7.6-5.1 4.4 1.5 6.6-5.7-3.5-5.7 3.5 1.5-6.6-5.1-4.4 6.7-.6z" fill="#ffd766" />
                <g><rect x="122" y="106" width="22" height="18" rx="2" fill="#d7262b" /><path d="M131 106h4v18h-4z" fill="#ffd766" /><path d="M133 106c-8-2-10-9-5-9 3 0 5 5 5 9 0-4 2-9 5-9 5 0 3 7-5 9z" fill="#ffd766" /></g>
            </svg>
        </div>
    )
}
