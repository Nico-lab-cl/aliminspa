import Image from 'next/image'
import LocationMap from './LocationMap'
import styles from './StrategicLocation.module.css'

export default function StrategicLocation() {
    return (
        <section className={styles.section} id="ubicacion">
            <div className={styles.bgWrapper}>
                {/* Antes, foto de Pexels a 2400 px (~650 KB) bajada al abrir la
                    portada. Ver HomeContactForm. */}
                <Image
                    src="/assets/homepage-v2/costa-ubicacion.webp"
                    alt="Costa del Litoral Central de Chile"
                    className={styles.bgImage}
                    fill
                    sizes="100vw"
                />
            </div>
            <div className={styles.overlay} />

            <div className={styles.inner}>
                <div className={styles.header}>
                    <div className={styles.kickerRow}>
                        <span className={styles.rule} />
                        <span className={styles.kicker}>Ubicación Estratégica</span>
                        <span className={styles.rule} />
                    </div>
                    <h2 className={styles.title}>Terrenos en el Litoral Central de Chile</h2>
                    <p className={styles.tagline}>A solo 8 minutos de la playa</p>
                    <p className={styles.desc}>
                        Nuestros proyectos se ubican en El Tabo, a 8 minutos de la playa en auto, supermercados,
                        centros comerciales, terminal de buses y la ruta que conecta con Santiago.
                    </p>
                </div>

                <LocationMap />
            </div>
        </section>
    )
}
