/* Fuente única del acordeón de FAQ y del FAQPage schema.
   Vive fuera del cliente porque page.tsx (servidor) también lo consume:
   los exports de un módulo 'use client' llegan al servidor como referencias,
   no como datos. */

export const FAQ_ARENA_Y_SOL = [
    {
        question: '¿La escritura queda a mi nombre?',
        answer: 'Sí. Cada terreno tiene rol propio: la escritura queda a tu nombre y eres dueño de verdad, no de un papel de promesa.',
    },
    {
        question: '¿El terreno tiene agua?',
        answer: 'La red de agua está en proceso de instalación, con cañerías hasta cada terreno. Al cotizar te contamos en qué etapa va la obra.',
    },
    {
        question: '¿Hay luz eléctrica?',
        answer: 'Sí, el proyecto cuenta con red de luz eléctrica y portón automático en el acceso.',
    },
    {
        question: '¿Puedo ir a ver el terreno antes de comprar?',
        answer: 'Claro, y te lo recomendamos. Coordinamos una visita contigo y te mostramos los terrenos disponibles en el lugar.',
    },
    {
        question: '¿Cómo es la forma de pago?',
        answer: 'Pie de $18.000.000 y 55 cuotas desde $500.000. El valor total a crédito es $47.890.000, en pesos. Si pagas al contado, son $38.400.000.',
    },
    {
        question: '¿Cuándo puedo tomar posesión de mi terreno?',
        answer: 'La urbanización está en estado avanzado y ya hay vecinos instalados con su cierre perimetral. La entrega está proyectada para 2027, aproximadamente; al cotizar te confirmamos los plazos de tu terreno.',
    },
]
