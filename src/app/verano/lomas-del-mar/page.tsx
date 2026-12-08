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

/* Nota 3: si el anuncio es de 390 m², su enlace trae ?terreno=390 y el H1
   cambia a "pie desde $2.500.000". También se reconoce el 390 en utm_content. */
export default async function LomasDelMarVeranoPage({
    searchParams,
}: {
    searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
    const sp = await searchParams
    const valor = (k: string) => (Array.isArray(sp[k]) ? sp[k]?.[0] : sp[k]) ?? ''
    const es390 = valor('terreno').includes('390') || valor('utm_content').includes('390')
    return <LomasDelMarVeranoClient terrenoInicial={es390 ? '390' : undefined} />
}
