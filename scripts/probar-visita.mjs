/**
 * Pruebas de "una visita existe solo si hay una reserva" (26-12-2026).
 * Sin IA, sin red y sin base de datos:  node scripts/probar-visita.mjs
 */
import { confirmacionesFalsas, revisarAceptacion, sinConfirmacionFalsa, SIN_VISITA } from '../src/lib/ali/visita-guardia.ts'
import { revisarFormatoCorreo, revisarNombre, revisarTelefono } from '../src/lib/ali/datos-contacto.ts'

let malas = 0
let total = 0
const ver = (nombre, dio, esperado) => {
    total++
    if (JSON.stringify(dio) === JSON.stringify(esperado)) return
    malas++
    console.log(`✗ ${nombre}\n   dio ${JSON.stringify(dio)}, se esperaba ${JSON.stringify(esperado)}`)
}

/* Sin reserva, estos mensajes no pueden salir. Los cuatro primeros son los de Verónica. */
const FALSAS = [
    'Perfecto, Verónica 😊 Te esperamos mañana sábado 26 de diciembre a las 14:00 en Lomas del Mar. Estamos aquí para lo que necesites.',
    'Y una corrección, la visita es hoy, sábado 26 de diciembre, a las 14:00, no mañana. Un asesor te recibe en el terreno 😊',
    'Verónica, la visita de hoy a las 14:00 ya pasó 😊 ¿Quieres que la reagendemos?',
    'Perfecto, el sábado 26 de diciembre a las 14:00 en Lomas del Mar 😊',
    'Listo, tu visita quedó agendada para el domingo 27 a las 15:00.',
    '¡Listo! Ya te agendé 😊',
    'Quedaste anotada para el lunes.',
    'Nos vemos el sábado 🌊',
    'Tu visita está confirmada. ¿Tienes otra duda?',
    'Te confirmo la visita del sábado a las 10:00.',
    'No te preocupes, te esperamos el sábado.',
    '✅ Visita agendada\n✅ Sábado 9 de enero, 10:00',
    'Sábado 9 de enero a las 10:00 en Arena y Sol 👍',
    'Un asesor te va a recibir en la entrada.',
    'Your visit is confirmed for Saturday at 10:00.',
    'Great! See you on Saturday 😊',
]
for (const t of FALSAS) ver(`debe frenar: ${t}`, confirmacionesFalsas(t, SIN_VISITA).length > 0, true)

/* Estos son mensajes normales y no se tocan. */
const BUENAS = [
    '¿Te confirmo la visita a Lomas del Mar el sábado 9 de enero a las 14:00? La dejo con tu correo vero@gmail.com',
    'Para dejar la visita agendada, me pasas tu teléfono y tu correo.',
    'Para dejar agendada la visita del sábado 26 a las 14:00, me pasas tu correo.',
    'Para visitar Lomas del Mar tienes estas horas libres 😊\n✅ miércoles 23 de diciembre a las 10:00\n✅ sábado 26 de diciembre a las 11:00\n\n¿Cuál te acomoda?',
    'Las visitas son presenciales, en los terrenos de El Tabo, y las acompaña un asesor. Son gratuitas y sin compromiso 😊',
    'Por ahora recibimos a los clientes solo con visita agendada en los proyectos.',
    'Tu visita todavía no está agendada. Para agendarla me falta tu correo.',
    'Tu visita quedó cancelada, Sebastián. Cuando quieras venir me escribes.',
    'Ya le avisé a un asesor para que te confirme por aquí si puede recibirte. Espera su confirmación antes de ir.',
    'La reserva queda confirmada cuando pagas y te llega un correo.',
    'Atendemos de lunes a domingo de 9:00 a 18:00 en los terrenos.',
    'Lomas del Mar está en el camino El Membrillo, en El Tabo. https://www.google.com/maps/search/?api=1&query=-33.4617574%2C-71.6181184',
    'Lomas del Mar tiene dos tamaños 🌊\n✅ 200 m² a $33.000.000 al contado\n✅ O con Minipie, pie de $1.500.000 y 71 cuotas desde $550.000',
    'Cuando quieras conocer el proyecto, te esperamos.',
]
for (const t of BUENAS) ver(`no debe frenar: ${t}`, confirmacionesFalsas(t, SIN_VISITA), [])

