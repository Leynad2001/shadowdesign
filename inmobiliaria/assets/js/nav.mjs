// Árbol de navegación de la cabecera: abrir, cerrar y teclado.
import { revelar } from './animar.mjs';
import { iniciarBarraComparar } from './comparar-barra.mjs';
import { iniciarChatbot } from './chatbot.mjs';
import { iniciarCuenta } from './cuenta.mjs';

function iniciar() {
  const marca = document.querySelector('.sitio-cabecera .marca');
  if (marca && !marca.querySelector('.marca__lugar')) {
    const lugar = document.createElement('span');
    lugar.className = 'marca__lugar';
    lugar.textContent = 'Propiedades en La Habana';
    marca.append(lugar);
  }

  for (const rama of document.querySelectorAll('[data-nav-rama]')) {
    const boton = rama.querySelector('.nav-rama__boton');
    const menu = rama.querySelector('.nav-arbol');
    if (!boton || !menu) continue;

    const cerrar = () => {
      menu.hidden = true;
      boton.setAttribute('aria-expanded', 'false');
      menu.style.removeProperty('top');
      menu.style.removeProperty('height');
      document.body.classList.remove('nav-abierto');
    };

    boton.addEventListener('click', (evento) => {
      evento.stopPropagation();
      const abierto = boton.getAttribute('aria-expanded') === 'true';
      if (abierto) {
        cerrar();
      } else {
        menu.hidden = false;
        boton.setAttribute('aria-expanded', 'true');
        if (window.matchMedia('(max-width: 979px)').matches) {
          const cabecera = rama.closest('.sitio-cabecera');
          const alto = cabecera ? Math.round(cabecera.getBoundingClientRect().bottom) : 0;
          menu.style.top = `${Math.max(0, alto)}px`;
          menu.style.height = `${Math.max(240, window.innerHeight - alto)}px`;
          document.body.classList.add('nav-abierto');
        }
      }
    });

    document.addEventListener('click', (evento) => {
      if (!rama.contains(evento.target)) cerrar();
    });

    document.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape' && !menu.hidden) {
        cerrar();
        boton.focus();
      }
    });

    const puntero = window.matchMedia('(min-width: 980px)');

    const acomodar = (grupo) => {
      const ul = grupo.querySelector(':scope > ul');
      if (!ul) return;
      grupo.classList.remove('nav-grupo--izquierda');
      ul.style.removeProperty('width');
      if (!puntero.matches) return;
      // Abre siempre hacia la derecha, con el ancho que quepa en pantalla.
      const cajaMenu = menu.getBoundingClientRect();
      const disponible = Math.floor(window.innerWidth - cajaMenu.right - 12);
      const ancho = Math.max(210, Math.min(440, disponible));
      ul.style.width = ancho + 'px';
      grupo.classList.toggle('nav-grupo--angosto', ancho < 300);
    };

    const conHover = window.matchMedia('(hover: hover)');

    for (const grupo of menu.querySelectorAll('details.nav-grupo')) {
      grupo.addEventListener('mouseenter', () => {
        if (!puntero.matches || !conHover.matches) return;
        grupo.open = true;
        acomodar(grupo);
      });
      grupo.addEventListener('mouseleave', () => {
        if (puntero.matches && conHover.matches) grupo.open = false;
      });
    }

    document.addEventListener('click', (evento) => {
      const resumen = evento.target.closest('.nav-grupo > summary');
      if (resumen) acomodar(resumen.parentElement);
    });

    menu.addEventListener('click', (evento) => {
      if (evento.target.closest('a')) cerrar();
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    iniciar();
    iniciarCuenta();
  });
} else {
  iniciar();
  iniciarCuenta();
}

// Si se entra directo a un ancla, el contenido se pinta después y el navegador
// se queda a mitad de camino. Se recoloca al terminar de cargar.
function recolocarAncla() {
  const id = location.hash;
  if (!id || id === '#') return;
  const destino = document.querySelector(id);
  if (destino) destino.scrollIntoView({ block: 'start' });
}

window.addEventListener('load', () => {
  recolocarAncla();
  setTimeout(recolocarAncla, 400);
});

