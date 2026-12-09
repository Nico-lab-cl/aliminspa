/** Al arrancar el sitio deja lista la tabla de anexos de las reservas (lib/reservas-anexos.ts). */
export async function register() {
    if (process.env.NEXT_RUNTIME !== 'nodejs') return
    const { asegurarTabla } = await import('@/lib/reservas-anexos')
    void asegurarTabla().catch(error => console.error('[instrumentation] No se pudo preparar reservas_web_anexos:', error))
}