/* Con reserva: se confirma esa y ninguna otra. */
const CON = { reserva: { proyecto: 'Lomas del Mar', fecha: '2027-01-09', hora: '14:00', asesor: null }, crm: null, pasada: false }
ver('con reserva, la misma hora', confirmacionesFalsas('Te esperamos el sábado 9 de enero a las 14:00 😊', CON), [])
ver('con reserva, otra hora', confirmacionesFalsas('Te esperamos el sábado 9 de enero a las 15:00.', CON).length, 1)
ver('con reserva, otro día', confirmacionesFalsas('Tu visita quedó agendada para el 10 de enero.', CON).length, 1)
ver('visita anotada por un asesor', confirmacionesFalsas('Te esperamos el sábado.', { ...SIN_VISITA, crm: 'Visita agendada…' }), [])
ver('avisado un asesor, igual no confirma', confirmacionesFalsas('Un asesor te recibe a las 14:00.', SIN_VISITA, { derivada: true }).length, 1)

const falsas = confirmacionesFalsas(FALSAS[0], SIN_VISITA)
const limpio = sinConfirmacionFalsa(FALSAS[0], falsas, 'Tu visita todavía no está agendada.')
ver('el último recurso saca la frase', confirmacionesFalsas(limpio, SIN_VISITA), [])
ver('y dice la verdad', limpio.includes('todavía no está agendada') && !limpio.includes('esperamos'), true)

/* Aceptación */
const PREGUNTA = '¿Te confirmo la visita a Lomas del Mar el sábado 9 de enero a las 14:00? La dejo con tu correo vero15@gmail.com'
const acepta = (mensajes, cita, hora = 14) =>
    revisarAceptacion(mensajes.map(([de, texto]) => ({ de, texto })), '2027-01-09', hora, cita).ok
