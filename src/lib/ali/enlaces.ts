/**
 * Los enlaces que escribe Ali se muestran como botón, no como URL suelta
 * (Patricio y Nicolás, 29-11-2026: un link a la vista se ve sospechoso y la
 * gente no lo toca). Sirve en el navegador (chat web y /probar-ali); el CRM
 * tiene su copia en lib/aliRedes.ts para los botones de Instagram y Facebook.
 */

export interface BotonEnlace {
    titulo: string
    url: string
}

const URL_RE = /https?:\/\/[^\s<>"]+/g

const NOMBRE_ASESOR: Record<string, string> = { marcela: 'Marcela', orlando: 'Orlando', barbara: 'Bárbara' }

/** Título corto del botón (Meta acepta hasta 20 caracteres). */
export function tituloDeEnlace(url: string): string {
    const u = url.toLowerCase()
    // Botón de WhatsApp del asesor (oferta-asesor.ts): aliminspa.cl/wa/marcela?…
    const wa = u.match(/\/wa\/(marcela|orlando|barbara)\b/)
    if (wa) return `WhatsApp con ${NOMBRE_ASESOR[wa[1]]}`
    if (/google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/.test(u)) return 'Ver en Google Maps'
    if (/\/agendar-visita/.test(u)) return 'Agendar visita'
    if (/\/pagar\//.test(u)) return 'Pagar reserva'
    if (/\/reservar/.test(u)) return 'Reservar terreno'
    if (/\/verano\//.test(u)) return 'Ver la promoción'
    if (/libertad-y-alegria/.test(u)) return 'Ver el proyecto'
    if (/\/brochure|\/b\//.test(u)) return 'Ver la guía'
    if (/\/documentos\//.test(u)) return 'Abrir documento'
    if (/drive\.google\.com\/drive\/folders/.test(u)) return 'Ver fotos y videos'
    return 'Abrir enlace'
}

/** Saca los enlaces del texto y los devuelve como botones (máximo 3, sin repetir). */
export function separarEnlaces(texto: string): { texto: string; botones: BotonEnlace[] } {
    const botones: BotonEnlace[] = []
    const limpio = texto
        .replace(URL_RE, crudo => {
            // Puntuación pegada al final de la URL ("…/maps.)") no es parte del enlace.
            const url = crudo.replace(/[.,;:!?)\]]+$/, '')
            if (!botones.some(b => b.url === url) && botones.length < 3) botones.push({ titulo: tituloDeEnlace(url), url })
            return crudo.slice(url.length)
        })
        .replace(/[ \t]+([.,;:!?])/g, '$1')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    // Dos enlaces a Maps: el botón dice de qué proyecto es cada uno.
    const mapas = botones.filter(b => b.titulo === 'Ver en Google Maps')
    if (mapas.length > 1) {
        for (const b of mapas) {
            if (/lomas|-33.46/i.test(b.url)) b.titulo = 'Mapa Lomas del Mar'
            else if (/arena|-33.43/i.test(b.url)) b.titulo = 'Mapa Arena y Sol'
            else if (/libertad|-33.45/i.test(b.url)) b.titulo = 'Mapa Libertad'
        }
    }
    return { texto: limpio, botones }
}