// Menú compacto del móvil: la barra de navegación se guarda detrás del botón de
// tres rayas y se despliega bajo la cabecera.
function menuCompacto() {
  const boton = document.querySelector('.menu-boton');
  const nav = document.querySelector('.cabecera-nav');
  if (!boton || !nav) return;

  const alternar = (abrir) => {
    const visible = abrir === undefined ? !nav.hasAttribute('data-abierto') : abrir;
    if (visible) {
      // Al bloquear el scroll desaparece la barra lateral; se reserva su ancho
      // para que la página no se ensanche al abrir el menú.
      const barra = window.innerWidth - document.documentElement.clientWidth;
      document.documentElement.style.setProperty('--barra-scroll', `${Math.max(0, Math.round(barra))}px`);
    }
    nav.toggleAttribute('data-abierto', visible);
    boton.setAttribute('aria-expanded', String(visible));
    boton.setAttribute('aria-label', visible ? 'Cerrar menú' : 'Abrir menú');
    document.body.classList.toggle('menu-abierto', visible);
  };

  boton.addEventListener('click', (evento) => {
    evento.stopPropagation();
    alternar();
  });

  nav.addEventListener('click', (evento) => {
    if (evento.target.closest('a')) alternar(false);
  });

  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && nav.hasAttribute('data-abierto')) {
      alternar(false);
      boton.focus();
    }
  });

  document.addEventListener('click', (evento) => {
    if (!evento.target.closest('.sitio-cabecera')) alternar(false);
  });

  window.matchMedia?.('(min-width: 621px)').addEventListener?.('change', (evento) => {
    if (evento.matches) alternar(false);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', menuCompacto);
} else {
  menuCompacto();
}

// Botones flotantes: WhatsApp y volver arriba. Se crean aquí para que estén en
// todas las páginas sin repetir el marcado en cada plantilla.
const SVG_WHATSAPP = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm0 18.15c-1.54 0-3.04-.41-4.35-1.19l-.31-.18-3.12.82.83-3.04-.2-.32a8.2 8.2 0 0 1-1.26-4.33c0-4.54 3.7-8.23 8.24-8.23 4.54 0 8.23 3.69 8.23 8.23 0 4.54-3.69 8.24-8.23 8.24z"/><path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.44-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51-.17-.01-.37-.01-.57-.01-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.87 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z"/></svg>';
const SVG_ARRIBA = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M12 19V5M5 12l7-7 7 7"/></svg>';

// Mensaje que llega ya escrito al abrir WhatsApp, para que la consulta no
// empiece en blanco. Los enlaces que traen su propio mensaje (la ficha de un
// inmueble, con su referencia) se dejan como están.
const MENSAJE_WHATSAPP = 'Hola, quiero información sobre las propiedades de Casa a la Vista.';

function prepararWhatsApp() {
  for (const enlace of document.querySelectorAll('a[href*="wa.me/"]')) {
    const url = new URL(enlace.href);
    if (url.searchParams.has('text')) continue;
    url.searchParams.set('text', MENSAJE_WHATSAPP);
    enlace.href = url.toString();
  }
}

function crearFlotantes() {
  if (document.querySelector('.flotantes')) return;

  const caja = document.createElement('div');
  caja.className = 'flotantes';

  const enlaceWa = document.querySelector('a[href*="wa.me/"]');
  let botonWa = null;
  if (enlaceWa) {
    const wa = document.createElement('a');
    wa.className = 'flotante flotante--whatsapp';
    wa.href = enlaceWa.getAttribute('href');
    wa.target = '_blank';
    wa.rel = 'noopener noreferrer';
    wa.setAttribute('aria-label', 'Escribir por WhatsApp');
    wa.title = 'Escribir por WhatsApp';
    wa.innerHTML = SVG_WHATSAPP;
    botonWa = wa;
  }

  const arriba = document.createElement('button');
  arriba.type = 'button';
  arriba.className = 'flotante flotante--arriba';
  arriba.setAttribute('aria-label', 'Volver arriba');
  arriba.title = 'Volver arriba';
  arriba.innerHTML = SVG_ARRIBA;
  arriba.hidden = true;
  arriba.addEventListener('click', () => {
    const reducir = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    globalThis.scrollTo({ top: 0, behavior: reducir ? 'auto' : 'smooth' });
  });
  caja.append(arriba);
  if (botonWa) caja.append(botonWa);
  // El de WhatsApp va abajo, donde llega el pulgar; el de subir, encima.

  document.body.append(caja);

  const umbral = 480;
  const revisar = () => { arriba.hidden = globalThis.scrollY < umbral; };
  globalThis.addEventListener('scroll', revisar, { passive: true });
  revisar();
}

prepararWhatsApp();
crearFlotantes();
iniciarBarraComparar();
iniciarChatbot();

// Aparición suave: los bloques con `data-reveal` entran al llegar a pantalla.
// Se hace aquí, y no en cada página, para que funcione en las 21 igual.
function aparicionSuave() {
  revelar();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', aparicionSuave);
} else {
  aparicionSuave();
}