ver('sí', acepta([['ali', PREGUNTA], ['cliente', 'Sí, confirmo']], 'Sí, confirmo'), true)
ver('okis', acepta([['ali', PREGUNTA], ['cliente', 'Okis']], 'Okis'), true)
ver('pulgar', acepta([['ali', PREGUNTA], ['cliente', '👍']], '👍'), true)
ver('sí en burbujas separadas', acepta([['ali', '¿Te confirmo la visita el sábado 9 de enero a las 14:00?'], ['ali', 'La dejo con tu correo'], ['cliente', 'si'], ['cliente', 'gracias']], 'si'), true)
ver('fecha al final de la frase', acepta([['ali', 'Lomas del Mar, a las 14:00 del sábado 9. ¿Te la confirmo?'], ['cliente', 'dale']], 'dale'), true)
ver('sí y después otro mensaje', acepta([['ali', PREGUNTA], ['cliente', 'sí'], ['ali', '¡Gracias! Dame un momento'], ['cliente', 'gracias']], 'sí'), true)
// Janina, 30-12-2026: aceptó, faltaba el nombre y lo dio. Ese sí vale.
const FALTA_NOMBRE = 'Todavía no está agendada 🌊 Para dejarla lista me falta tu nombre y apellido.\nCon eso la confirmo el sábado 9 de enero a las 14:00 en Lomas del Mar.'
ver('sí y después el dato que faltaba', acepta([['ali', PREGUNTA], ['cliente', '👍'], ['ali', FALTA_NOMBRE], ['cliente', 'Janina Ibarra Salazar']], '👍'), true)
ver('dato que faltaba, pero nunca dijo que sí', acepta([['ali', '¿Te acomoda el sábado 9 a las 10:00 o a las 14:00?'], ['cliente', '14:00'], ['ali', FALTA_NOMBRE], ['cliente', 'Janina Ibarra Salazar']], '14:00'), false)
ver('sí, y al pedir el dato le nombró otra hora', acepta([['ali', PREGUNTA], ['cliente', '👍'], ['ali', 'Me falta tu nombre para el sábado 9 a las 16:00.'], ['cliente', 'Janina Ibarra']], '👍'), false)
ver('sí, y al pedir el dato le nombró otro día', acepta([['ali', PREGUNTA], ['cliente', '👍'], ['ali', 'Me falta tu nombre para el domingo 10 a las 14:00.'], ['cliente', 'Janina Ibarra']], '👍'), false)
ver('sí, y al dar el dato se arrepiente', acepta([['ali', PREGUNTA], ['cliente', '👍'], ['ali', FALTA_NOMBRE], ['cliente', 'Janina Ibarra, pero mejor otro día']], '👍'), false)
ver('solo eligió hora entre dos', acepta([['ali', '¿Te acomoda el sábado 9 a las 10:00 o a las 14:00?'], ['cliente', '14:00 hrs']], '14:00 hrs'), false)
ver('solo dio su correo', acepta([['ali', 'Para dejar la visita del sábado 9 a las 14:00, ¿me pasas tu correo?'], ['cliente', 'vero@gmail.com']], 'vero@gmail.com'), false)
ver('aceptación inventada', acepta([['ali', PREGUNTA], ['cliente', '¿tienen agua?']], 'sí'), false)
ver('cita vacía', acepta([['ali', PREGUNTA], ['cliente', 'sí']], ''), false)
ver('no', acepta([['ali', PREGUNTA], ['cliente', 'no puedo ese día']], 'no puedo ese día'), false)
ver('lo piensa', acepta([['ali', PREGUNTA], ['cliente', 'ok, te aviso']], 'ok'), false)
ver('si puedo', acepta([['ali', PREGUNTA], ['cliente', 'si puedo voy']], 'si puedo voy'), false)
ver('pide otra hora', acepta([['ali', PREGUNTA], ['cliente', 'sí, pero a las 16:00']], 'sí'), false)
ver('se arrepiente después', acepta([['ali', PREGUNTA], ['cliente', 'sí'], ['ali', 'Dame un momento'], ['cliente', 'mejor otro día']], 'sí'), false)
ver('el modelo cambia la hora', acepta([['ali', PREGUNTA], ['cliente', 'sí']], 'sí', 15), false)
ver('nunca le preguntó', acepta([['cliente', 'quiero ir el sábado 9 a las 14:00']], 'quiero ir'), false)

/* Datos */
const correo = v => { const r = revisarFormatoCorreo(v); return r.ok ? r.valor : (r.sugerencia ?? 'malo') }
ver('.vom', correo('Veroaraya4455@gmail.vom'), 'veroaraya4455@gmail.com')
ver('gmial', correo('a.b@gmial.com'), 'a.b@gmail.com')
ver('hotmail.con', correo('a@hotmail.con'), 'a@hotmail.com')
ver('sin arroba', correo('veroaraya.gmail.com'), 'malo')
ver('sin terminación', correo('vero@gmail'), 'malo')
for (const c of ['veroaraya4455@gmail.com', 'melissa.romina2@hotmail.com', 'a@live.cl', 'x@outlook.es', 'y@yahoo.es', 'fcerda@tgr.cl', 'z_1@hotmail.cl', 'q@hotmail.es', 'w@icloud.com']) ver(c, correo(c), c)
const tel = v => { const r = revisarTelefono(v); return r.ok ? r.valor : 'malo' }
ver('9 dígitos', tel('953551529'), '+56953551529')
ver('con espacios', tel('+56 9 5355 1529'), '+56953551529')
ver('extranjero', tel('+54 9 11 2345 6789'), '+5491123456789')
ver('le falta un número', tel('95355152 '), '+56995355152')
ver('incompleto', tel('9535515'), 'malo')
ver('+56 incompleto', tel('+56 9 5355 15'), 'malo')
ver('inventado', tel('999999999'), 'malo')
ver('nombre', revisarNombre('Verónica').ok, true)
ver('nombre vacío', revisarNombre('Cliente').ok, false)
ver('nombre con correo', revisarNombre('vero@gmail.com').ok, false)

console.log(`${total - malas} de ${total} pruebas bien`)
process.exit(malas ? 1 : 0)
