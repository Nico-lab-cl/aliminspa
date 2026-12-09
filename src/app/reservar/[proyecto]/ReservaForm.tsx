'use client'

import { useState, type FormEvent } from 'react'
import ConsentimientoFormulario, { useConsentimiento } from '@/components/consent/ConsentimientoFormulario'
import { REGIONES_Y_COMUNAS } from '@/lib/regiones-chile'
import { CORREO_VALIDO, formatearRut, normalizarCelular, normalizarRut } from '@/lib/validar-reserva'
import s from './reserva.module.css'

export interface LoteOpcion {
    ref: string
    /** Lo que se ve en el botón: "P45" o "22". */
    corto: string
    /** Lo que se ve en el resumen: "Terreno P45" o "Etapa 1 · Terreno 22". */
    etiqueta: string
    /** Para agrupar los botones (las etapas de Lomas del Mar). */
    grupo?: string
    /** Superficie comercial, para mostrarla bajo el número. */
    area?: number
    monto: number
}

interface Props {
    proyecto: { slug: string; nombre: string }
    lotes: LoteOpcion[]
    loteInicial: string | null
    origen: string | null
    utm: Record<string, string | null>
}

/** Los mismos datos que pide aliminlomasdelmar.com al reservar. */
type Campo =
    'nombre' | 'rut' | 'email' | 'celular' | 'estado_civil' | 'profesion' | 'nacionalidad' | 'calle' | 'numero' | 'region' | 'comuna'
type Paso = 1 | 2 | 3 | 4

const CAMPOS: Campo[] = [
    'nombre',
    'rut',
    'email',
    'celular',
    'estado_civil',
    'profesion',
    'nacionalidad',
    'calle',
    'numero',
    'region',
    'comuna',
]
const ESTADOS_CIVILES = ['Soltero/a', 'Casado/a', 'Viudo/a', 'Divorciado/a']
const URL_CMF = 'https://conocetudeuda.cmfchile.cl/'
const MAX_MB = 8

