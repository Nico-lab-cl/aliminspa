import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  images: {
    unoptimized: false,
    formats: ['image/webp'],
    // Las imágenes optimizadas se guardan 7 días (por defecto, 4 horas).
    minimumCacheTTL: 604800,
  },
  // Los archivos de /public salían con 4 horas de caché (lo que pone
  // Cloudflare cuando el servidor no dice nada): el visitante que volvía al
  // día siguiente los bajaba de nuevo. Las fuentes no cambian nunca; para
  // fotos y videos, 7 días. Si se reemplaza una foto con el mismo nombre,
  // purgar la caché de Cloudflare o, mejor, subirla con otro nombre.
  async headers() {
    const semana = 'public, max-age=604800, stale-while-revalidate=86400';
    return [
      { source: '/fonts/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/images/:path*', headers: [{ key: 'Cache-Control', value: semana }] },
      { source: '/assets/:path*', headers: [{ key: 'Cache-Control', value: semana }] },
      { source: '/videos/:path*', headers: [{ key: 'Cache-Control', value: semana }] },
    ];
  },
  async redirects() {
    return [
      // El post de DICOM se sacó (10-12-2026): Alimin sí revisa la situación de deudas.
      { source: '/blog/comprar-terreno-financiamiento-directo-dicom', destination: '/credito', permanent: true },
      // Las dos páginas competían por "venta de terrenos / terrenos baratos en
      // el litoral central" (canibalización, mapa SEO del 2-nov-2026). Queda la
      // de terrenos baratos; la autoridad de esta pasa con el 301.
      {
        source: '/venta-de-terrenos-litoral-central',
        destination: '/terrenos-baratos-en-la-playa-litoral-central-chile',
        statusCode: 301,
      },
      // Enlaces cortos de los brochures para que los asesores los peguen a
      // mano. Van a la página (que mide en Clarity) y no al PDF directo.
      { source: '/lomas.pdf', destination: '/brochure/lomas-del-mar', permanent: false },
      { source: '/lomas', destination: '/brochure/lomas-del-mar', permanent: false },
      { source: '/arena-y-sol.pdf', destination: '/brochure/arena-y-sol', permanent: false },
      { source: '/arenaysol', destination: '/brochure/arena-y-sol', permanent: false },
    ];
  },
};

export default nextConfig;
