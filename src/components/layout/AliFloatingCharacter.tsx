'use client';

import React, { useCallback, useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SITE } from '@/lib/constants';
import AliChat from './AliChat';
import { GorroAli } from '@/components/navidad/Navidad';
import { QoriCara, QoriCuerpo, type EstadoQori } from '@/components/qori/Qori';
import styles from './AliFloatingCharacter.module.css';

const ADVISORS = [
  {
    name: 'Marcela Escobar',
    role: 'Asesora Inmobiliaria',
    image: '/images/asesores/Marcela.png',
    phone: '56956654833',
  },
  {
    name: 'Orlando Costa',
    role: 'Asesor Inmobiliario',
    image: '/images/asesores/Orlando.png',
    phone: '56973077128',
  },
];

/**
 * El botón y la ventana del chat web. Desde el 31-12-2026 quien atiende es
 * Qori, el personaje de Binaqor, con los verdes de Alimin. El archivo conserva
 * su nombre porque lo montan seis páginas; el motor (src/lib/ali) es el mismo.
 */
interface AliFloatingCharacterProps {
  /**
   * UTM por defecto con las que se abre la conversación. Se pasan tal cual a
   * AliChat: son la única señal de origen que recibe el asesor en el CRM.
   */
  utmPorDefecto?: Record<string, string>;
  /**
   * Levanta el widget sobre una barra fija propia de la página (el CTA sticky
   * de móvil de las landings). Sin esto Ali queda encima del botón principal.
   */
  offsetBottom?: string;
}

