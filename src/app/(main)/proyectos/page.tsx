import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { PROJECTS, SITE } from '@/lib/constants'
import AnimatedSection from '@/components/ui/AnimatedSection'
import { BreadcrumbSchema } from '@/components/seo/JsonLd'
import MetaTrackPageView from '@/components/analytics/MetaTrackPageView'
import styles from './page.module.css'
import PromoMinipie from '@/components/sections/PromoMinipie'
import { BTN_NAVIDAD, MonoNavidad } from '@/components/navidad/Navidad'

export const metadata: Metadata = {
    title: 'Proyectos Inmobiliarios en El Tabo | Terrenos en Venta',
    description: 'Explora nuestros proyectos de terrenos urbanizados en El Tabo: Lomas del Mar, Arena y Sol, y Libertad y Alegría. Terrenos con rol propio desde 200 m².',
    alternates: {
        canonical: `${SITE.url}/proyectos`,
    },
}

// Fotos nuevas de cada proyecto (4:5, 1080×1350). Mientras un proyecto no tenga
// foto nueva se muestra su flyer actual completo.
const FOTOS: Record<string, string | undefined> = {
    'lomas-del-mar': '/assets/proyectos/lomas-del-mar-v2.webp',
    'arena-y-sol': '/assets/proyectos/arena-y-sol.webp',
    'libertad-y-alegria': '/assets/proyectos/libertad-y-alegria.webp',
}

// Iconos de las características (trazo blanco dentro de un círculo verde).
const ICONO_CHECK = <path d="M5 12.5l4.5 4.5L19 7.5" />
const ICONOS: Record<string, ReactNode> = {
    // Escritura / documento con sello
    'Rol Propio': (
        <>
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5" />
            <path d="M9 13h6M9 17h4" />
        </>
    ),
    // Gota de agua
    'Agua Certificada': <path d="M12 3.5c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0c0-3.1 2.5-6.3 6-10.5z" />,
    // Rayo
    'Luz Eléctrica': <path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z" />,
    // Portón con rejas
    'Portón Automático': (
        <>
            <path d="M3 21V8l9-4.5L21 8v13" />
            <path d="M7 21v-9h10v9M10 12v9M14 12v9" />
        </>
    ),
    // Camino
    'Acceso Pavimentado': (
        <>
            <path d="M8 3L4 21M16 3l4 18" />
            <path d="M12 4v3M12 10.5v3M12 17v3" />
        </>
    ),
}

export default function ProyectosPage() {
    return (
        <>
            <MetaTrackPageView 
                eventName="ViewContent"
                customData={{ 
                    content_category: 'Real Estate Catalog',
                }} 
            />
            <BreadcrumbSchema
                items={[
                    { name: 'Inicio', url: SITE.url },
                    { name: 'Proyectos', url: `${SITE.url}/proyectos` },
                ]}
            />
            
            <div className={styles.page}>
                <div className="container">
                    <AnimatedSection>
                        <div className={styles.intro}>
                            <div className={styles.titleContainer}>
                                <div className={styles.titleLine}></div>
                                <h1 className={styles.title}>Nuestros Proyectos</h1>
                                <div className={styles.titleLine}></div>
                            </div>
                        </div>
                    </AnimatedSection>

                    {/* La promoción Minipie va primero y destaca sobre los tres proyectos (Nicolás, 10-12-2026). */}
                    <PromoMinipie origen="Proyectos" />

                    {/* PC: 3 columnas. Celular y tablet: carrusel manual que se desliza con
                        el dedo, dejando ver parte de la siguiente tarjeta. */}
                    <div className={styles.grid}>
                        {PROJECTS.map((project) => {
                            const foto = FOTOS[project.id]
                            const vendido = project.status === 'Proyecto Vendido'
                            const plan = project.financing.options[0]
                            return (
                                <article key={project.id} className={`${styles.card} ${vendido ? styles.cardVendido : ''}`}>
                                    <div className={`${styles.imageWrapper} ${foto ? '' : styles.imageFlyer}`}>
                                        <Image
                                            src={foto || project.image}
                                            alt={`${project.name} - Proyecto de terrenos en El Tabo`}
                                            fill
                                            className={styles.image}
                                            sizes="(max-width: 600px) 84vw, (max-width: 1024px) 46vw, 380px"
                                        />
                                        {!vendido && <MonoNavidad />}
                                        <span className={styles.statusBadge}>{project.status}</span>
                                    </div>

                                    <div className={styles.cardBody}>
                                        <h2 className={styles.projectTitle}>{project.name}</h2>
                                        <h3 className={styles.subtitle}>{project.tagline}</h3>
                                        <p className={styles.lotInfo}>Terrenos urbanizados de {project.lotSize}</p>

                                        <ul className={styles.features}>
                                            {project.features.map((f) => (
                                                <li key={f} className={styles.feature}>
                                                    <span className={styles.featureIcon} aria-hidden="true">
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                            {ICONOS[f] ?? ICONO_CHECK}
                                                        </svg>
                                                    </span>
                                                    <span className={styles.featureText}>{f}</span>
                                                </li>
                                            ))}
                                        </ul>

                                        {!vendido && 'pie' in plan && (
                                            <div className={styles.precios}>
                                                <div>
                                                    <span className={styles.precioLabel}>Pie desde</span>
                                                    <span className={styles.precioValor}>{plan.pie}</span>
                                                </div>
                                                {'cuotaReferencial' in plan && (
                                                    <div>
                                                        <span className={styles.precioLabel}>Cuota ref.</span>
                                                        <span className={styles.precioValor}>{plan.cuotaReferencial}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <p className={styles.description}>{project.description}</p>

                                        <div className={styles.buttonContainer}>
                                            <Link
                                                href={project.externalUrl || `/proyectos/${project.slug}`}
                                                target={project.externalUrl ? '_blank' : undefined}
                                                rel={project.externalUrl ? 'noopener noreferrer' : undefined}
                                                className={`${styles.btnAction} btn-destello ${BTN_NAVIDAD}`}
                                            >
                                                Más info &raquo;
                                            </Link>
                                        </div>
                                    </div>
                                </article>
                            )
                        })}
                    </div>
                    <p className={styles.deslizaHint} aria-hidden="true">Desliza para ver más proyectos →</p>
                </div>
            </div>
        </>
    )
}
