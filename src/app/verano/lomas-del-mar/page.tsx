import type { Metadata } from 'next'
import { SITE } from '@/lib/constants'
import LomasDelMarVeranoClient from './LomasDelMarVeranoClient'

/* Landing de verano de Lomas del Mar para los anuncios de Meta.
   Va con noindex y canonical a la página del proyecto, para no competir con
   ella en Google como contenido duplicado. */

export const metadata: Metadata = {
    title: 'Tu terreno en El Tabo con pie desde $1.500.000 | Lomas del Mar',
    description:
        'Promoción Minipie en Lomas del Mar, El Tabo. Cuotas en pesos desde $550.000 y sin evaluación bancaria. Arma tu plan de pago en dos pasos.',
    robots: { index: false, follow: false },
    alternates: { canonical: `${SITE.url}/proyectos/lomas-del-mar` },
}

/* Nota 3: si el anuncio es de 390 m², su enlace trae ?terreno=390 (o 390 en
   utm_content) y el H1 dice "pie desde $2.500.000".

   La página es estática a propósito: Cloudflare guarda el HTML 5 minutos y su
   clave ignora la query string (fbclid, utm). Si el servidor leyera
   ?terreno=390, el primero en entrar decidiría qué versión ven todos. Por eso
   el HTML trae los dos montos y este script, que corre antes de pintar la
   portada, marca <html data-terreno="390">: el CSS muestra el que corresponde
   sin parpadeo, y el componente lee la marca para elegir el plan inicial. */
const MARCAR_390 = `try{var q=new URLSearchParams(location.search);if((q.get('terreno')||'').indexOf('390')>-1||(q.get('utm_content')||'').indexOf('390')>-1)document.documentElement.setAttribute('data-terreno','390')}catch(e){}`

export default function LomasDelMarVeranoPage() {
    return (
        <>
            <script dangerouslySetInnerHTML={{ __html: MARCAR_390 }} />
            {/* El póster de la portada es el LCP: se pide de inmediato, solo el de la pantalla. */}
            <link rel="preload" as="image" href="/videos/verano/portada-pc-poster.webp" media="(min-width: 769px)" fetchPriority="high" />
            <link rel="preload" as="image" href="/videos/verano/portada-movil-poster.webp" media="(max-width: 768px)" fetchPriority="high" />
            <LomasDelMarVeranoClient />
        </>
    )
}
