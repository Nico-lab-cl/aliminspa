import type { Metadata } from 'next'
import { SITE } from '@/lib/constants'
import { BreadcrumbSchema } from '@/components/seo/JsonLd'
import MetaTrackPageView from '@/components/analytics/MetaTrackPageView'
import LibertadYAlegriaClient from './LibertadYAlegriaClient'

/* La landing vive fuera del grupo (main) a propósito, igual que Lomas del Mar
   y Arena y Sol: trae su propio header y footer, así que no debe heredar el
   Navbar global. La URL /proyectos/libertad-y-alegria no cambia. */

export const metadata: Metadata = {
    title: 'Libertad y Alegría | Últimos Terrenos de 400 m² en El Tabo',
    description:
        'Últimos terrenos 100% urbanizados de 400 m² en Libertad y Alegría, condominio cerrado en El Tabo a 10 minutos de la playa. Rol propio, agua certificada y luz eléctrica. Pago al contado.',
    alternates: { canonical: `${SITE.url}/proyectos/libertad-y-alegria` },
    openGraph: {
        type: 'website',
        locale: 'es_CL',
        url: `${SITE.url}/proyectos/libertad-y-alegria`,
        siteName: SITE.name,
        title: 'Libertad y Alegría | Últimos Terrenos de 400 m² en El Tabo',
        description:
            'Terrenos de 400 m² en un condominio cerrado de El Tabo, a 10 minutos de la playa. Rol propio, agua certificada y luz eléctrica.',
        images: [
            {
                url: '/images/libertad-y-alegria/og.webp',
                width: 1280,
                height: 720,
                alt: 'Áreas verdes del condominio Libertad y Alegría en El Tabo',
            },
        ],
    },
}

export default function LibertadYAlegriaPage() {
    return (
        <>
            <MetaTrackPageView
                customData={{
                    content_name: 'Libertad y Alegría',
                    content_category: 'Real Estate',
                    content_type: 'product',
                }}
            />
            <BreadcrumbSchema
                items={[
                    { name: 'Inicio', url: SITE.url },
                    { name: 'Proyectos', url: `${SITE.url}/proyectos` },
                    { name: 'Libertad y Alegría', url: `${SITE.url}/proyectos/libertad-y-alegria` },
                ]}
            />
            <LibertadYAlegriaClient />
        </>
    )
}
