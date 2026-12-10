'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import styles from './Gracias.module.css'

/* La landing de verano de Lomas del Mar manda a /gracias?plan=contado a quien
   eligió "Contado": además le mostramos Arena y Sol.

   Se lee en el navegador y no en el servidor: /gracias es estática y Cloudflare
   guarda su HTML ignorando la query string, así que si la página dependiera
   de ?plan, el primero en entrar decidiría qué ven todos. */
export default function SugerenciaContado() {
    const [prefiereContado, setPrefiereContado] = useState(false)
    useEffect(() => {
        setPrefiereContado(new URLSearchParams(window.location.search).get('plan') === 'contado')
    }, [])
    if (!prefiereContado) return null
    return (
        <section className={styles.infoSection} style={{ backgroundColor: '#ffffff' }}>
            <div className={styles.container} style={{ textAlign: 'center' }}>
                <h2 className={styles.sectionTitle}>¿Prefieres pagar al contado? Conoce Arena y Sol</h2>
                <div className={styles.sectionDivider} />
                <p style={{ maxWidth: 640, margin: '0 auto 24px', lineHeight: 1.7, color: '#4B5563' }}>
                    Además de Lomas del Mar, tu asesor puede contarte de Arena y Sol, nuestro otro proyecto en El Tabo.
                </p>
                <Link href="/proyectos/arena-y-sol" className="btn btn-primary btn-lg">
                    Ver Arena y Sol
                </Link>
            </div>
        </section>
    )
}