const clp = (n: number) => '$' + n.toLocaleString('es-CL')
const peso = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`)

const PASOS: { n: Paso; texto: string }[] = [
    { n: 1, texto: 'Terreno' },
    { n: 2, texto: 'Tus datos' },
    { n: 3, texto: 'Contado o crédito' },
    { n: 4, texto: 'Pago' },
]

/** Qué está mal en cada campo, o null si está bien. */
function problema(campo: Campo, valor: string): string | null {
    const v = valor.trim()
    switch (campo) {
        case 'nombre':
            return v.split(/\s+/).length >= 2 ? null : 'Escribe tu nombre y apellido.'
        case 'rut':
            return normalizarRut(v) ? null : 'Revisa tu RUT, el dígito verificador no calza.'
        case 'email':
            return CORREO_VALIDO.test(v) ? null : 'Revisa tu correo.'
        case 'celular':
            return normalizarCelular(v) ? null : 'Escribe un celular de 9 dígitos, por ejemplo 9 1234 5678.'
        case 'estado_civil':
            return v ? null : 'Elige tu estado civil.'
        case 'profesion':
            return v ? null : 'Escribe tu profesión u oficio.'
        case 'nacionalidad':
            return v ? null : 'Escribe tu nacionalidad.'
        case 'calle':
            return v ? null : 'Escribe la calle o pasaje.'
        case 'numero':
            return v ? null : 'Escribe el número.'
        case 'region':
            return v ? null : 'Elige tu región.'
        case 'comuna':
            return v ? null : 'Elige tu comuna.'
    }
}

/** Manda a la persona a pagar con un formulario POST, como pide Transbank. */
function irAPagar(url: string, token: string) {
    const form = document.createElement('form')
    form.method = 'POST'
    form.action = url
    const campo = document.createElement('input')
    campo.type = 'hidden'
    campo.name = 'token_ws'
    campo.value = token
    form.appendChild(campo)
    document.body.appendChild(form)
    form.submit()
}

export function Tarjetas() {
    return (
        <span className={s.tarjetas}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src="/images/reservar/tarjetas.webp"
                alt="Visa, Mastercard, Magna, American Express, Diners Club y Redcompra"
                width={861}
                height={120}
                loading="lazy"
            />
        </span>
    )
}

export default function ReservaForm({ proyecto, lotes: lotesIniciales, loteInicial, origen, utm }: Props) {
    const [lotes, setLotes] = useState(lotesIniciales)
    const [lote, setLote] = useState<string | null>(loteInicial)
    const [paso, setPaso] = useState<Paso>(1)
    const [form, setForm] = useState<Record<Campo, string>>({
        nombre: '',
        rut: '',
        email: '',
        celular: '',
        estado_civil: '',
        profesion: '',
        nacionalidad: 'Chilena',
        calle: '',
        numero: '',
        region: '',
        comuna: '',
    })
    const [tocados, setTocados] = useState<Partial<Record<Campo, boolean>>>({})
    const [formaPago, setFormaPago] = useState<'' | 'contado' | 'credito'>('')
    const [informe, setInforme] = useState<File | null>(null)
    const [errorInforme, setErrorInforme] = useState('')
    const [autorizaInforme, setAutorizaInforme] = useState(false)
    const [acepta, setAcepta] = useState(false)
    const [estado, setEstado] = useState<'listo' | 'enviando' | 'error'>('listo')
    const [error, setError] = useState('')
    const consentimiento = useConsentimiento()
    const elegido = lotes.find(l => l.ref === lote) || null
    const monto = elegido?.monto ?? lotes[0]?.monto ?? 0
    const grupos = lotes.reduce<Record<string, LoteOpcion[]>>((acc, l) => {
        ;(acc[l.grupo || ''] ||= []).push(l)
        return acc
    }, {})
    const nombresGrupos = Object.keys(grupos)
    const [grupo, setGrupo] = useState<string>(lotesIniciales.find(l => l.ref === loteInicial)?.grupo ?? nombresGrupos[0] ?? '')
    const grupoVisible = grupos[grupo] ? grupo : (nombresGrupos[0] ?? '')
    const datosOk = CAMPOS.every(c => !problema(c, form[c]))
    const informeOk = formaPago === 'contado' || (formaPago === 'credito' && !!informe && autorizaInforme)
    const comunas = REGIONES_Y_COMUNAS.find(r => r.name === form.region)?.communes ?? []

    const cambiar = (campo: Campo) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const valor = campo === 'rut' ? formatearRut(e.target.value) : e.target.value
        setForm(f => ({ ...f, [campo]: valor, ...(campo === 'region' ? { comuna: '' } : {}) }))
    }
    const tocar = (campo: Campo) => () => setTocados(t => ({ ...t, [campo]: true }))

    const elegirInforme = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0] || null
        e.target.value = ''
        setErrorInforme('')
        if (!f) return
        if (f.size > MAX_MB * 1024 * 1024) {
            setErrorInforme(`El archivo pesa más de ${MAX_MB} MB. Súbelo en PDF o como una foto más liviana.`)
            return
        }
        setInforme(f)
    }

    const irA = (n: Paso) => {
        setError('')
        setEstado('listo')
        if (n >= 2 && !elegido) {
            setPaso(1)
            setEstado('error')
            setError('Elige el terreno que quieres reservar.')
            return
        }
        if (n >= 3 && !datosOk) {
            setPaso(2)
            setTocados(Object.fromEntries(CAMPOS.map(c => [c, true])))
            return
        }
        if (n === 4 && !informeOk) {
            setPaso(3)
            setEstado('error')
            setError(
                !formaPago
                    ? 'Cuéntanos si vas a pagar al contado o con crédito directo.'
                    : !informe
                      ? 'Para el crédito directo adjunta tu Informe de Deudas de la CMF.'
                      : 'Marca la autorización para que podamos revisar tu informe.',
            )
            return
        }
        setPaso(n)
        if (typeof window !== 'undefined') {
            document.getElementById('reserva-formulario')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
    }

    async function enviar(e: FormEvent) {
        e.preventDefault()
        if (paso < 4) {
            irA((paso + 1) as Paso)
            return
        }
        if (!elegido) return irA(1)
        setEstado('enviando')
        setError('')
        try {
            const datos = new FormData()
            const valores: Record<string, unknown> = {
                proyecto: proyecto.slug,
                lote,
                ...form,
                forma_pago: formaPago,
                acepta_condiciones: acepta,
                autoriza_informe: formaPago === 'credito' && !!informe && autorizaInforme,
                origen,
                ...utm,
                ...consentimiento.datos(),
            }
            for (const [k, v] of Object.entries(valores)) {
                if (v !== null && v !== undefined) datos.append(k, String(v))
            }
            if (formaPago === 'credito' && informe) datos.append('informe', informe)
            const res = await fetch('/api/reservas', { method: 'POST', body: datos })
            const j = await res.json().catch(() => ({}))
            if (!res.ok || !j.url || !j.token) {
                if (Array.isArray(j.lotes)) {
                    const siguen = new Set(j.lotes.map((l: { ref: string }) => l.ref))
                    setLotes(ls => ls.filter(l => siguen.has(l.ref)))
                    setLote(null)
                    setPaso(1)
                }
                throw new Error(j.error || 'No pudimos iniciar la reserva. Intenta de nuevo.')
            }
            irAPagar(j.url, j.token)
        } catch (err) {
            setEstado('error')
            setError(err instanceof Error ? err.message : 'No pudimos iniciar la reserva. Intenta de nuevo.')
        }
    }

    if (!lotes.length) {
        return (
            <p className={s.aviso}>
                En este momento no quedan terrenos disponibles para reservar en línea en {proyecto.nombre}. Escríbenos y te ayudamos.
            </p>
        )
    }

    const envoltorio = (c: Campo, etiqueta: string, control: React.ReactNode, ancho = false) => {
        const mal = tocados[c] ? problema(c, form[c]) : null
        const bien = form[c] && !problema(c, form[c])
        return (
            <label className={`${s.campo} ${ancho ? s.campoAncho : ''} ${mal ? s.campoMal : ''} ${bien ? s.campoBien : ''}`}>
                <span>{etiqueta}</span>
                <span className={s.entrada}>
                    {control}
                    {bien ? (
                        <span className={s.check} aria-hidden="true">
                            ✓
                        </span>
                    ) : null}
                </span>
                {mal ? <small className={s.campoError}>{mal}</small> : null}
            </label>
        )
    }
    const campo = (c: Campo, etiqueta: string, props: React.InputHTMLAttributes<HTMLInputElement>, ancho = false) =>
        envoltorio(
            c,
            etiqueta,
            <input
                value={form[c]}
                onChange={cambiar(c)}
                onBlur={tocar(c)}
                aria-invalid={!!(tocados[c] && problema(c, form[c]))}
                {...props}
            />,
            ancho,
        )
    const lista = (c: Campo, etiqueta: string, opciones: readonly string[], vacio: string, deshabilitado = false) =>
        envoltorio(
            c,
            etiqueta,
            <select
                value={form[c]}
                onChange={cambiar(c)}
                onBlur={tocar(c)}
                disabled={deshabilitado}
                aria-invalid={!!(tocados[c] && problema(c, form[c]))}
            >
                <option value="" disabled>
                    {vacio}
                </option>
                {opciones.map(o => (
                    <option key={o} value={o}>
                        {o}
                    </option>
                ))}
            </select>,
        )

    return (
        <form id="reserva-formulario" onSubmit={enviar} className={s.formulario} noValidate>
            <ol className={s.progreso} aria-label="Pasos de la reserva">
                {PASOS.map(p => (
                    <li key={p.n} className={`${s.etapa} ${paso === p.n ? s.etapaActual : ''} ${paso > p.n ? s.etapaLista : ''}`}>
                        <button
                            type="button"
                            onClick={() => p.n < paso && irA(p.n)}
                            disabled={p.n >= paso}
                            aria-current={paso === p.n ? 'step' : undefined}
                        >
                            <span className={s.etapaNumero}>{paso > p.n ? '✓' : p.n}</span>
                            <span className={s.etapaTexto}>{p.texto}</span>
                        </button>
                    </li>
                ))}
            </ol>

            {paso === 1 ? (
                <div className={s.panel}>
                    <h2 className={s.subtitulo}>Elige tu terreno</h2>
                    <p className={s.ayuda}>
                        Hoy hay <b>{lotes.length}</b> terrenos disponibles en {proyecto.nombre}. Selecciona el que quieres reservar.
                    </p>
                    {nombresGrupos.length > 1 ? (
                        <div className={s.pestanas} role="tablist" aria-label="Etapas">
                            {nombresGrupos.map(g => (
                                <button
                                    key={g}
                                    type="button"
                                    role="tab"
                                    aria-selected={g === grupoVisible}
                                    className={`${s.pestana} ${g === grupoVisible ? s.pestanaActiva : ''}`}
                                    onClick={() => setGrupo(g)}
                                >
                                    {g}
                                    <small>{grupos[g].length} disponibles</small>
                                </button>
                            ))}
                        </div>
                    ) : null}
                    <div className={s.lotes} role="radiogroup" aria-label={grupoVisible || 'Terrenos disponibles'}>
                        {(grupos[grupoVisible] || []).map(l => (
                            <button
                                key={l.ref}
                                type="button"
                                role="radio"
                                aria-checked={lote === l.ref}
                                aria-label={l.etiqueta}
                                className={`${s.lote} ${lote === l.ref ? s.loteElegido : ''}`}
                                onClick={() => {
                                    setLote(l.ref)
                                    setError('')
                                    setEstado('listo')
                                }}
                            >
                                {l.corto}
                                {l.area ? <small className={s.loteArea}>{Math.round(l.area)} m²</small> : null}
                            </button>
                        ))}
                    </div>

                    <p className={s.ayuda}>La superficie exacta de cada terreno la confirmas con tu asesor y en la visita.</p>
                </div>
            ) : null}

            {paso === 2 ? (
                <div className={s.panel}>
                    <h2 className={s.subtitulo}>Tus datos</h2>
                    <p className={s.ayuda}>Son los datos que van en tu contrato. Escríbelos tal como aparecen en tu carnet.</p>
                    <div className={s.campos}>
                        {campo('nombre', 'Nombre completo', { autoComplete: 'name', placeholder: 'Ej. María González Pérez' }, true)}
                        {campo('rut', 'RUT', { inputMode: 'text', placeholder: '12.345.678-9' })}
                        {campo('celular', 'Celular', { type: 'tel', autoComplete: 'tel', placeholder: '9 1234 5678' })}
                        {campo('email', 'Correo', { type: 'email', autoComplete: 'email', placeholder: 'tucorreo@ejemplo.cl' }, true)}
                        {lista('estado_civil', 'Estado civil', ESTADOS_CIVILES, 'Selecciona')}
                        {campo('nacionalidad', 'Nacionalidad', { autoComplete: 'country-name' })}
                        {campo('profesion', 'Profesión u oficio', { placeholder: 'Ej. Comerciante' }, true)}
                    </div>
                    <h3 className={s.seccion}>Domicilio</h3>
                    <div className={s.campos}>
                        {campo('calle', 'Calle o pasaje', { autoComplete: 'address-line1', placeholder: 'Ej. Av. Principal' })}
                        {campo('numero', 'Número', { inputMode: 'text', placeholder: 'Ej. 1234, depto 5' })}
                        {lista(
                            'region',
                            'Región',
                            REGIONES_Y_COMUNAS.map(r => r.name),
                            'Selecciona',
                        )}
                        {lista('comuna', 'Comuna', comunas, form.region ? 'Selecciona' : 'Primero la región', !form.region)}
                    </div>
                    <p className={s.privado}>🔒 Tus datos se usan solo para tu reserva y tu contrato.</p>
                </div>
            ) : null}

            {paso === 3 ? (
                <div className={s.panel}>
                    <h2 className={s.subtitulo}>¿Cómo vas a pagar el terreno?</h2>
                    <p className={s.ayuda}>La reserva se paga hoy con tarjeta. Esto es para el resto del valor del terreno.</p>
                    <div className={s.opciones} role="radiogroup" aria-label="Forma de pago del terreno">
                        <button
                            type="button"
                            role="radio"
                            aria-checked={formaPago === 'contado'}
                            className={`${s.opcion} ${formaPago === 'contado' ? s.opcionElegida : ''}`}
                            onClick={() => {
                                setFormaPago('contado')
                                setError('')
                                setEstado('listo')
                            }}
                        >
                            <b>Al contado</b>
                            <small>Pagas el valor total del terreno.</small>
                        </button>
                        <button
                            type="button"
                            role="radio"
                            aria-checked={formaPago === 'credito'}
                            className={`${s.opcion} ${formaPago === 'credito' ? s.opcionElegida : ''}`}
                            onClick={() => {
                                setFormaPago('credito')
                                setError('')
                                setEstado('listo')
                            }}
                        >
                            <b>Con crédito directo de Alimin</b>
                            <small>Pagas el pie y el saldo en cuotas con nosotros.</small>
                        </button>
                    </div>

                    {formaPago === 'contado' ? (
                        <p className={s.ayuda}>Listo, no tienes que adjuntar nada más. Sigue para revisar y pagar tu reserva.</p>
                    ) : null}

                    {formaPago === 'credito' ? (
                        <>
                            <h3 className={s.seccion}>Informe de Deudas de la CMF</h3>
                            <p className={s.ayuda}>
                                Es el único documento que te pedimos para el crédito directo: no hay evaluación bancaria ni aval.
                            </p>

                            <label className={`${s.adjunto} ${informe ? s.adjuntoListo : ''}`}>
                                <input
                                    type="file"
                                    accept="application/pdf,image/jpeg,image/png,image/heic,.pdf,.heic"
                                    onChange={elegirInforme}
                                />
                                <span className={s.adjuntoIcono} aria-hidden="true">
                                    {informe ? '✓' : '📎'}
                                </span>
                                <span className={s.adjuntoTexto}>
                                    {informe ? (
                                        <>
                                            <b>{informe.name}</b>
                                            <small>{peso(informe.size)} · Toca para cambiarlo</small>
                                        </>
                                    ) : (
                                        <>
                                            <b>Adjuntar mi informe</b>
                                            <small>PDF o foto, hasta {MAX_MB} MB</small>
                                        </>
                                    )}
                                </span>
                            </label>
                            {informe ? (
                                <button
                                    type="button"
                                    className={s.quitar}
                                    onClick={() => {
                                        setInforme(null)
                                        setAutorizaInforme(false)
                                    }}
                                >
                                    Quitar archivo
                                </button>
                            ) : null}
                            {errorInforme ? <small className={s.campoError}>{errorInforme}</small> : null}

                            <p className={s.cmf}>
                                ¿Aún no lo tienes?{' '}
                                <a href={URL_CMF} target="_blank" rel="noopener noreferrer">
                                    Descárgalo gratis en el sitio de la CMF con tu ClaveÚnica
                                </a>
                            </p>

                            {informe ? (
                                <label className={s.condiciones}>
                                    <input type="checkbox" checked={autorizaInforme} onChange={e => setAutorizaInforme(e.target.checked)} />
                                    <span>Autorizo a Alimin a revisar mi Informe de Deudas solo para evaluar mi crédito directo.</span>
                                </label>
                            ) : null}
                        </>
                    ) : null}
                </div>
            ) : null}

            {paso === 4 && elegido ? (
                <div className={s.panel}>
                    <h2 className={s.subtitulo}>Revisa y confirma</h2>
                    <dl className={s.resumen}>
                        <div>
                            <dt>Proyecto</dt>
                            <dd>{proyecto.nombre}, El Tabo</dd>
                        </div>
                        <div>
                            <dt>Terreno</dt>
                            <dd>{elegido.etiqueta}</dd>
                        </div>
                        <div>
                            <dt>A nombre de</dt>
                            <dd>
                                {form.nombre.trim()} · {form.rut}
                            </dd>
                        </div>
                        <div>
                            <dt>Te escribimos a</dt>
                            <dd>
                                {form.email.trim()} · {form.celular.trim()}
                            </dd>
                        </div>
                        <div>
                            <dt>Forma de pago</dt>
                            <dd>{formaPago === 'credito' ? 'Crédito directo · Informe CMF adjunto' : 'Al contado'}</dd>
                        </div>
                        <div className={s.resumenTotal}>
                            <dt>Pagas hoy</dt>
                            <dd>{clp(monto)}</dd>
                        </div>
                    </dl>

                    <div className={s.claro}>
                        <b>Antes de pagar</b>
                        <ul>
                            <li>Tienes 10 días corridos para pagar el pie y firmar la promesa de compraventa.</li>
                            <li>Al firmar se pagan $350.000 de gastos operacionales (abogado y notaría incluidos).</li>
                            <li>Tu contrato de reserva y tu promesa de compraventa se firman con firma notarial digital.</li>
                            <li>La reserva no se devuelve si decides no seguir.</li>
                        </ul>
                    </div>

                    <label className={s.condiciones}>
                        <input type="checkbox" required checked={acepta} onChange={e => setAcepta(e.target.checked)} />
                        <span>
                            Entiendo que la reserva de {clp(monto)} no se devuelve si decido no seguir, y que tengo 10 días corridos para
                            pagar el pie y firmar la promesa.
                        </span>
                    </label>
                    <ConsentimientoFormulario
                        consentimiento={consentimiento}
                        textoContacto="y que Alimin me contacte para seguir con mi reserva."
                    />
                </div>
            ) : null}

            {estado === 'error' && error ? <p className={s.error}>{error}</p> : null}

            <div className={s.acciones}>
                {elegido ? (
                    <p className={s.barraResumen}>
                        <span>{elegido.etiqueta}</span>
                        <b>Reserva {clp(elegido.monto)}</b>
                    </p>
                ) : null}
                {paso > 1 ? (
                    <button type="button" className={s.volver} onClick={() => irA((paso - 1) as Paso)}>
                        ← Volver
                    </button>
                ) : null}
                <button
                    type="submit"
                    className={s.boton}
                    disabled={
                        estado === 'enviando' ||
                        (paso === 1 && !elegido) ||
                        (paso === 3 && !informeOk) ||
                        (paso === 4 && (!acepta || !consentimiento.contacto))
                    }
                >
                    {paso === 1
                        ? elegido
                            ? 'Continuar'
                            : 'Elige un terreno para continuar'
                        : paso === 3 && !formaPago
                          ? 'Elige una opción para continuar'
                          : paso === 3 && formaPago === 'credito' && !informe
                            ? 'Adjunta tu informe para continuar'
                            : paso < 4
                              ? 'Continuar'
                              : estado === 'enviando'
                                ? 'Conectando con el pago…'
                                : `Pagar reserva ${clp(monto)}`}
                </button>
            </div>
            {paso === 4 ? (
                <div className={s.pagoSeguro}>
                    <p>🔒 Pago seguro con tarjeta de débito o crédito. Nunca vemos los datos de tu tarjeta.</p>
                    <Tarjetas />
                </div>
            ) : null}
        </form>
    )
}
