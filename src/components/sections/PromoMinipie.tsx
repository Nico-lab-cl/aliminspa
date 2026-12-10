import Link from 'next/link'
import Image from 'next/image'
import { Gift, ArrowRight, MapPin } from 'lucide-react'
import { MonoNavidad } from '@/components/navidad/Navidad'
import styles from './PromoMinipie.module.css'

/* Promoción Navidad Minipie (Nicolás, 10-12-2026): bloque destacado que lleva
   a la landing /verano/lomas-del-mar. Va en la portada, bajo el cintillo que
   se mueve, y en /proyectos, sobre los tres proyectos. Los valores son los de
   src/app/verano/lomas-del-mar/planes.ts: si cambia un precio, cambiar aquí. */

export const URL_PROMO_MINIPIE = '/verano/lomas-del-mar'

const PLANES = [
    { m2: '200 m²', pie: '$1.500.000', cuotas: '71 cuotas desde $550.000' },
    { m2: '390 m²', pie: '$3.500.000', cuotas: '81 cuotas desde $550.000' },
]

export default function PromoMinipie({ origen }: { origen: 'Inicio' | 'Proyectos' }) {
    return (
        <section className={`${styles.seccion} ${origen === 'Proyectos' ? styles.enProyectos : ''}`} aria-labelledby={`promo-minipie-${origen}`}>
            <Link
                href={URL_PROMO_MINIPIE}
                className={`${styles.tarjeta} crm-track-click`}
                data-crm-name={`Promoción Minipie - ${origen}`}
                data-crm-category="Promoción"
            >
                <div className={styles.foto}>
                    <Image
                        src="/videos/verano/portada-pc-poster.webp"
                        alt="Vista aérea de Lomas del Mar con el mar de El Tabo al fondo"
                        fill
                        sizes="(max-width: 860px) 100vw, 560px"
                    />
                    <span className={styles.fotoVelo} aria-hidden />
                    <span className={styles.fotoLugar}>
                        <MapPin size={14} aria-hidden /> Lomas del Mar · El Tabo
                    </span>
                </div>

                <div className={styles.contenido}>
                    <MonoNavidad />
                    <span className={styles.etiqueta}>
                        <Gift size={15} aria-hidden /> Promoción Navidad Minipie
                    </span>
                    <h2 className={styles.titulo} id={`promo-minipie-${origen}`}>
                        Tu terreno en Lomas del Mar con pie desde <em>$1.500.000</em>
                    </h2>
                    <p className={styles.bajada}>
                        Crédito directo en pesos, sin banco. Terrenos de 200 y 390 m² a 10 minutos en auto de la playa de El Tabo.
                    </p>

                    <ul className={styles.planes}>
                        {PLANES.map((p) => (
                            <li key={p.m2}>
                                <span className={styles.planM2}>{p.m2}</span>
                                <span className={styles.planPie}>
                                    Pie <strong>{p.pie}</strong>
                                </span>
                                <span className={styles.planCuotas}>{p.cuotas}</span>
                            </li>
                        ))}
                    </ul>

                    <span className={styles.boton}>
                        Ver la promoción Minipie <ArrowRight size={18} aria-hidden />
                    </span>
                    <span className={styles.nota}>Cupos limitados, hasta agotarlos.</span>
                </div>
            </Link>
        </section>
    )
}