export default function AliFloatingCharacter({
  utmPorDefecto,
  offsetBottom,
}: AliFloatingCharacterProps = {}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  // El chat es lo primero que ve el visitante: abrir a un menú de opciones
  // agregaba un toque extra antes de poder escribir. WhatsApp y "agendar
  // visita" siguen a un toque, en el botón "⋯" del encabezado.
  const [vista, setVista] = useState<'chat' | 'opciones'>('chat');
  const [showAdvisors, setShowAdvisors] = useState(false);
  /** Qué hace Qori en el encabezado, y quién lo reemplazó si entró una persona. */
  const [atiende, setAtiende] = useState<{ estado: EstadoQori; persona: string | null }>({
    estado: 'espera',
    persona: null,
  });
  const alCambiarChat = useCallback(
    (estado: EstadoQori, persona: string | null) => setAtiende({ estado, persona }),
    []
  );
  const ventanaRef = useRef<HTMLDivElement>(null);

  /* En el mapa de lotes Qori se achica: la página entera es la herramienta y
     el botón tapa el plano justo donde caen las etapas 1 y 2. */
  const pathname = usePathname();
  /* Igual en las landings de Google Ads: en Clarity, cerrar el chat sumaba el
     10% de los toques en Lomas del Mar (se abría sin querer porque el
     personaje tapaba el segundo botón del hero en el celular). En /verano
     también: la landing tiene su barra fija abajo y Qori va sobre ella. */
  const enVerano = pathname?.startsWith('/verano/') ?? false;
  const enMapa = pathname === '/agendar-visita' || (pathname?.startsWith('/google/') ?? false) || enVerano;

  /* En el celular, mientras la persona está en la portada, Qori va chico y sin
     rótulo: en Clarity el personaje tapaba "Ver terrenos" del hero. Al bajar
     vuelve a su tamaño. En escritorio no cambia nada (la clase solo actúa en
     el media query del celular). */
  const [enPortada, setEnPortada] = useState(true);
  useEffect(() => {
    // En el mapa de lotes la página no se baja: ahí rige solo el modo compacto.
    if (pathname === '/agendar-visita' || !window.matchMedia('(max-width:768px)').matches) {
      // El ancho de pantalla solo se conoce en el navegador: el servidor no sabe.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEnPortada(false);
      return;
    }
    const revisar = () => {
      if (window.scrollY > window.innerHeight * 0.6) {
        setEnPortada(false);
        window.removeEventListener('scroll', revisar);
      }
    };
    revisar();
    window.addEventListener('scroll', revisar, { passive: true });
    return () => window.removeEventListener('scroll', revisar);
  }, [pathname]);

  /* En el celular la ventana ocupa la pantalla. El teclado no achica los
     elementos fijos en iPhone, así que la ventana sigue a la parte visible:
     sin esto el campo de texto queda detrás del teclado. */
  useEffect(() => {
    if (!isModalOpen || !window.matchMedia('(max-width: 520px)').matches) return;
    const raiz = document.documentElement;
    const scrollPrevio = raiz.style.overflow;
    raiz.style.overflow = 'hidden';
    const vista = window.visualViewport;
    const ajustar = () => {
      if (!vista || !ventanaRef.current) return;
      ventanaRef.current.style.height = `${vista.height}px`;
      ventanaRef.current.style.top = `${vista.offsetTop}px`;
    };
    ajustar();
    vista?.addEventListener('resize', ajustar);
    vista?.addEventListener('scroll', ajustar);
    return () => {
      raiz.style.overflow = scrollPrevio;
      vista?.removeEventListener('resize', ajustar);
      vista?.removeEventListener('scroll', ajustar);
    };
  }, [isModalOpen]);

  useEffect(() => {
    if (!isModalOpen) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [isModalOpen]);

  // Cuando el visitante sale por un enlace, la navegación ya mueve el
  // historial: no hay que consumir además la entrada del modal.
  const saltarBackRef = useRef(false);

  // El botón "atrás" del teléfono debe cerrar el modal, no sacar al visitante
  // del sitio (o cerrarle la pestaña si entró directo a esta página).
  useEffect(() => {
    if (!isModalOpen) return;

    window.history.pushState({ aliChat: true }, '');

    const cerrarPorHistorial = () => {
      setIsModalOpen(false);
      setVista('chat');
    };

    window.addEventListener('popstate', cerrarPorHistorial);

    return () => {
      window.removeEventListener('popstate', cerrarPorHistorial);
      // Si se cerró desde la interfaz, nuestra entrada sigue en el historial
      // y hay que retirarla para no dejar un "atrás" que no hace nada.
      if (!saltarBackRef.current && window.history.state?.aliChat) {
        window.history.back();
      }
      saltarBackRef.current = false;
    };
  }, [isModalOpen]);

  const handleCharacterClick = () => {
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setVista('chat');
  };

  const handleCloseModalYNavegar = () => {
    saltarBackRef.current = true;
    handleCloseModal();
  };

  return (
    <div
      className={[styles.floatingWrapper, enMapa && styles.compacto, enPortada && styles.enPortada].filter(Boolean).join(' ')}
      id="whatsapp-float"
      data-landing-ads={/^\/(google|meta|verano)\//.test(pathname ?? '') ? '' : undefined}
      /* La variable la leen tanto el anclaje del wrapper como el techo del
         modal, para que al levantarlo no se salga por el borde superior. */
      style={offsetBottom ? ({ '--ali-offset-bottom': offsetBottom } as React.CSSProperties) : undefined}
    >
      {/* ── INTERACTIVE CHAT MODAL ───────────────────────── */}
      {isModalOpen && (
        <div
          className={styles.chatModal}
          ref={ventanaRef}
          role="dialog"
          aria-label="Chat con Qori, de Alimin"
        >
          {/* Header */}
          <div className={styles.modalHeader}>
            <div className={styles.modalHeaderInfo}>
              {vista === 'opciones' ? (
                <button
                  className={styles.backModalBtn}
                  onClick={() => setVista('chat')}
                  aria-label="Volver al chat"
                  title="Volver al chat"
                >
                  ←
                </button>
              ) : atiende.persona ? (
                <span className={styles.inicial} aria-hidden="true">
                  {atiende.persona.trim().charAt(0).toUpperCase()}
                </span>
              ) : (
                <QoriCara estado={atiende.estado} className={styles.headerAvatar} />
              )}
              <div className={styles.headerTitle}>
                <h4>{vista === 'opciones' ? 'Más opciones' : atiende.persona ?? 'Qori'}</h4>
                <span className={styles.statusOnline}>
                  {vista === 'chat' && <span className={styles.statusDot}></span>}
                  {vista === 'opciones'
                    ? 'Toca ← para volver al chat'
                    : atiende.persona
                      ? 'Del equipo de Alimin'
                      : 'De Alimin, en línea'}
                </span>
              </div>
            </div>
            <div className={styles.headerAcciones}>
              {vista === 'chat' && (
                <button
                  className={styles.opcionesModalBtn}
                  onClick={() => setVista('opciones')}
                  aria-label="Más opciones"
                  title="WhatsApp y agendar visita"
                >
                  ⋯
                </button>
              )}
              <button
                className={styles.closeModalBtn}
                onClick={handleCloseModal}
                aria-label="Cerrar ventana"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Body */}
          <div className={styles.modalBody}>
            {/* El chat se oculta, no se desmonta: al ir a "más opciones" y
                volver, el visitante encuentra intacto lo que ya había escrito. */}
            <div className={vista === 'chat' ? styles.chatMontado : styles.chatOculto}>
              <AliChat utmPorDefecto={utmPorDefecto} alCambiar={alCambiarChat} />
            </div>

            {vista === 'opciones' && (
              <div className={styles.opciones}>
            <p className={styles.aliHint}>Otras formas de contactarnos</p>

            {/* Option 2: Hablar por WhatsApp */}
            <div className={styles.whatsappOptionBox}>
              <button
                className={styles.whatsappMainBtn}
                onClick={() => setShowAdvisors((prev) => !prev)}
              >
                <div className={styles.whatsappBtnLeft}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                  <span>{showAdvisors ? 'Elige a quién escribir' : 'Hablar por WhatsApp'}</span>
                </div>
                <span>{showAdvisors ? '▲' : '▼'}</span>
              </button>

              {/* Direct Advisor Links */}
              {showAdvisors ? (
                <div className={styles.advisorSubMenu}>
                  {ADVISORS.map((advisor) => (
                    <a
                      key={advisor.phone}
                      href={`https://wa.me/${advisor.phone}?text=${encodeURIComponent(
                        `Hola ${advisor.name.split(' ')[0]}, vengo desde aliminspa.cl y me gustaría solicitar información sobre los terrenos en El Tabo 🏡`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${styles.advisorLink} crm-track-click`}
                      data-crm-name={`WhatsApp Ali - ${advisor.name}`}
                      data-crm-category="Contacto Asesor Ali"
                    >
                      <div className={styles.advisorInfo}>
                        <Image
                          src={advisor.image}
                          alt={advisor.name}
                          width={32}
                          height={32}
                          className={styles.advisorAvatar}
                        />
                        <div>
                          <div className={styles.advisorName}>{advisor.name}</div>
                          <div className={styles.advisorRole}>{advisor.role}</div>
                        </div>
                      </div>
                      <span style={{ color: '#25D366', fontWeight: 'bold' }}>➜</span>
                    </a>
                  ))}
                </div>
              ) : (
                <a
                  href={`https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(
                    'Hola 👋, me gustaría hablar con un asesor sobre los terrenos en El Tabo.'
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${styles.advisorLink} crm-track-click`}
                  style={{ display: 'none' }}
                >
                  General WhatsApp
                </a>
              )}
            </div>

            {/* Option 3: Agendar Visita (no en /reunion: ya está ahí) */}
            {pathname !== '/reunion' && (
              <Link href="/reunion" className={styles.agendaLink} onClick={handleCloseModalYNavegar}>
                📅 Agendar Visita a los Terrenos
              </Link>
            )}
              </div>
            )}

          </div>

          <p className={styles.firma}>Con tecnología de Binaqor</p>
        </div>
      )}

      {/* ── BOTÓN: QORI ──────────────────────────────────── */}
      {!isModalOpen && (
        <button
          type="button"
          className={styles.characterBox}
          onClick={handleCharacterClick}
          aria-label="Abrir el chat con Qori, de Alimin"
        >
          <span className={styles.personaje}>
            <QoriCuerpo estado="espera" className={styles.qoriBoton} />
            {/* La landing de verano va sin decoración navideña. */}
            {!enVerano && <GorroAli />}
          </span>
          <span className={styles.teAyudo}>¿Te ayudo?</span>
        </button>
      )}
    </div>
  );
}
