import React from 'react';
import s from './Qori.module.css';

/**
 * Qori, el personaje de Binaqor, vestido con los verdes de Alimin.
 *
 * Las formas salen de ali-ia-empresas/marca/taller/monito.js. Regla de la
 * marca: cambia de color, nunca de forma. Todo se mueve con CSS, sin librerías
 * ni cuadros por JavaScript, porque el botón está en todas las páginas.
 */

export type EstadoQori = 'espera' | 'saluda' | 'escucha' | 'escribe' | 'contesta';

const CUERPO =
    'M32 22.93A13.5 13.5 0 0 1 55.5 32C55.5 38.5 64.5 42 64.5 53C64.5 64 52 69 32 69C12 69 -.5 64 -.5 53C-.5 42 8.5 38.5 8.5 32A13.5 13.5 0 0 1 32 22.93Z';
/** El mismo cuerpo, más largo, para la cara recortada en un círculo. */
const CUERPO_LARGO =
    'M32 22.93A13.5 13.5 0 0 1 55.5 32C55.5 38.5 64.5 42 64.5 53V95H-.5V53C-.5 42 8.5 38.5 8.5 32A13.5 13.5 0 0 1 32 22.93Z';

function Ojo({ x, mira }: { x: number; mira: number }) {
    return (
        <g className={s.ojo}>
            <circle className={s.blanco} cx={x} cy="32" r="9.4" />
            <g className={s.pupila}>
                <circle cx={x + mira} cy="32.6" r="5.4" fill="var(--qori-pupila)" />
                <circle cx={x + mira + 1.9} cy="30.3" r="1.8" fill="#fff" />
            </g>
        </g>
    );
}

function Cara() {
    return (
        <>
            <g className={s.ojos}>
                <Ojo x={22} mira={1.5} />
                <Ojo x={42} mira={-1.5} />
            </g>
            <path className={s.feliz} d="M15.5 34Q22 24.5 28.5 34M35.5 34Q42 24.5 48.5 34" />
            <g className={s.mejillas}>
                <circle cx="9" cy="49.5" r="3.8" />
                <circle cx="55" cy="49.5" r="3.8" />
            </g>
            <path className={s.boca} d="M24 49.5Q32 59.5 40 49.5" />
            <path className={s.bocaAbierta} d="M24 49.5Q32 64.5 40 49.5Z" />
            <g className={s.puntos}>
                <circle cx="23.5" cy="53" r="3" />
                <circle cx="32" cy="53" r="3" />
                <circle cx="40.5" cy="53" r="3" />
            </g>
        </>
    );
}

function Extremidades() {
    return (
        <>
            <path d="M21 62v14M43 62v14" />
            <g className={s.brazoIzq}>
                <path d="M4.5 49V30" />
            </g>
            <g className={s.brazoDer}>
                <path d="M59.5 49V68" />
            </g>
        </>
    );
}

/** Qori de cuerpo entero. El borde blanco lo separa del menú y del pie, que son del mismo verde. */
export function QoriCuerpo({ estado = 'espera', className = '' }: { estado?: EstadoQori; className?: string }) {
    return (
        <svg viewBox="-20 8 104 80" className={`${s.qori} ${className}`} data-estado={estado} aria-hidden="true">
            <g className={s.borde}>
                <Extremidades />
                <path d={CUERPO} />
            </g>
            <g className={s.palos}>
                <Extremidades />
            </g>
            <path d={CUERPO} fill="var(--qori-cuerpo)" />
            <Cara />
        </svg>
    );
}

/** La cara en un círculo: la foto de quien atiende. */
export function QoriCara({ estado = 'espera', className = '' }: { estado?: EstadoQori; className?: string }) {
    return (
        <svg viewBox="0 0 100 100" className={`${s.qori} ${s.cara} ${className}`} data-estado={estado} aria-hidden="true">
            <rect width="100" height="100" fill="#fff" />
            <g transform="translate(50 49) scale(1.46) translate(-32 -42)">
                <path d={CUERPO_LARGO} fill="var(--qori-cuerpo)" />
                <Cara />
            </g>
        </svg>
    );
}

/**
 * La palabra "Qori" se escribe sola y la Q y la o son sus dos ojos
 * (idea de Nicolás, 31-12-2026).
 *
 * - "escribe": queda la palabra con los ojos vivos. Es el "escribiendo..." del chat.
 * - "nace": la Q y la o se juntan como en el logo y sale el personaje a saludar.
 */
export function QoriNombre({ modo, className = '' }: { modo: 'escribe' | 'nace'; className?: string }) {
    return (
        <svg
            viewBox={modo === 'nace' ? '0 4 104 80' : '4 6 96 42'}
            className={`${s.qori} ${s.nombre} ${modo === 'nace' ? s.nace : s.escribe} ${className}`}
            data-estado={modo === 'nace' ? 'saluda' : 'espera'}
            aria-hidden="true"
        >
            <g className={s.todo}>
                {modo === 'nace' && (
                    <g className={s.sale}>
                        <g className={s.palos}>
                            <Extremidades />
                        </g>
                        <path d={CUERPO} fill="var(--qori-cuerpo)" />
                    </g>
                )}

                <g className={s.trazo}>
                    <path className={s.cola} pathLength={1} d="M27 37L33.5 43.5" />
                    <circle className={s.anilloQ} pathLength={1} cx="22" cy="32" r="10" transform="rotate(-90 22 32)" />
                    <g className={s.correO}>
                        <circle className={s.anilloO} pathLength={1} cx="50" cy="32" r="10" transform="rotate(-90 50 32)" />
                    </g>
                    <g className={s.resto}>
                        <path className={s.letraR} pathLength={1} d="M72 42V22.5M72 32Q72 22.5 81 22.5" />
                        <path className={s.letraI} pathLength={1} d="M92 23.5V42" />
                    </g>
                </g>
                <g className={s.resto}>
                    <circle className={s.puntoI} cx="92" cy="13" r="4.3" />
                </g>

                <g className={s.ojos}>
                    <Ojo x={22} mira={1.5} />
                    <g className={s.correO}>
                        <Ojo x={50} mira={-1.5} />
                    </g>
                </g>

                {modo === 'nace' && (
                    <g className={s.sonrie}>
                        <g className={s.mejillas}>
                            <circle cx="9" cy="49.5" r="3.8" />
                            <circle cx="55" cy="49.5" r="3.8" />
                        </g>
                        <path className={s.boca} d="M24 49.5Q32 59.5 40 49.5" />
                    </g>
                )}
            </g>
        </svg>
    );
}
